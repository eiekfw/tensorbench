import { describe, expect, it } from 'vitest';
import {
  compute100TaoSlippagePct,
  computePoolSwap,
  simulateCrossSubnetMigration,
  simulateDtaoShock,
} from '../dtao-engine';
import { simulateLiquidAlpha } from '../yuma3-engine';
import { runSubnetAudit } from '../linter-engine';
import { generateDeveloperArtifacts } from '../codegen-engine';
import type { NetworkMeta, SubnetSnapshot } from '../types';

const sampleSubnet: SubnetSnapshot = {
  netuid: 44,
  name: 'Score',
  symbol: 'SN44',
  description: 'Computer vision sports analytics subnet',
  ownerSs58: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
  ownerEvmH160: '0xd43593c715fdd31c61141abd04a99fd6822c8558',
  activeNeurons: 256,
  taoIn: 4000,
  alphaIn: 100000,
  alphaOut: 320000,
  spotPriceTao: 0.04,
  movingPriceTao: 0.039,
  priceSpreadPct: 2.56,
  poolConstantK: 400000000,
  marketCapTao: 16800,
  slippage100TaoPct: compute100TaoSlippagePct(4000, 100000),
  emissionSharePct: 3.1,
  volumeTao: 15200,
  hyperparams: {
    tempo: 360,
    immunityPeriod: 5000,
    maxAllowedUids: 256,
    maxAllowedValidators: 64,
    minAllowedWeights: 8,
    maxWeightsLimit: 65535,
    weightsRateLimit: 100,
    servingRateLimit: 50,
    burnTao: 0.5,
    difficulty: '10000000',
    kappa: 32767,
    rho: 10,
    activityCutoff: 5000,
    commitRevealWeightsEnabled: true,
    commitRevealPeriod: 1,
    liquidAlphaOn: true,
    alphaLow: 0.7,
    alphaHigh: 0.9,
    registrationAllowed: true,
    yuma3On: true,
  },
  auditScore: 94,
  auditGrade: 'A',
  criticalCount: 0,
  warningCount: 1,
};

describe('dTAO AMM engine', () => {
  it('preserves constant product k = taoIn * alphaIn on stake and unstake', () => {
    const kBefore = 4000 * 100000;
    const stake = computePoolSwap(4000, 100000, 'stake', 500);
    expect(stake.postTaoIn * stake.postAlphaIn).toBeCloseTo(kBefore, 2);
    expect(stake.postSpotPrice).toBeGreaterThan(stake.preSpotPrice);
    expect(stake.slippagePct).toBeGreaterThan(0);

    const unstake = computePoolSwap(4000, 100000, 'unstake', 500);
    expect(unstake.postTaoIn * unstake.postAlphaIn).toBeCloseTo(kBefore, 2);
    expect(unstake.postSpotPrice).toBeLessThan(unstake.preSpotPrice);
    expect(unstake.slippagePct).toBeGreaterThan(0);
  });

  it('converges moving price toward post-shock spot price over tempos', () => {
    const sim = simulateDtaoShock(sampleSubnet, {
      direction: 'unstake',
      taoNotional: 800,
      temposToProject: 24,
      emaSmoothingAlpha: 0.15,
      totalNetworkMovingPriceSum: 1.25,
    });
    expect(sim.convergenceCurve.length).toBe(25);
    const first = sim.convergenceCurve[0];
    const last = sim.convergenceCurve[sim.convergenceCurve.length - 1];
    expect(Math.abs(last.movingPrice - sim.postSpotPrice)).toBeLessThan(
      Math.abs(first.movingPrice - sim.postSpotPrice)
    );
    expect(sim.depthCurve.length).toBe(9);
  });

  it('computes compound two-hop slippage on cross-subnet migration', () => {
    const target: SubnetSnapshot = {
      ...sampleSubnet,
      netuid: 80,
      name: 'Openroboto',
      taoIn: 1200,
      alphaIn: 60000,
      spotPriceTao: 0.02,
      emissionSharePct: 1.4,
    };
    const mig = simulateCrossSubnetMigration({
      source: sampleSubnet,
      target,
      taoNotionalToMove: 200,
      totalNetworkMovingPriceSum: 1.25,
    });
    expect(mig.combinedSlippagePct).toBeGreaterThan(mig.hop1SlippagePct);
    expect(mig.combinedSlippagePct).toBeGreaterThan(mig.hop2SlippagePct);
    expect(mig.effectiveValueLossTao).toBeGreaterThan(0);
  });
});

describe('Yuma3 Liquid Alpha engine', () => {
  it('suppresses copycat validator dividends when Commit-Reveal + Liquid Alpha are enabled', () => {
    const hardened = simulateLiquidAlpha({
      liquidAlphaOn: true,
      alphaLow: 0.3,
      alphaHigh: 0.9,
      commitRevealEnabled: true,
      commitRevealPeriod: 2,
      copycatLagTempos: 2,
      epochs: 20,
    });
    const exposed = simulateLiquidAlpha({
      liquidAlphaOn: false,
      alphaLow: 0.7,
      alphaHigh: 0.9,
      commitRevealEnabled: false,
      commitRevealPeriod: 0,
      copycatLagTempos: 1,
      epochs: 20,
    });
    expect(hardened.finalHonestSharePct).toBeGreaterThan(exposed.finalHonestSharePct);
    expect(hardened.defenseRating).toBe('Hardened');
    expect(exposed.defenseRating).toBe('Vulnerable');
  });
});

describe('12-Rule Hyperparameter Linter & Codegen', () => {
  it('scores hardened subnet high and flags disabled Commit-Reveal as critical', () => {
    const cleanAudit = runSubnetAudit(sampleSubnet, 'finney', 9798422);
    expect(cleanAudit.rules).toHaveLength(12);
    expect(cleanAudit.score).toBeGreaterThanOrEqual(90);
    expect(cleanAudit.grade).toBe('A');

    const weakened = {
      ...sampleSubnet,
      taoIn: 150,
      slippage100TaoPct: compute100TaoSlippagePct(150, 10000),
      hyperparams: {
        ...sampleSubnet.hyperparams,
        commitRevealWeightsEnabled: false,
        liquidAlphaOn: false,
        weightsRateLimit: 900,
      },
    };
    const weakAudit = runSubnetAudit(weakened, 'finney', 9798422);
    expect(weakAudit.criticalCount).toBeGreaterThanOrEqual(3);
    expect(weakAudit.score).toBeLessThan(cleanAudit.score);
  });

  it('generates YAML, btcli, Python, TypeScript, and Solidity artifacts', () => {
    const meta: NetworkMeta = {
      network: 'finney',
      label: 'Finney Mainnet',
      rpcEndpoint: 'wss://entrypoint-finney.opentensor.ai:443',
      chainName: 'Bittensor',
      specName: 'node-subtensor',
      specVersion: 602,
      blockNumber: 9798422,
      totalNetworks: 129,
      fetchedAt: new Date().toISOString(),
      latencyMs: 320,
      cached: false,
    };
    const audit = runSubnetAudit(sampleSubnet, 'finney', meta.blockNumber);
    const artifacts = generateDeveloperArtifacts(sampleSubnet, meta, audit);
    expect(artifacts.subnetSpecYaml).toContain('netuid: 44');
    expect(artifacts.btcliCommands).toContain('--netuid 44');
    expect(artifacts.pythonSdk).toContain('NETUID = 44');
    expect(artifacts.typescriptPolkadot).toContain('const NETUID = 44');
    expect(artifacts.solidityPrecompile).toContain('TARGET_NETUID = 44');
  });
});
