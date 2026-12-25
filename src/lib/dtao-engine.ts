import type {
  ConvergencePoint,
  DepthPoint,
  MigrationSimulationInput,
  MigrationSimulationResult,
  ShockSimulationInput,
  ShockSimulationResult,
  SubnetSnapshot,
} from './types';

/**
 * Exact constant-product AMM slippage for a given TAO-notional stake or unstake.
 * Under Bittensor dTAO: k = taoIn * alphaIn.
 */
export function computePoolSwap(
  taoIn: number,
  alphaIn: number,
  direction: 'stake' | 'unstake',
  taoNotional: number
): {
  alphaDelta: number;
  taoDelta: number;
  preSpotPrice: number;
  postSpotPrice: number;
  effectivePrice: number;
  priceImpactPct: number;
  slippagePct: number;
  postTaoIn: number;
  postAlphaIn: number;
} {
  const safeTaoIn = Math.max(taoIn, 1e-6);
  const safeAlphaIn = Math.max(alphaIn, 1e-6);
  const preSpotPrice = safeTaoIn / safeAlphaIn;
  const k = safeTaoIn * safeAlphaIn;

  if (taoNotional <= 0) {
    return {
      alphaDelta: 0,
      taoDelta: 0,
      preSpotPrice,
      postSpotPrice: preSpotPrice,
      effectivePrice: preSpotPrice,
      priceImpactPct: 0,
      slippagePct: 0,
      postTaoIn: safeTaoIn,
      postAlphaIn: safeAlphaIn,
    };
  }

  if (direction === 'stake') {
    // Inject TAO -> receive Alpha
    const postTaoIn = safeTaoIn + taoNotional;
    const postAlphaIn = k / postTaoIn;
    const alphaReceived = safeAlphaIn - postAlphaIn;
    const effectivePrice = alphaReceived > 0 ? taoNotional / alphaReceived : preSpotPrice;
    const postSpotPrice = postTaoIn / postAlphaIn;
    const slippagePct = ((effectivePrice - preSpotPrice) / preSpotPrice) * 100;
    const priceImpactPct = ((postSpotPrice - preSpotPrice) / preSpotPrice) * 100;

    return {
      alphaDelta: alphaReceived,
      taoDelta: taoNotional,
      preSpotPrice,
      postSpotPrice,
      effectivePrice,
      priceImpactPct,
      slippagePct,
      postTaoIn,
      postAlphaIn,
    };
  }

  // Unstake: sell Alpha equivalent to taoNotional at pre-trade spot price -> receive TAO
  const alphaToSell = taoNotional / preSpotPrice;
  const postAlphaIn = safeAlphaIn + alphaToSell;
  const postTaoIn = k / postAlphaIn;
  const taoReceived = safeTaoIn - postTaoIn;
  const effectivePrice = alphaToSell > 0 ? taoReceived / alphaToSell : preSpotPrice;
  const postSpotPrice = postTaoIn / postAlphaIn;
  const slippagePct = ((preSpotPrice - effectivePrice) / preSpotPrice) * 100;
  const priceImpactPct = ((postSpotPrice - preSpotPrice) / preSpotPrice) * 100;

  return {
    alphaDelta: alphaToSell,
    taoDelta: taoReceived,
    preSpotPrice,
    postSpotPrice,
    effectivePrice,
    priceImpactPct,
    slippagePct,
    postTaoIn,
    postAlphaIn,
  };
}

/**
 * Computes unstake slippage % for a standardized 100-TAO notional order.
 */
export function compute100TaoSlippagePct(taoIn: number, alphaIn: number): number {
  if (taoIn <= 0 || alphaIn <= 0) return 100;
  return computePoolSwap(taoIn, alphaIn, 'unstake', 100).slippagePct;
}

/**
 * Full dTAO AMM shock simulation + multi-tempo moving-price EMA convergence + liquidity depth curve.
 */
