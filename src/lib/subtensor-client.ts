import { ApiPromise, WsProvider } from '@polkadot/api';
import { hexToString, isHex } from '@polkadot/util';
import { ss58ToTruncatedH160 } from './address-codec';
import { compute100TaoSlippagePct } from './dtao-engine';
import { runSubnetAudit } from './linter-engine';
import type {
  NetworkId,
  NetworkMeta,
  SubnetHyperparameters,
  SubnetSnapshot,
} from './types';

const RAO_PER_TAO = 1e9;
const I96F32_SCALE = 4294967296; // 2^32
const U16_MAX = 65535;
const CACHE_TTL_MS = 30_000;

export const NETWORK_CONFIG: Record<
  NetworkId,
  { label: string; endpoints: string[] }
> = {
  finney: {
    label: 'Finney Mainnet',
    endpoints: [
      'wss://entrypoint-finney.opentensor.ai:443',
      'wss://lite.chain.opentensor.ai:443',
    ],
  },
  test: {
    label: 'Finney Testnet',
    endpoints: ['wss://test.finney.opentensor.ai:443'],
  },
};

interface CachedNetworkData {
  meta: NetworkMeta;
  subnets: SubnetSnapshot[];
  expiresAt: number;
}

const globalStore = globalThis as unknown as {
  __tensorbenchCache?: Map<NetworkId, CachedNetworkData>;
  __tensorbenchInflight?: Map<NetworkId, Promise<{ meta: NetworkMeta; subnets: SubnetSnapshot[] }>>;
};

const cacheMap = (globalStore.__tensorbenchCache ??= new Map());
const inflightMap = (globalStore.__tensorbenchInflight ??= new Map());

function parseBigIntSafe(val: unknown): bigint {
  if (val === null || val === undefined) return 0n;
  if (typeof val === 'bigint') return val;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? BigInt(Math.trunc(val)) : 0n;
  }
  const str = String(val).trim();
  if (!str) return 0n;
  try {
    return BigInt(str);
  } catch {
    return 0n;
  }
}

function raoToTao(val: unknown): number {
  const bi = parseBigIntSafe(val);
  // Safe conversion preserving 6 decimals even for large u64 supplies
  const whole = bi / 1_000_000_000n;
  const frac = bi % 1_000_000_000n;
  return Number(whole) + Number(frac) / RAO_PER_TAO;
}

function decodeHexUtf8(val: unknown): string {
  if (!val || typeof val !== 'string') return '';
  if (val === '0x') return '';
  try {
    if (isHex(val)) {
      return hexToString(val).replace(/\0/g, '').trim();
    }
    return val.trim();
  } catch {
    return '';
  }
}

function parseMovingPrice(rawJson: unknown): number {
  if (rawJson && typeof rawJson === 'object' && 'bits' in rawJson) {
    const bits = parseBigIntSafe((rawJson as { bits: unknown }).bits);
    if (bits <= 0n) return 0;
    return Number(bits) / I96F32_SCALE;
  }
  const n = Number(rawJson ?? 0);
  return Number.isFinite(n) ? n / I96F32_SCALE : 0;
}

function parseAlphaTuple(rawJson: unknown): [number, number] {
  if (Array.isArray(rawJson) && rawJson.length >= 2) {
    const low = Number(rawJson[0]) / U16_MAX;
    const high = Number(rawJson[1]) / U16_MAX;
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return [
        Math.max(0, Math.min(1, low)),
        Math.max(0, Math.min(1, high)),
      ];
    }
  }
  return [0.7, 0.9];
}

// Helper to convert storage `.entries()` to a netuid -> json map safely
async function fetchNetuidMap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  storageQuery: any
): Promise<Map<number, unknown>> {
  const map = new Map<number, unknown>();
  if (!storageQuery || typeof storageQuery.entries !== 'function') {
    return map;
  }
  try {
    const entries = await storageQuery.entries();
    for (const [key, value] of entries) {
      const args = key.args;
      if (!args || args.length === 0) continue;
      const netuid = Number(args[0].toString());
      if (Number.isInteger(netuid)) {
        map.set(netuid, value.toJSON());
      }
    }
  } catch {
    // Gracefully skip unavailable optional pallet map on older/testnet runtimes
  }
  return map;
}

async function connectSubtensor(network: NetworkId): Promise<{
  api: ApiPromise;
  endpoint: string;
}> {
  const cfg = NETWORK_CONFIG[network];
  let lastErr: unknown;

  for (const endpoint of cfg.endpoints) {
    const provider = new WsProvider(endpoint, false, {}, 12_000);
    try {
      await provider.connect();
      const api = await Promise.race([
        ApiPromise.create({ provider, noInitWarn: true }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`RPC init timeout on ${endpoint}`)), 15_000)
        ),
      ]);
      return { api, endpoint };
    } catch (err) {
      lastErr = err;
      try {
        await provider.disconnect();
      } catch {
        // ignore disconnect failure
      }
    }
  }

  throw new Error(
    `Unable to reach Bittensor ${cfg.label} RPC: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`
  );
}

