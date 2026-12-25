import type { LiquidAlphaEpochPoint, LiquidAlphaInput, LiquidAlphaResult } from './types';

/**
 * Deterministic Yuma Consensus v3 + Liquid Alpha Bond EMA & Commit-Reveal Defense Simulator.
 * Compares an Honest Early-Discovery Validator vs a Lagging Weight-Copying Validator
 * tracking a shifting high-performing miner over N epochs.
 */
export function simulateLiquidAlpha(input: LiquidAlphaInput): LiquidAlphaResult {
  const epochs = Math.max(8, Math.min(40, Math.round(input.epochs)));
  const alphaLow = Math.max(0.05, Math.min(0.95, input.alphaLow));
  const alphaHigh = Math.max(alphaLow, Math.min(0.99, input.alphaHigh));
  const staticAlpha = 0.9; // Classic Yuma static bond EMA smoothing rate when Liquid Alpha is disabled

  const effectiveLag = input.commitRevealEnabled
    ? input.copycatLagTempos + Math.max(1, input.commitRevealPeriod)
    : Math.max(0.25, input.copycatLagTempos * 0.35); // Without Commit-Reveal, copycats can mirror nearly same-epoch

  const points: LiquidAlphaEpochPoint[] = [];

  let honestBond = 0.08;
  let copycatBond = 0.08;

  // Sigmoid steepness parameter controlling transition between alpha_low and alpha_high
  const steepness = 10;
  const midpoint = 0.22;

  for (let epoch = 1; epoch <= epochs; epoch++) {
    // Realistic organic miner-performance turnover across epochs (new top miners emerge every few tempos)
    const consensusTarget =
      0.52 + 0.34 * Math.sin(epoch * 0.55) + 0.12 * Math.cos(epoch * 1.15);

    // Honest validator actively queries miners and tracks real-time quality with minimal divergence
    const honestDistance = Math.max(0.02, 0.055 * Math.exp(-epoch / 8) + 0.02);

    // Copycat validator lags behind by effectiveLag epochs, missing organic miner rank shifts
    const laggedEpoch = Math.max(0, epoch - effectiveLag);
    const copycatObserved =
      laggedEpoch === 0
        ? 0.2
        : 0.52 + 0.34 * Math.sin(laggedEpoch * 0.55) + 0.12 * Math.cos(laggedEpoch * 1.15);
    const baseLagError = Math.abs(consensusTarget - copycatObserved);
    const commitPenalty = input.commitRevealEnabled
      ? Math.min(0.45, 0.15 * input.commitRevealPeriod)
      : 0.01;
    const copycatDistance = Math.min(0.95, baseLagError + commitPenalty);

    // Dynamic Liquid Alpha scaling: close to consensus -> alphaHigh (fast bond accumulation);
    // far from consensus -> alphaLow (dampened bond accumulation).
    const computeAlpha = (distance: number): number => {
      if (!input.liquidAlphaOn) return staticAlpha;
      const sig = 1 / (1 + Math.exp(steepness * (distance - midpoint)));
      return alphaLow + (alphaHigh - alphaLow) * sig;
    };

    const honestAlpha = computeAlpha(honestDistance);
    const copycatAlpha = computeAlpha(copycatDistance);

    // Instantaneous bond delta proportional to clipped weight alignment
    const honestDeltaB = Math.max(0.05, 1 - honestDistance * 0.85);
    const copycatDeltaB = Math.max(0.02, 1 - copycatDistance * 1.15);

    // Yuma3 EMA bond update: B(t) = alpha * deltaB + (1 - alpha) * B(t-1)
    honestBond = honestAlpha * honestDeltaB + (1 - honestAlpha) * honestBond;
    copycatBond = copycatAlpha * copycatDeltaB + (1 - copycatAlpha) * copycatBond;

    const bondSum = Math.max(honestBond + copycatBond, 1e-6);
    const honestDividendSharePct = (honestBond / bondSum) * 100;
    const copycatDividendSharePct = (copycatBond / bondSum) * 100;

    points.push({
      epoch,
      honestBond: Number(honestBond.toFixed(4)),
      copycatBond: Number(copycatBond.toFixed(4)),
      honestDividendSharePct: Number(honestDividendSharePct.toFixed(2)),
      copycatDividendSharePct: Number(copycatDividendSharePct.toFixed(2)),
      honestAlphaEffective: Number(honestAlpha.toFixed(3)),
      copycatAlphaEffective: Number(copycatAlpha.toFixed(3)),
    });
  }

  const last = points[points.length - 1];
  const copycatSuppressionPct = Math.max(
    0,
    Number(((50 - last.copycatDividendSharePct) / 50 * 100).toFixed(1))
  );

  let defenseRating: 'Hardened' | 'Moderate' | 'Vulnerable' = 'Vulnerable';
  if (input.commitRevealEnabled && input.liquidAlphaOn && last.honestDividendSharePct >= 62) {
    defenseRating = 'Hardened';
  } else if (input.commitRevealEnabled || (input.liquidAlphaOn && last.honestDividendSharePct >= 55)) {
    defenseRating = 'Moderate';
  }

  const summary =
    defenseRating === 'Hardened'
      ? `Commit-Reveal (${input.commitRevealPeriod} tempo delay) + Liquid Alpha [${alphaLow.toFixed(2)}, ${alphaHigh.toFixed(2)}] suppresses copycat bond accumulation by ${copycatSuppressionPct}%, routing ${last.honestDividendSharePct}% of validator dividends to honest evaluators.`
      : defenseRating === 'Moderate'
        ? `Partial anti-copying protection active. Enabling both Commit-Reveal and calibrated Liquid Alpha bounds will further widen honest validator dividend advantage beyond ${last.honestDividendSharePct}%.`
        : `High weight-copying exposure: without Commit-Reveal and Liquid Alpha separation, a lagging copycat captures ${last.copycatDividendSharePct}% of validator dividends with near-zero evaluation compute.`;

  return {
    points,
    finalHonestSharePct: last.honestDividendSharePct,
    finalCopycatSharePct: last.copycatDividendSharePct,
    copycatSuppressionPct,
    defenseRating,
    summary,
  };
}
