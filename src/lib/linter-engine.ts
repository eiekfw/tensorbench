import type {
  AuditReport,
  AuditRuleResult,
  NetworkId,
  SubnetHyperparameters,
  SubnetSnapshot,
} from './types';

type AuditableSubnet = Pick<
  SubnetSnapshot,
  | 'netuid'
  | 'taoIn'
  | 'alphaIn'
  | 'alphaOut'
  | 'spotPriceTao'
  | 'movingPriceTao'
  | 'priceSpreadPct'
  | 'slippage100TaoPct'
  | 'activeNeurons'
> & {
  hyperparams: SubnetHyperparameters;
};

/**
 * Deterministic 12-rule Bittensor Subnet Engineering & Economic Security Linter.
 */
export function runSubnetAudit(
  subnet: AuditableSubnet,
  network: NetworkId,
  blockNumber: number
): AuditReport {
  const h = subnet.hyperparams;
  const rules: AuditRuleResult[] = [];

  // 1. CR-01 Commit-Reveal Weight Protection
  rules.push({
    id: 'CR-01',
    category: 'Anti-Copying',
    title: 'Commit-Reveal weight protection',
    severity: h.commitRevealWeightsEnabled ? 'pass' : 'critical',
    currentValue: h.commitRevealWeightsEnabled
      ? `Enabled (${h.commitRevealPeriod} tempos)`
      : 'Disabled',
    recommendedValue: 'Enabled (1–3 tempos)',
    impact: h.commitRevealWeightsEnabled
      ? 'Validators must commit hashed weights prior to reveal, preventing same-tempo weight mirroring.'
      : 'Plaintext weights are immediately visible on-chain; free-riding validators can copy top stakes with zero evaluation compute.',
    remediationCmd: h.commitRevealWeightsEnabled
      ? undefined
      : `btcli sudo set --netuid ${subnet.netuid} --param commit_reveal_weights_enabled --value true`,
  });

  // 2. LA-02 Liquid Alpha Active
  rules.push({
    id: 'LA-02',
    category: 'Anti-Copying',
    title: 'Liquid Alpha dynamic EMA bonds',
    severity: h.liquidAlphaOn ? 'pass' : 'warning',
    currentValue: h.liquidAlphaOn ? 'Enabled' : 'Disabled (static α)',
    recommendedValue: 'Enabled',
    impact: h.liquidAlphaOn
      ? 'Bond smoothing adapts per validator-miner pair, rewarding early accurate evaluation.'
      : 'Static global bond EMA allows late-joining consensus followers to catch up rapidly.',
    remediationCmd: h.liquidAlphaOn
      ? undefined
      : `btcli sudo set --netuid ${subnet.netuid} --param liquid_alpha_enabled --value true`,
  });

  // 3. LA-03 Liquid Alpha Bounds Separation
  const alphaSpread = h.alphaHigh - h.alphaLow;
  const laBoundsStatus = !h.liquidAlphaOn
    ? 'warning'
    : alphaSpread >= 0.15 && h.alphaHigh <= 0.95 && h.alphaLow >= 0.1
      ? 'pass'
      : 'warning';
  rules.push({
    id: 'LA-03',
    category: 'Anti-Copying',
    title: 'Liquid Alpha bounds calibration',
    severity: laBoundsStatus,
    currentValue: `α_low=${h.alphaLow.toFixed(2)}, α_high=${h.alphaHigh.toFixed(2)}`,
    recommendedValue: 'α_low 0.20–0.70, α_high 0.85–0.92 (spread ≥ 0.15)',
    impact:
      laBoundsStatus === 'pass'
        ? 'Sufficient spread between consensus-aligned and deviating bond smoothing rates.'
        : 'Narrow or inactive Liquid Alpha bounds reduce incentive separation between early discovery and laggy copying.',
    remediationCmd:
      laBoundsStatus === 'pass'
        ? undefined
        : `btcli sudo set --netuid ${subnet.netuid} --param alpha_values --value "0.70,0.90"`,
  });

  // 4. AMM-04 Pool Liquidity Depth (100-TAO Unstake Slippage)
  const slip = subnet.slippage100TaoPct;
  const depthSev = slip > 15 ? 'critical' : slip > 5 ? 'warning' : 'pass';
  rules.push({
    id: 'AMM-04',
    category: 'dTAO AMM',
    title: 'Pool depth (100 TAO unstake slippage)',
    severity: depthSev,
    currentValue: `${slip.toFixed(2)}% slippage (${subnet.taoIn.toFixed(1)} τ reserve)`,
    recommendedValue: '< 5.0% slippage (≥ 2,000 τ reserve)',
    impact:
      depthSev === 'pass'
        ? 'Healthy constant-product pool depth absorbs mid-size validator exits without severe alpha devaluation.'
        : 'Thin TAO liquidity amplifies volatility and MEV sandwich risk during routine validator unstaking.',
  });

  // 5. AMM-05 Spot vs Moving-Price Arbitrage Divergence
  const absSpread = Math.abs(subnet.priceSpreadPct);
  const spreadSev = absSpread > 25 ? 'critical' : absSpread > 10 ? 'warning' : 'pass';
  rules.push({
    id: 'AMM-05',
    category: 'dTAO AMM',
    title: 'Spot vs Moving-Price divergence',
    severity: spreadSev,
    currentValue: `${subnet.priceSpreadPct >= 0 ? '+' : ''}${subnet.priceSpreadPct.toFixed(2)}%`,
    recommendedValue: 'Within ±10% of SubnetMovingPrice',
    impact:
      spreadSev === 'pass'
        ? 'Spot AMM price closely tracks SubnetMovingPrice; emission allocation is stable.'
        : 'Large divergence signals rapid capital shock; emission shares will drift until EMA catches up.',
  });

  // 6. AMM-06 Circulating Alpha Overhang Ratio
  const overhang = subnet.alphaIn > 0 ? subnet.alphaOut / subnet.alphaIn : 0;
  const overhangSev = overhang > 12 ? 'critical' : overhang > 6 ? 'warning' : 'pass';
  rules.push({
    id: 'AMM-06',
    category: 'dTAO AMM',
    title: 'Alpha overhang ratio (AlphaOut / AlphaIn)',
    severity: overhangSev,
    currentValue: `${overhang.toFixed(2)}× (${subnet.alphaOut.toFixed(0)} out / ${subnet.alphaIn.toFixed(0)} in)`,
    recommendedValue: '≤ 6.0× pool reserve',
    impact:
      overhangSev === 'pass'
        ? 'Circulating staked Alpha is balanced relative to AMM liquidity reserves.'
        : 'High external Alpha supply relative to pool liquidity creates asymmetric exit-rush slippage risk.',
  });

  // 7. CON-07 Immunity Period vs Tempo Ratio
  const immunityTempos = h.tempo > 0 ? h.immunityPeriod / h.tempo : 0;
  const immunitySev = immunityTempos < 5 ? 'critical' : immunityTempos < 10 ? 'warning' : 'pass';
  rules.push({
    id: 'CON-07',
    category: 'Consensus',
    title: 'Miner immunity runway (Immunity / Tempo)',
    severity: immunitySev,
    currentValue: `${immunityTempos.toFixed(1)} tempos (${h.immunityPeriod} blocks / ${h.tempo} tempo)`,
    recommendedValue: '≥ 10 tempos (typically 4,000–7,200 blocks)',
    impact:
      immunitySev === 'pass'
        ? 'Newly registered miners get enough evaluation epochs to warm up and earn weights before pruning.'
        : 'Short immunity runway can prune legitimate new miners before validators complete initial scoring cycles.',
    remediationCmd:
      immunitySev === 'pass'
        ? undefined
        : `btcli sudo set --netuid ${subnet.netuid} --param immunity_period --value ${Math.max(4096, h.tempo * 12)}`,
  });

  // 8. CON-08 Weights Rate Limit vs Tempo Alignment
  const wrlSev =
    h.weightsRateLimit > h.tempo * 2
      ? 'critical'
      : h.weightsRateLimit > h.tempo
        ? 'warning'
        : 'pass';
  rules.push({
    id: 'CON-08',
    category: 'Consensus',
    title: 'Weights rate-limit vs Tempo alignment',
    severity: wrlSev,
    currentValue: `${h.weightsRateLimit} blocks (Tempo: ${h.tempo})`,
    recommendedValue: '≤ Tempo (typically 100 blocks)',
    impact:
      wrlSev === 'pass'
        ? 'Validators can refresh weight vectors at least once every epoch without rate-limit rejections.'
        : 'Weights rate limit exceeds Tempo, causing validators to miss epochs and degrade VTrust.',
    remediationCmd:
      wrlSev === 'pass'
        ? undefined
        : `btcli sudo set --netuid ${subnet.netuid} --param weights_rate_limit --value ${Math.min(100, h.tempo)}`,
  });

  // 9. CON-09 Validator Set Decentralization
  const valSev =
    h.maxAllowedValidators < 16 ? 'critical' : h.maxAllowedValidators < 32 ? 'warning' : 'pass';
  rules.push({
    id: 'CON-09',
    category: 'Consensus',
    title: 'Validator permit decentralization',
    severity: valSev,
    currentValue: `${h.maxAllowedValidators} max validator permits`,
    recommendedValue: '≥ 32 validator permits (64 standard)',
    impact:
      valSev === 'pass'
        ? 'Broad validator permit ceiling supports resilient stake-weighted Yuma median consensus.'
        : 'Small validator set increases collusion risk and reduces Yuma consensus diversity.',
    remediationCmd:
      valSev === 'pass'
        ? undefined
        : `btcli sudo set --netuid ${subnet.netuid} --param max_allowed_validators --value 64`,
  });

  // 10. CON-10 Minimum Weight Vector Diversity
  const minWSev = h.minAllowedWeights < 1 ? 'critical' : h.minAllowedWeights < 4 ? 'warning' : 'pass';
  rules.push({
    id: 'CON-10',
    category: 'Consensus',
    title: 'Minimum weight vector diversity',
    severity: minWSev,
    currentValue: `${h.minAllowedWeights} min UIDs per weight tx`,
    recommendedValue: '≥ 4 UIDs (or calibrated to miner cohort)',
    impact:
      minWSev === 'pass'
        ? 'Validators must score a meaningful breadth of miners rather than single-miner self-dealing.'
        : 'Low min_allowed_weights makes single-UID collusion or degenerate 1-miner weighting easier.',
    remediationCmd:
      minWSev === 'pass'
        ? undefined
        : `btcli sudo set --netuid ${subnet.netuid} --param min_allowed_weights --value 8`,
  });

  // 11. REG-11 Registration Gate & Burn Calibration
  const regSev = !h.registrationAllowed ? 'warning' : h.burnTao > 10 ? 'warning' : 'pass';
  rules.push({
    id: 'REG-11',
    category: 'Registration',
    title: 'Registration access & recycle burn',
    severity: regSev,
    currentValue: h.registrationAllowed
      ? `Open (${h.burnTao.toFixed(4)} τ burn)`
      : `Closed (${h.burnTao.toFixed(4)} τ burn)`,
    recommendedValue: 'Open with burn ≤ 10 τ',
    impact: !h.registrationAllowed
      ? 'Closed registrations block organic miner competition and cap subnet innovation.'
      : h.burnTao > 10
        ? 'Elevated recycle burn raises onboarding friction for independent miners.'
        : 'Permissionless miner entry is open at sustainable burn cost.',
  });

  // 12. CAP-12 UID Slot Saturation
  const utilPct = h.maxAllowedUids > 0 ? (subnet.activeNeurons / h.maxAllowedUids) * 100 : 0;
  const capSev = subnet.activeNeurons < 8 ? 'warning' : utilPct >= 99 ? 'pass' : 'pass';
  rules.push({
    id: 'CAP-12',
    category: 'Registration',
    title: 'UID slot utilization',
    severity: capSev,
    currentValue: `${subnet.activeNeurons} / ${h.maxAllowedUids} UIDs (${utilPct.toFixed(1)}%)`,
    recommendedValue: '≥ 8 active UIDs across subnet slots',
    impact:
      capSev === 'pass'
        ? 'Active miner/validator cohort populates the subnet metagraph.'
        : 'Very low active UID count indicates an early-stage or under-populated subnet.',
  });

  let criticalCount = 0;
  let warningCount = 0;
  let passCount = 0;
  let penalty = 0;

  for (const r of rules) {
    if (r.severity === 'critical') {
      criticalCount++;
      penalty += 14;
    } else if (r.severity === 'warning') {
      warningCount++;
      penalty += 6;
    } else {
      passCount++;
    }
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade: AuditReport['grade'] =
    score >= 88 ? 'A' : score >= 75 ? 'B' : score >= 62 ? 'C' : score >= 48 ? 'D' : 'F';

  return {
    netuid: subnet.netuid,
    network,
    blockNumber,
    score,
    grade,
    criticalCount,
    warningCount,
    passCount,
    rules,
  };
}
