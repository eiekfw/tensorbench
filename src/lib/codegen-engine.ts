import type { AuditReport, NetworkMeta, SubnetSnapshot } from './types';

export interface GeneratedArtifacts {
  subnetSpecYaml: string;
  btcliCommands: string;
  pythonSdk: string;
  typescriptPolkadot: string;
  solidityPrecompile: string;
}

export function generateDeveloperArtifacts(
  subnet: SubnetSnapshot,
  meta: NetworkMeta,
  audit: AuditReport
): GeneratedArtifacts {
  const h = subnet.hyperparams;
  const remediations = audit.rules
    .filter((r) => Boolean(r.remediationCmd))
    .map((r) => `# [${r.id} - ${r.severity.toUpperCase()}] ${r.title}\n${r.remediationCmd}`);

  const subnetSpecYaml = `# TensorBench Declarative SubnetSpec Snapshot
# Generated from live Bittensor ${meta.label} at block #${meta.blockNumber}
apiVersion: tensorbench.bittensor.dev/v1
kind: SubnetSpec
metadata:
  netuid: ${subnet.netuid}
  name: "${subnet.name}"
  network: ${meta.network}
  rpcEndpoint: "${meta.rpcEndpoint}"
  snapshotBlock: ${meta.blockNumber}
  ownerSs58: "${subnet.ownerSs58}"
  ownerEvmH160: "${subnet.ownerEvmH160}"
dtaoPool:
  taoReserve: ${subnet.taoIn.toFixed(6)}
  alphaInReserve: ${subnet.alphaIn.toFixed(6)}
  alphaOutSupply: ${subnet.alphaOut.toFixed(6)}
  spotPriceTao: ${subnet.spotPriceTao.toFixed(6)}
  movingPriceTao: ${subnet.movingPriceTao.toFixed(6)}
  spotVsMovingSpreadPct: ${subnet.priceSpreadPct.toFixed(2)}
  slippage100TaoPct: ${subnet.slippage100TaoPct.toFixed(2)}
hyperparameters:
  tempo: ${h.tempo}
  immunityPeriod: ${h.immunityPeriod}
  maxAllowedUids: ${h.maxAllowedUids}
  maxAllowedValidators: ${h.maxAllowedValidators}
  minAllowedWeights: ${h.minAllowedWeights}
  maxWeightsLimit: ${h.maxWeightsLimit}
  weightsRateLimit: ${h.weightsRateLimit}
  servingRateLimit: ${h.servingRateLimit}
  burnTao: ${h.burnTao.toFixed(6)}
  commitRevealWeightsEnabled: ${h.commitRevealWeightsEnabled}
  commitRevealPeriod: ${h.commitRevealPeriod}
  liquidAlphaOn: ${h.liquidAlphaOn}
  alphaLow: ${h.alphaLow.toFixed(3)}
  alphaHigh: ${h.alphaHigh.toFixed(3)}
  registrationAllowed: ${h.registrationAllowed}
  yuma3On: ${h.yuma3On}
auditSummary:
  score: ${audit.score}
  grade: "${audit.grade}"
  critical: ${audit.criticalCount}
  warnings: ${audit.warningCount}
  passed: ${audit.passCount}
`;

  const btcliCommands = `# TensorBench btcli Diagnostics & Remediation Bundle
# Target: SN${subnet.netuid} (${subnet.name}) on ${meta.label} (Block #${meta.blockNumber})

# 1. Inspect live subnet hyperparameters & metagraph
btcli subnet hyperparameters --netuid ${subnet.netuid} --subtensor.network ${meta.network}
btcli subnet metagraph --netuid ${subnet.netuid} --subtensor.network ${meta.network}

# 2. Check live dTAO pool liquidity & moving price
btcli subnet show --netuid ${subnet.netuid} --subtensor.network ${meta.network}

# 3. Recommended Owner Remediations (${remediations.length} found)
${
  remediations.length > 0
    ? remediations.join('\n\n')
    : '# All configurable hyperparameter checks passed! No owner remediation required.'
}
`;

  const pythonSdk = `"""
TensorBench Generated Monitor — SN${subnet.netuid} (${subnet.name})
Requires: pip install bittensor>=9.0.0
Network: ${meta.label} (${meta.rpcEndpoint})
"""
import bittensor as bt

NETUID = ${subnet.netuid}
NETWORK = "${meta.network}"

def main():
    subtensor = bt.Subtensor(network=NETWORK)
    block = subtensor.get_current_block()
    info = subtensor.subnet(NETUID)
    hyper = subtensor.get_subnet_hyperparameters(NETUID)

    tao_in = float(info.tao_in)
    alpha_in = float(info.alpha_in)
    spot_price = tao_in / alpha_in if alpha_in > 0 else 0.0

    # Constant-product unstake slippage check for 100 TAO notional
    alpha_to_sell = 100.0 / spot_price if spot_price > 0 else 0.0
    k = tao_in * alpha_in
    tao_out = tao_in - (k / (alpha_in + alpha_to_sell)) if alpha_to_sell > 0 else 0.0
    slippage_100 = ((100.0 - tao_out) / 100.0) * 100.0

    print(f"[Block #{block}] SN{NETUID} {info.subnet_name}")
    print(f"  Reserves     : {tao_in:,.2f} TAO / {alpha_in:,.2f} Alpha")
    print(f"  Spot Price   : {spot_price:.6f} TAO | Moving: {float(info.moving_price):.6f} TAO")
    print(f"  100-TAO Slip : {slippage_100:.2f}%")
    print(f"  CommitReveal : {hyper.commit_reveal_weights_enabled} | LiquidAlpha: {hyper.liquid_alpha_enabled}")

if __name__ == "__main__":
    main()
`;

  const typescriptPolkadot = `/**
 * TensorBench Generated Subtensor Query — SN${subnet.netuid} (${subnet.name})
 * Requires: npm install @polkadot/api
 */
import { ApiPromise, WsProvider } from '@polkadot/api';

const RPC_ENDPOINT = '${meta.rpcEndpoint}';
const NETUID = ${subnet.netuid};
const RAO_PER_TAO = 1e9;

async function inspectSubnet() {
  const provider = new WsProvider(RPC_ENDPOINT);
  const api = await ApiPromise.create({ provider });

  const [header, taoInRaw, alphaInRaw, alphaOutRaw, tempoRaw, crRaw, laRaw] =
    await Promise.all([
      api.rpc.chain.getHeader(),
      api.query.subtensorModule.subnetTAO(NETUID),
      api.query.subtensorModule.subnetAlphaIn(NETUID),
      api.query.subtensorModule.subnetAlphaOut(NETUID),
      api.query.subtensorModule.tempo(NETUID),
      api.query.subtensorModule.commitRevealWeightsEnabled(NETUID),
      api.query.subtensorModule.liquidAlphaOn(NETUID),
    ]);

  const taoIn = Number(taoInRaw.toString()) / RAO_PER_TAO;
  const alphaIn = Number(alphaInRaw.toString()) / RAO_PER_TAO;
  const alphaOut = Number(alphaOutRaw.toString()) / RAO_PER_TAO;
  const spotPrice = alphaIn > 0 ? taoIn / alphaIn : 0;

  console.log({
    block: header.number.toNumber(),
    netuid: NETUID,
    taoIn,
    alphaIn,
    alphaOut,
    spotPriceTao: spotPrice,
    tempo: Number(tempoRaw.toString()),
    commitReveal: crRaw.toHuman(),
    liquidAlpha: laRaw.toHuman(),
  });

  await api.disconnect();
}

inspectSubnet().catch(console.error);
`;

  const solidityPrecompile = `// SPDX-License-Identifier: MIT
// Subtensor EVM Precompile Interface for SN${subnet.netuid} (${subnet.name})
// Official Precompiles: Staking (0x805), Subnet (0x803), Metagraph (0x802)
pragma solidity ^0.8.24;

interface ISubtensorStaking {
    function addStake(bytes32 hotkey, uint256 netuid) external payable;
    function removeStake(bytes32 hotkey, uint256 amount, uint256 netuid) external;
    function getStake(bytes32 hotkey, bytes32 coldkey, uint256 netuid) external view returns (uint256);
}

interface ISubtensorMetagraph {
    function getUidCount(uint16 netuid) external view returns (uint16);
    function getIsActive(uint16 netuid, uint16 uid) external view returns (bool);
    function getStake(uint16 netuid, uint16 uid) external view returns (uint64);
}

contract TensorBenchSubnetGuard {
    ISubtensorMetagraph public constant METAGRAPH =
        ISubtensorMetagraph(0x0000000000000000000000000000000000000802);

    uint16 public constant TARGET_NETUID = ${subnet.netuid};
    address public constant SNAPSHOT_OWNER_H160 = ${subnet.ownerEvmH160};

    function liveNeuronCount() external view returns (uint16) {
        return METAGRAPH.getUidCount(TARGET_NETUID);
    }
}
`;

  return {
    subnetSpecYaml,
    btcliCommands,
    pythonSdk,
    typescriptPolkadot,
    solidityPrecompile,
  };
}
