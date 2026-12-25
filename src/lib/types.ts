export type NetworkId = 'finney' | 'test';

export interface NetworkMeta {
  network: NetworkId;
  label: string;
  rpcEndpoint: string;
  chainName: string;
  specName: string;
  specVersion: number;
  blockNumber: number;
  totalNetworks: number;
  fetchedAt: string;
  latencyMs: number;
  cached: boolean;
}

export interface SubnetHyperparameters {
  tempo: number;
  immunityPeriod: number;
  maxAllowedUids: number;
  maxAllowedValidators: number;
  minAllowedWeights: number;
  maxWeightsLimit: number;
  weightsRateLimit: number;
  servingRateLimit: number;
  burnTao: number;
  difficulty: string;
  kappa: number;
  rho: number;
  activityCutoff: number;
  commitRevealWeightsEnabled: boolean;
  commitRevealPeriod: number;
  liquidAlphaOn: boolean;
  alphaLow: number;
  alphaHigh: number;
  registrationAllowed: boolean;
  yuma3On: boolean;
}

export interface SubnetSnapshot {
  netuid: number;
  name: string;
  symbol: string;
  description: string;
  ownerSs58: string;
  ownerEvmH160: string;
  activeNeurons: number;
  taoIn: number; // TAO reserve in AMM pool
  alphaIn: number; // Alpha reserve in AMM pool
  alphaOut: number; // Circulating/staked Alpha outside pool
  spotPriceTao: number; // taoIn / alphaIn
  movingPriceTao: number; // Decoded I96F32 SubnetMovingPrice
  priceSpreadPct: number; // (spot - moving) / moving * 100
  poolConstantK: number; // taoIn * alphaIn
  marketCapTao: number; // (alphaIn + alphaOut) * spotPriceTao
  slippage100TaoPct: number; // Precomputed unstake slippage for 100 TAO notional
  emissionSharePct: number; // Estimated share among active non-root subnets by movingPrice
  volumeTao: number;
  hyperparams: SubnetHyperparameters;
  auditScore: number;
  auditGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  criticalCount: number;
  warningCount: number;
}

export type AuditSeverity = 'critical' | 'warning' | 'pass';
export type AuditCategory = 'Consensus' | 'dTAO AMM' | 'Anti-Copying' | 'Registration';

export interface AuditRuleResult {
  id: string;
  category: AuditCategory;
  title: string;
  severity: AuditSeverity;
  currentValue: string;
  recommendedValue: string;
  impact: string;
  remediationCmd?: string;
}

export interface AuditReport {
  netuid: number;
  network: NetworkId;
  blockNumber: number;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  criticalCount: number;
  warningCount: number;
  passCount: number;
  rules: AuditRuleResult[];
}

export interface ShockSimulationInput {
  direction: 'stake' | 'unstake';
  taoNotional: number; // Amount in TAO (for unstake, converted to Alpha at current spot price)
  temposToProject: number; // e.g., 12–48 tempos
  emaSmoothingAlpha: number; // e.g., 0.12 per tempo
  totalNetworkMovingPriceSum: number;
}

export interface ConvergencePoint {
  tempo: number;
  spotPrice: number;
  movingPrice: number;
  spreadPct: number;
  emissionSharePct: number;
}

export interface DepthPoint {
  taoSize: number;
  stakeSlippagePct: number;
  unstakeSlippagePct: number;
}

export interface ShockSimulationResult {
  direction: 'stake' | 'unstake';
  taoNotional: number;
  alphaDelta: number;
  taoDelta: number;
  preSpotPrice: number;
  postSpotPrice: number;
  effectivePrice: number;
  priceImpactPct: number;
  slippagePct: number;
  postTaoIn: number;
  postAlphaIn: number;
  postSpreadVsMovingPct: number;
  preEmissionSharePct: number;
  postEquilibriumEmissionSharePct: number;
  convergenceCurve: ConvergencePoint[];
  depthCurve: DepthPoint[];
}

export interface MigrationSimulationInput {
  source: SubnetSnapshot;
  target: SubnetSnapshot;
  taoNotionalToMove: number;
  totalNetworkMovingPriceSum: number;
}

export interface MigrationSimulationResult {
  sourceNetuid: number;
  targetNetuid: number;
  alphaSold: number;
  intermediateTao: number;
  alphaBought: number;
  hop1SlippagePct: number;
  hop2SlippagePct: number;
  combinedSlippagePct: number;
  effectiveValueLossTao: number;
  sourcePostSpot: number;
  targetPostSpot: number;
  emissionDeltaPct: number;
}

export interface LiquidAlphaInput {
  liquidAlphaOn: boolean;
  alphaLow: number; // 0.0 - 1.0
  alphaHigh: number; // 0.0 - 1.0
  commitRevealEnabled: boolean;
  commitRevealPeriod: number; // tempos
  copycatLagTempos: number; // 1 - 6
  epochs: number; // 12 - 36
}

export interface LiquidAlphaEpochPoint {
  epoch: number;
  honestBond: number;
  copycatBond: number;
  honestDividendSharePct: number;
  copycatDividendSharePct: number;
  honestAlphaEffective: number;
  copycatAlphaEffective: number;
}

export interface LiquidAlphaResult {
  points: LiquidAlphaEpochPoint[];
  finalHonestSharePct: number;
  finalCopycatSharePct: number;
  copycatSuppressionPct: number;
  defenseRating: 'Hardened' | 'Moderate' | 'Vulnerable';
  summary: string;
}