/**
 * Fetches live Bittensor network metadata + all active dTAO subnets from Subtensor RPC
 * using batched `.entries()` queries (1 RPC roundtrip per storage map).
 */
export async function fetchLiveSubtensorData(
  network: NetworkId,
  forceRefresh = false
): Promise<{ meta: NetworkMeta; subnets: SubnetSnapshot[] }> {
  const now = Date.now();
  const cached = cacheMap.get(network);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return {
      meta: { ...cached.meta, cached: true },
      subnets: cached.subnets,
    };
  }

  const existing = inflightMap.get(network);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const t0 = Date.now();
    const { api, endpoint } = await connectSubtensor(network);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const q = api.query.subtensorModule as Record<string, any>;

      const [
        header,
        chainNameRaw,
        totalNetworksRaw,
        taoMap,
        alphaInMap,
        alphaOutMap,
        movingPriceMap,
        volumeMap,
        ownerMap,
        identityMap,
        subnetworkNMap,
        tempoMap,
        immunityMap,
        maxUidsMap,
        maxValsMap,
        minWeightsMap,
        maxWeightsMap,
        weightsRateMap,
        servingRateMap,
        burnMap,
        difficultyMap,
        kappaMap,
        rhoMap,
        activityCutoffMap,
        commitRevealMap,
        revealPeriodMap,
        liquidAlphaMap,
        alphaValuesMap,
        regAllowedMap,
        yuma3Map,
      ] = await Promise.all([
        api.rpc.chain.getHeader(),
        api.rpc.system.chain(),
        q.totalNetworks ? q.totalNetworks() : Promise.resolve(0),
        fetchNetuidMap(q.subnetTAO),
        fetchNetuidMap(q.subnetAlphaIn),
        fetchNetuidMap(q.subnetAlphaOut),
        fetchNetuidMap(q.subnetMovingPrice),
        fetchNetuidMap(q.subnetVolume),
        fetchNetuidMap(q.subnetOwner),
        fetchNetuidMap(q.subnetIdentitiesV3 ?? q.subnetIdentitiesV2),
        fetchNetuidMap(q.subnetworkN),
        fetchNetuidMap(q.tempo),
        fetchNetuidMap(q.immunityPeriod),
        fetchNetuidMap(q.maxAllowedUids),
        fetchNetuidMap(q.maxAllowedValidators),
        fetchNetuidMap(q.minAllowedWeights),
        fetchNetuidMap(q.maxWeightsLimit),
        fetchNetuidMap(q.weightsSetRateLimit ?? q.weightsRateLimit),
        fetchNetuidMap(q.servingRateLimit),
        fetchNetuidMap(q.burn),
        fetchNetuidMap(q.difficulty),
        fetchNetuidMap(q.kappa),
        fetchNetuidMap(q.rho),
        fetchNetuidMap(q.activityCutoff),
        fetchNetuidMap(q.commitRevealWeightsEnabled),
        fetchNetuidMap(q.revealPeriodEpochs),
        fetchNetuidMap(q.liquidAlphaOn),
        fetchNetuidMap(q.alphaValues),
        fetchNetuidMap(q.networkRegistrationAllowed),
        fetchNetuidMap(q.yuma3On),
      ]);

      const blockNumber = header.number.toNumber();
      const totalNetworks = Number(totalNetworksRaw?.toString() ?? taoMap.size);

      // Collect all discovered non-root netuids (netuid >= 1) that have pool reserves or neurons
      const netuidSet = new Set<number>();
      for (const k of taoMap.keys()) if (k >= 1) netuidSet.add(k);
      for (const k of alphaInMap.keys()) if (k >= 1) netuidSet.add(k);
      for (const k of subnetworkNMap.keys()) if (k >= 1) netuidSet.add(k);

      const sortedNetuids = Array.from(netuidSet).sort((a, b) => a - b);

      // Compute total network moving price sum for emission share calculation
      let totalMovingPriceSum = 0;
      for (const netuid of sortedNetuids) {
        const mp = parseMovingPrice(movingPriceMap.get(netuid));
        if (mp > 0) totalMovingPriceSum += mp;
      }
      if (totalMovingPriceSum <= 0) totalMovingPriceSum = 1;

      const subnets: SubnetSnapshot[] = [];

      for (const netuid of sortedNetuids) {
        const taoIn = raoToTao(taoMap.get(netuid));
        const alphaIn = raoToTao(alphaInMap.get(netuid));
        const alphaOut = raoToTao(alphaOutMap.get(netuid));
        const activeNeurons = Number(subnetworkNMap.get(netuid) ?? 0);

        // Skip completely empty/dissolved slots with no reserves and no neurons
        if (taoIn <= 0 && alphaIn <= 0 && activeNeurons <= 0) continue;

        const spotPriceTao = alphaIn > 0 ? taoIn / alphaIn : 0;
        const movingPriceTao = parseMovingPrice(movingPriceMap.get(netuid));
        const priceSpreadPct =
          movingPriceTao > 0 ? ((spotPriceTao - movingPriceTao) / movingPriceTao) * 100 : 0;
        const poolConstantK = taoIn * alphaIn;
        const marketCapTao = (alphaIn + alphaOut) * spotPriceTao;
        const slippage100TaoPct = compute100TaoSlippagePct(taoIn, alphaIn);
        const emissionSharePct =
          movingPriceTao > 0 ? (movingPriceTao / totalMovingPriceSum) * 100 : 0;
        const volumeTao = raoToTao(volumeMap.get(netuid));

        const ownerSs58 = String(ownerMap.get(netuid) ?? '');
        const ownerEvmH160 = ss58ToTruncatedH160(ownerSs58);

        const identity = identityMap.get(netuid) as
          | { subnetName?: string; description?: string; additional?: string }
          | undefined;
        const decodedName = decodeHexUtf8(identity?.subnetName);
        const decodedDesc = decodeHexUtf8(identity?.description);

        const [alphaLow, alphaHigh] = parseAlphaTuple(alphaValuesMap.get(netuid));

        const hyperparams: SubnetHyperparameters = {
          tempo: Number(tempoMap.get(netuid) ?? 360),
          immunityPeriod: Number(immunityMap.get(netuid) ?? 4096),
          maxAllowedUids: Number(maxUidsMap.get(netuid) ?? 256),
          maxAllowedValidators: Number(maxValsMap.get(netuid) ?? 64),
          minAllowedWeights: Number(minWeightsMap.get(netuid) ?? 1),
          maxWeightsLimit: Number(maxWeightsMap.get(netuid) ?? 65535),
          weightsRateLimit: Number(weightsRateMap.get(netuid) ?? 100),
          servingRateLimit: Number(servingRateMap.get(netuid) ?? 50),
          burnTao: raoToTao(burnMap.get(netuid)),
          difficulty: String(difficultyMap.get(netuid) ?? '0'),
          kappa: Number(kappaMap.get(netuid) ?? 32767),
          rho: Number(rhoMap.get(netuid) ?? 10),
          activityCutoff: Number(activityCutoffMap.get(netuid) ?? 5000),
          commitRevealWeightsEnabled: Boolean(commitRevealMap.get(netuid)),
          commitRevealPeriod: Number(revealPeriodMap.get(netuid) ?? 1),
          liquidAlphaOn: Boolean(liquidAlphaMap.get(netuid)),
          alphaLow,
          alphaHigh,
          registrationAllowed:
            regAllowedMap.has(netuid) ? Boolean(regAllowedMap.get(netuid)) : true,
          yuma3On: Boolean(yuma3Map.get(netuid)),
        };

        const audit = runSubnetAudit(
          {
            netuid,
            taoIn,
            alphaIn,
            alphaOut,
            spotPriceTao,
            movingPriceTao,
            priceSpreadPct,
            slippage100TaoPct,
            activeNeurons,
            hyperparams,
          },
          network,
          blockNumber
        );

        subnets.push({
          netuid,
          name: decodedName || `Subnet ${netuid}`,
          symbol: `SN${netuid}`,
          description: decodedDesc || `Active Bittensor dTAO subnet #${netuid} on ${NETWORK_CONFIG[network].label}.`,
          ownerSs58,
          ownerEvmH160,
          activeNeurons,
          taoIn,
          alphaIn,
          alphaOut,
          spotPriceTao,
          movingPriceTao,
          priceSpreadPct,
          poolConstantK,
          marketCapTao,
          slippage100TaoPct,
          emissionSharePct,
          volumeTao,
          hyperparams,
          auditScore: audit.score,
          auditGrade: audit.grade,
          criticalCount: audit.criticalCount,
          warningCount: audit.warningCount,
        });
      }

      const meta: NetworkMeta = {
        network,
        label: NETWORK_CONFIG[network].label,
        rpcEndpoint: endpoint,
        chainName: chainNameRaw.toString(),
        specName: api.runtimeVersion.specName.toString(),
        specVersion: api.runtimeVersion.specVersion.toNumber(),
        blockNumber,
        totalNetworks,
        fetchedAt: new Date().toISOString(),
        latencyMs: Date.now() - t0,
        cached: false,
      };

      cacheMap.set(network, {
        meta,
        subnets,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return { meta, subnets };
    } finally {
      await api.disconnect();
    }
  })();

  inflightMap.set(network, promise);
  try {
    return await promise;
  } finally {
    inflightMap.delete(network);
  }
}

export function normalizeNetworkParam(raw: string | null): NetworkId {
  return raw === 'test' ? 'test' : 'finney';
}