export function simulateDtaoShock(
  subnet: Pick<SubnetSnapshot, 'taoIn' | 'alphaIn' | 'movingPriceTao' | 'spotPriceTao'>,
  input: ShockSimulationInput
): ShockSimulationResult {
  const swap = computePoolSwap(subnet.taoIn, subnet.alphaIn, input.direction, input.taoNotional);
  const initialMoving = subnet.movingPriceTao > 0 ? subnet.movingPriceTao : swap.preSpotPrice;
  const otherMovingSum = Math.max(input.totalNetworkMovingPriceSum - initialMoving, 1e-6);

  const preEmissionSharePct = (initialMoving / (otherMovingSum + initialMoving)) * 100;
  const postEquilibriumEmissionSharePct =
    (swap.postSpotPrice / (otherMovingSum + swap.postSpotPrice)) * 100;

  const postSpreadVsMovingPct =
    initialMoving > 0 ? ((swap.postSpotPrice - initialMoving) / initialMoving) * 100 : 0;

  // Project moving price EMA converging toward the new post-shock spot price
  const tempos = Math.max(6, Math.min(60, Math.round(input.temposToProject)));
  const emaAlpha = Math.max(0.02, Math.min(0.5, input.emaSmoothingAlpha));
  const convergenceCurve: ConvergencePoint[] = [];

  let currentMoving = initialMoving;
  for (let t = 0; t <= tempos; t++) {
    if (t > 0) {
      currentMoving = currentMoving + emaAlpha * (swap.postSpotPrice - currentMoving);
    }
    const spreadPct =
      currentMoving > 0 ? ((swap.postSpotPrice - currentMoving) / currentMoving) * 100 : 0;
    const emissionSharePct = (currentMoving / (otherMovingSum + currentMoving)) * 100;
    convergenceCurve.push({
      tempo: t,
      spotPrice: Number(swap.postSpotPrice.toFixed(6)),
      movingPrice: Number(currentMoving.toFixed(6)),
      spreadPct: Number(spreadPct.toFixed(2)),
      emissionSharePct: Number(emissionSharePct.toFixed(3)),
    });
  }

  const sizes = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  const depthCurve: DepthPoint[] = sizes.map((taoSize) => {
    const stakeRes = computePoolSwap(subnet.taoIn, subnet.alphaIn, 'stake', taoSize);
    const unstakeRes = computePoolSwap(subnet.taoIn, subnet.alphaIn, 'unstake', taoSize);
    return {
      taoSize,
      stakeSlippagePct: Number(stakeRes.slippagePct.toFixed(2)),
      unstakeSlippagePct: Number(unstakeRes.slippagePct.toFixed(2)),
    };
  });

  return {
    direction: input.direction,
    taoNotional: input.taoNotional,
    alphaDelta: swap.alphaDelta,
    taoDelta: swap.taoDelta,
    preSpotPrice: swap.preSpotPrice,
    postSpotPrice: swap.postSpotPrice,
    effectivePrice: swap.effectivePrice,
    priceImpactPct: swap.priceImpactPct,
    slippagePct: swap.slippagePct,
    postTaoIn: swap.postTaoIn,
    postAlphaIn: swap.postAlphaIn,
    postSpreadVsMovingPct,
    preEmissionSharePct,
    postEquilibriumEmissionSharePct,
    convergenceCurve,
    depthCurve,
  };
}

/**
 * Two-hop Cross-Subnet Migration Simulator:
 * Unstake Alpha from Source Subnet -> Intermediate TAO -> Stake TAO into Target Subnet.
 */
export function simulateCrossSubnetMigration(
  input: MigrationSimulationInput
): MigrationSimulationResult {
  const { source, target, taoNotionalToMove } = input;
  const hop1 = computePoolSwap(source.taoIn, source.alphaIn, 'unstake', taoNotionalToMove);
  const intermediateTao = hop1.taoDelta;
  const hop2 = computePoolSwap(target.taoIn, target.alphaIn, 'stake', intermediateTao);

  // Value received in Target Alpha marked at Target's pre-trade spot price
  const idealTargetAlpha =
    target.spotPriceTao > 0 ? taoNotionalToMove / target.spotPriceTao : 0;
  const combinedSlippagePct =
    idealTargetAlpha > 0
      ? Math.max(0, ((idealTargetAlpha - hop2.alphaDelta) / idealTargetAlpha) * 100)
      : 0;

  const effectiveValueLossTao = taoNotionalToMove * (combinedSlippagePct / 100);
  const emissionDeltaPct = target.emissionSharePct - source.emissionSharePct;

  return {
    sourceNetuid: source.netuid,
    targetNetuid: target.netuid,
    alphaSold: hop1.alphaDelta,
    intermediateTao,
    alphaBought: hop2.alphaDelta,
    hop1SlippagePct: hop1.slippagePct,
    hop2SlippagePct: hop2.slippagePct,
    combinedSlippagePct,
    effectiveValueLossTao,
    sourcePostSpot: hop1.postSpotPrice,
    targetPostSpot: hop2.postSpotPrice,
    emissionDeltaPct,
  };
}
