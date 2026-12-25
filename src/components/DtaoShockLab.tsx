'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRightLeft, FlaskConical, TrendingDown, TrendingUp } from 'lucide-react';
import { simulateCrossSubnetMigration, simulateDtaoShock } from '@/lib/dtao-engine';
import type { SubnetSnapshot } from '@/lib/types';

interface DtaoShockLabProps {
  subnet: SubnetSnapshot;
  allSubnets: SubnetSnapshot[];
  totalMovingPriceSum: number;
  blockNumber: number;
}

const SHOCK_PRESETS = [50, 250, 500, 1500, 5000];

export function DtaoShockLab({
  subnet,
  allSubnets,
  totalMovingPriceSum,
  blockNumber,
}: DtaoShockLabProps) {
  const [direction, setDirection] = useState<'unstake' | 'stake'>('unstake');
  const [taoNotional, setTaoNotional] = useState<number>(500);
  const [temposToProject, setTemposToProject] = useState<number>(24);
  const [emaAlpha, setEmaAlpha] = useState<number>(0.15);

  const defaultTarget = useMemo(() => {
    const candidate = allSubnets.find(
      (s) => s.netuid !== subnet.netuid && s.taoIn > 500
    );
    return candidate?.netuid ?? (subnet.netuid === 1 ? 44 : 1);
  }, [allSubnets, subnet.netuid]);

  const [targetNetuid, setTargetNetuid] = useState<number>(defaultTarget);
  const [migrationTao, setMigrationTao] = useState<number>(250);

  const targetSubnet = useMemo(
    () =>
      allSubnets.find((s) => s.netuid === targetNetuid && s.netuid !== subnet.netuid) ??
      allSubnets.find((s) => s.netuid !== subnet.netuid) ??
      subnet,
    [allSubnets, targetNetuid, subnet]
  );

  const sim = useMemo(
    () =>
      simulateDtaoShock(subnet, {
        direction,
        taoNotional,
        temposToProject,
        emaSmoothingAlpha: emaAlpha,
        totalNetworkMovingPriceSum: totalMovingPriceSum,
      }),
    [subnet, direction, taoNotional, temposToProject, emaAlpha, totalMovingPriceSum]
  );

  const migration = useMemo(
    () =>
      simulateCrossSubnetMigration({
        source: subnet,
        target: targetSubnet,
        taoNotionalToMove: migrationTao,
        totalNetworkMovingPriceSum: totalMovingPriceSum,
      }),
    [subnet, targetSubnet, migrationTao, totalMovingPriceSum]
  );

  return (
    <div className="space-y-5">
      {/* Explicit provenance banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#F0D5A0] bg-[#FEF9EE] px-4 py-2 text-xs">
        <div className="flex items-center gap-2 text-[#7C4700]">
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Sandbox Fork</strong> — Constant-product AMM simulation forked from live{' '}
            <span className="font-mono font-semibold">SN{subnet.netuid}</span> reserves at block{' '}
            <span className="font-mono font-semibold">#{blockNumber.toLocaleString()}</span> (read-only).
          </span>
        </div>
        <span className="font-mono text-[11px] font-medium text-[#9A5800] tabular-nums">
          k ={' '}
          {subnet.poolConstantK >= 1e9
            ? `${(subnet.poolConstantK / 1e9).toFixed(2)}B`
            : `${(subnet.poolConstantK / 1e6).toFixed(2)}M`}
        </span>
      </div>

      {/* Controls + Primary Impact Ledger */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Interactive Shock Controls */}
        <div className="border border-[#D5DDE6] bg-white p-4 xl:col-span-5">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            Liquidity Shock Parameters
          </h3>
          <p className="mt-1 text-xs text-[#52657A]">
            Model how a whale stake or validator unstake shifts SN{subnet.netuid}&apos;s spot price, arbitrage spread, and equilibrium emission share.
          </p>

          {/* Direction toggle */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('unstake')}
              className={`flex items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs font-semibold transition-colors ${
                direction === 'unstake'
                  ? 'border-[#C9352A] bg-[#FDECEC] text-[#C9352A]'
                  : 'border-[#D5DDE6] bg-[#F8FAFC] text-[#415266] hover:bg-white'
              }`}
            >
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              Unstake Shock (Sell α)
            </button>
            <button
              type="button"
              onClick={() => setDirection('stake')}
              className={`flex items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs font-semibold transition-colors ${
                direction === 'stake'
                  ? 'border-[#0B7A5C] bg-[#E6F5F0] text-[#0B7A5C]'
                  : 'border-[#D5DDE6] bg-[#F8FAFC] text-[#415266] hover:bg-white'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              Stake Injection (Buy α)
            </button>
          </div>

          {/* TAO Notional input & slider */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="shock-tao-input" className="font-medium text-[#334155]">
                Order size (TAO notional)
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="shock-tao-input"
                  type="number"
                  min={1}
                  max={50000}
                  step={10}
                  value={taoNotional}
                  onChange={(e) =>
                    setTaoNotional(Math.max(1, Math.min(50000, Number(e.target.value) || 0)))
                  }
                  className="w-24 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-right font-mono text-xs font-semibold text-[#0D1B2A] tabular-nums focus:border-[#0052FF] focus:bg-white focus:outline-none"
                />
                <span className="font-mono text-xs text-[#64748B]">τ</span>
              </div>
            </div>
            <input
              type="range"
              min={10}
              max={Math.max(5000, Math.round(subnet.taoIn * 0.5))}
              step={10}
              value={taoNotional}
              onChange={(e) => setTaoNotional(Number(e.target.value))}
              aria-label="Order size in TAO"
              className="tb-slider mt-2 w-full"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SHOCK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTaoNotional(preset)}
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                    taoNotional === preset
                      ? 'border-[#0052FF] bg-[#0052FF] text-white'
                      : 'border-[#D5DDE6] bg-[#F8FAFC] text-[#415266] hover:border-[#0052FF]'
                  }`}
                >
                  {preset.toLocaleString()} τ
                </button>
              ))}
            </div>
          </div>

          {/* EMA horizon & smoothing */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E9EEF4] pt-3.5">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="ema-horizon" className="text-[#415266]">
                  Horizon
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {temposToProject} tempos
                </span>
              </div>
              <input
                id="ema-horizon"
                type="range"
                min={8}
                max={48}
                step={2}
                value={temposToProject}
                onChange={(e) => setTemposToProject(Number(e.target.value))}
                className="tb-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="ema-alpha" className="text-[#415266]">
                  EMA rate (α)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {emaAlpha.toFixed(2)}
                </span>
              </div>
              <input
                id="ema-alpha"
                type="range"
                min={0.04}
                max={0.35}
                step={0.01}
                value={emaAlpha}
                onChange={(e) => setEmaAlpha(Number(e.target.value))}
                className="tb-slider mt-1.5 w-full"
              />
            </div>
          </div>
        </div>

        {/* Simulation Outcome Readout */}
        <div className="border border-[#D5DDE6] bg-white p-4 xl:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              Post-Shock Execution Telemetry
            </h3>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                sim.slippagePct > 10
                  ? 'border-[#F2C2BE] bg-[#FDECEC] text-[#C9352A]'
                  : sim.slippagePct > 3
                    ? 'border-[#F0D5A0] bg-[#FDF4E3] text-[#9A5800]'
                    : 'border-[#B6E2D4] bg-[#E6F5F0] text-[#0B7A5C]'
              }`}
            >
              {sim.slippagePct.toFixed(2)}% execution slippage
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 divide-y divide-[#E9EEF4] border border-[#E2E8F0] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-3">
              <div className="text-xs text-[#52657A]">Post-shock spot price</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums">
                {sim.postSpotPrice.toFixed(5)} τ
              </div>
              <div
                className={`mt-0.5 font-mono text-xs font-medium tabular-nums ${
                  sim.priceImpactPct < 0 ? 'text-[#C9352A]' : 'text-[#0B7A5C]'
                }`}
              >
                {sim.priceImpactPct >= 0 ? '+' : ''}
                {sim.priceImpactPct.toFixed(2)}% spot shift
              </div>
            </div>

            <div className="p-3">
              <div className="text-xs text-[#52657A]">
                {direction === 'unstake' ? 'Net TAO received' : 'Net Alpha minted'}
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums">
                {direction === 'unstake'
                  ? `${sim.taoDelta.toLocaleString(undefined, { maximumFractionDigits: 2 })} τ`
                  : `${sim.alphaDelta.toLocaleString(undefined, { maximumFractionDigits: 1 })} α`}
              </div>
              <div className="mt-0.5 font-mono text-xs text-[#64748B] tabular-nums">
                Fill: {sim.effectivePrice.toFixed(5)} τ/α
              </div>
            </div>

            <div className="p-3">
              <div className="text-xs text-[#52657A]">Equilibrium emission share</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums">
                {sim.postEquilibriumEmissionSharePct.toFixed(2)}%
              </div>
              <div className="mt-0.5 font-mono text-xs text-[#64748B] tabular-nums">
                From {sim.preEmissionSharePct.toFixed(2)}% live
              </div>
            </div>
          </div>

          {/* Pool Reserve Delta Strip */}
          <div className="mt-3 grid grid-cols-1 gap-2 rounded bg-[#F8FAFC] p-3 font-mono text-xs tabular-nums sm:grid-cols-2">
            <div>
              <span className="text-[#64748B]">Pool TAO reserve: </span>
              <span className="font-semibold text-[#0D1B2A]">
                {subnet.taoIn.toLocaleString(undefined, { maximumFractionDigits: 1 })} →{' '}
                {sim.postTaoIn.toLocaleString(undefined, { maximumFractionDigits: 1 })} τ
              </span>
            </div>
            <div>
              <span className="text-[#64748B]">Pool Alpha reserve: </span>
              <span className="font-semibold text-[#0D1B2A]">
                {subnet.alphaIn.toLocaleString(undefined, { maximumFractionDigits: 0 })} →{' '}
                {sim.postAlphaIn.toLocaleString(undefined, { maximumFractionDigits: 0 })} α
              </span>
            </div>
            <div>
              <span className="text-[#64748B]">Post-shock spread vs EMA: </span>
              <span
                className={`font-semibold ${
                  Math.abs(sim.postSpreadVsMovingPct) > 15
                    ? 'text-[#C9352A]'
                    : 'text-[#0D1B2A]'
                }`}
              >
                {sim.postSpreadVsMovingPct >= 0 ? '+' : ''}
                {sim.postSpreadVsMovingPct.toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-[#64748B]">Alpha traded: </span>
              <span className="font-semibold text-[#0D1B2A]">
                {sim.alphaDelta.toLocaleString(undefined, { maximumFractionDigits: 1 })} α
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Telemetry Charts */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Moving Price Convergence Chart */}
        <div className="min-w-0 overflow-hidden border border-[#D5DDE6] bg-white p-4">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            SubnetMovingPrice EMA Convergence ({temposToProject} Tempos)
          </h3>
          <p className="mt-0.5 text-xs text-[#52657A]">
            Tracks how on-chain moving price lags behind the new post-shock spot price, governing emission drift.
          </p>
          <div className="mt-3 h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={sim.convergenceCurve}
                margin={{ top: 8, right: 14, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="tempo"
                  tick={{ fontSize: 11, fill: '#52657A' }}
                  tickFormatter={(v) => `T+${v}`}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#52657A' }}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => Number(v).toFixed(4)}
                  width={62}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 4,
                    borderColor: '#CBD5E1',
                  }}
                  formatter={(value) => [`${Number(value).toFixed(6)} τ`, '']}
                  labelFormatter={(label) => `Tempo +${label}`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="spotPrice"
                  name="Post-shock Spot (τ)"
                  stroke="#0052FF"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="#0052FF"
                  fillOpacity={0.06}
                />
                <Area
                  type="monotone"
                  dataKey="movingPrice"
                  name="SubnetMovingPrice EMA (τ)"
                  stroke="#0B7A5C"
                  strokeWidth={2.2}
                  fill="#0B7A5C"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Slippage Depth Cliff Chart */}
        <div className="min-w-0 overflow-hidden border border-[#D5DDE6] bg-white p-4">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            Liquidity Depth &amp; Slippage Curve (10 τ – 5,000 τ)
          </h3>
          <p className="mt-0.5 text-xs text-[#52657A]">
            Exact constant-product execution slippage across order sizes for SN{subnet.netuid}&apos;s live pool.
          </p>
          <div className="mt-3 h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={sim.depthCurve}
                margin={{ top: 8, right: 14, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="taoSize"
                  tick={{ fontSize: 11, fill: '#52657A' }}
                  tickFormatter={(v) => `${v}τ`}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#52657A' }}
                  tickFormatter={(v) => `${v}%`}
                  width={46}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 4,
                    borderColor: '#CBD5E1',
                  }}
                  formatter={(value) => [`${Number(value).toFixed(2)}%`, '']}
                  labelFormatter={(label) => `Order size: ${label} TAO`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="stakeSlippagePct"
                  name="Stake Slippage %"
                  fill="#0052FF"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="unstakeSlippagePct"
                  name="Unstake Slippage %"
                  fill="#C9352A"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Cross-Subnet Two-Hop Migration Calculator */}
      <div className="border border-[#D5DDE6] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-[#0052FF]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              Cross-Subnet Two-Hop Stake Migration (SN{subnet.netuid} α → TAO → Target α)
            </h3>
          </div>
          <span className="font-mono text-xs text-[#52657A]">
            Compound AMM Routing
          </span>
        </div>

        <div className="mt-3 grid gap-4 lg:grid-cols-12">
          <div className="flex flex-wrap items-end gap-3 lg:col-span-5">
            <div className="min-w-[180px] flex-1">
              <label
                htmlFor="migration-target"
                className="block text-xs font-medium text-[#415266]"
              >
                Target destination subnet
              </label>
              <select
                id="migration-target"
                value={targetSubnet.netuid}
                onChange={(e) => setTargetNetuid(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0D1B2A] focus:border-[#0052FF] focus:outline-none"
              >
                {allSubnets
                  .filter((s) => s.netuid !== subnet.netuid)
                  .map((s) => (
                    <option key={s.netuid} value={s.netuid}>
                      SN{s.netuid} — {s.name} ({s.taoIn.toFixed(0)} τ pool)
                    </option>
                  ))}
              </select>
            </div>
            <div className="w-36">
              <label
                htmlFor="migration-amount"
                className="block text-xs font-medium text-[#415266]"
              >
                Notional to migrate (τ)
              </label>
              <input
                id="migration-amount"
                type="number"
                min={10}
                max={20000}
                step={25}
                value={migrationTao}
                onChange={(e) =>
                  setMigrationTao(Math.max(1, Number(e.target.value) || 0))
                }
                className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums focus:border-[#0052FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] text-[#52657A]">Hop 1 exit (SN{subnet.netuid})</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[#C9352A] tabular-nums">
                -{migration.hop1SlippagePct.toFixed(2)}%
              </div>
              <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
                {migration.intermediateTao.toFixed(2)} τ out
              </div>
            </div>
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] text-[#52657A]">
                Hop 2 entry (SN{targetSubnet.netuid})
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[#0052FF] tabular-nums">
                -{migration.hop2SlippagePct.toFixed(2)}%
              </div>
              <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
                {migration.alphaBought.toFixed(1)} α in
              </div>
            </div>
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] text-[#52657A]">Combined friction</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                {migration.combinedSlippagePct.toFixed(2)}%
              </div>
              <div className="font-mono text-[11px] text-[#C9352A] tabular-nums">
                -{migration.effectiveValueLossTao.toFixed(2)} τ lost
              </div>
            </div>
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] text-[#52657A]">Emission share Δ</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  migration.emissionDeltaPct >= 0 ? 'text-[#0B7A5C]' : 'text-[#C9352A]'
                }`}
              >
                {migration.emissionDeltaPct >= 0 ? '+' : ''}
                {migration.emissionDeltaPct.toFixed(2)}%
              </div>
              <div className="font-mono text-[11px] text-[#64748B]">
                vs SN{subnet.netuid} live
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
