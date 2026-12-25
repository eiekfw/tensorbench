'use client';

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, ShieldAlert, ShieldCheck, Shield } from 'lucide-react';
import { simulateLiquidAlpha } from '@/lib/yuma3-engine';
import type { SubnetSnapshot } from '@/lib/types';

interface YumaLiquidAlphaLabProps {
  subnet: SubnetSnapshot;
}

export function YumaLiquidAlphaLab({ subnet }: YumaLiquidAlphaLabProps) {
  const h = subnet.hyperparams;

  const [liquidAlphaOn, setLiquidAlphaOn] = useState(h.liquidAlphaOn);
  const [alphaLow, setAlphaLow] = useState(Number(h.alphaLow.toFixed(2)));
  const [alphaHigh, setAlphaHigh] = useState(Number(h.alphaHigh.toFixed(2)));
  const [commitRevealEnabled, setCommitRevealEnabled] = useState(
    h.commitRevealWeightsEnabled
  );
  const [commitRevealPeriod, setCommitRevealPeriod] = useState(
    Math.max(1, h.commitRevealPeriod)
  );
  const [copycatLagTempos, setCopycatLagTempos] = useState(2);

  const result = useMemo(
    () =>
      simulateLiquidAlpha({
        liquidAlphaOn,
        alphaLow,
        alphaHigh: Math.max(alphaLow, alphaHigh),
        commitRevealEnabled,
        commitRevealPeriod,
        copycatLagTempos,
        epochs: 24,
      }),
    [
      liquidAlphaOn,
      alphaLow,
      alphaHigh,
      commitRevealEnabled,
      commitRevealPeriod,
      copycatLagTempos,
    ]
  );

  const isModified =
    liquidAlphaOn !== h.liquidAlphaOn ||
    commitRevealEnabled !== h.commitRevealWeightsEnabled ||
    Math.abs(alphaLow - h.alphaLow) > 0.015 ||
    Math.abs(alphaHigh - h.alphaHigh) > 0.015;

  const resetToLive = () => {
    setLiquidAlphaOn(h.liquidAlphaOn);
    setAlphaLow(Number(h.alphaLow.toFixed(2)));
    setAlphaHigh(Number(h.alphaHigh.toFixed(2)));
    setCommitRevealEnabled(h.commitRevealWeightsEnabled);
    setCommitRevealPeriod(Math.max(1, h.commitRevealPeriod));
  };

  const applyHardenedPreset = () => {
    setCommitRevealEnabled(true);
    setCommitRevealPeriod(2);
    setLiquidAlphaOn(true);
    setAlphaLow(0.3);
    setAlphaHigh(0.9);
  };

  return (
    <div className="space-y-5">
      {/* Banner showing live vs simulated status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#D5DDE6] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs">
          {result.defenseRating === 'Hardened' ? (
            <ShieldCheck className="h-4 w-4 text-[#0B7A5C]" aria-hidden="true" />
          ) : result.defenseRating === 'Moderate' ? (
            <Shield className="h-4 w-4 text-[#B56700]" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-[#C9352A]" aria-hidden="true" />
          )}
          <span className="font-semibold text-[#0D1B2A]">
            Anti-Copying Defense Rating: {result.defenseRating}
          </span>
          <span className="rounded border border-[#D5DDE6] bg-[#F4F6F9] px-2 py-0.5 font-mono text-[11px] text-[#415266]">
            {isModified
              ? `Sandbox Override (forked from SN${subnet.netuid})`
              : `Live SN${subnet.netuid} On-Chain Parameters`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={applyHardenedPreset}
            className="rounded border border-[#0052FF] bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#0052FF] hover:bg-[#0052FF] hover:text-white transition-colors"
          >
            Simulate Hardened Preset
          </button>
          <button
            type="button"
            onClick={resetToLive}
            disabled={!isModified}
            className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to On-Chain
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-4 border border-[#D5DDE6] bg-white p-4 xl:col-span-4">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            Yuma3 Consensus Parameters
          </h3>

          {/* Toggle switches */}
          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
              <div>
                <div className="font-semibold text-[#0D1B2A]">Commit-Reveal Weights</div>
                <div className="text-[11px] text-[#64748B]">
                  Live SN{subnet.netuid}: {h.commitRevealWeightsEnabled ? 'Enabled' : 'Disabled'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={commitRevealEnabled}
                onChange={(e) => setCommitRevealEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#0052FF]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
              <div>
                <div className="font-semibold text-[#0D1B2A]">Liquid Alpha EMA</div>
                <div className="text-[11px] text-[#64748B]">
                  Live SN{subnet.netuid}: {h.liquidAlphaOn ? 'Enabled' : 'Disabled'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={liquidAlphaOn}
                onChange={(e) => setLiquidAlphaOn(e.target.checked)}
                className="h-4 w-4 accent-[#0052FF]"
              />
            </label>
          </div>

          {/* Sliders */}
          <div className="space-y-3 border-t border-[#E9EEF4] pt-3 text-xs">
            <div>
              <div className="flex justify-between">
                <label htmlFor="la-low" className="text-[#415266]">
                  Liquid α_low (deviating bond rate)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {alphaLow.toFixed(2)}
                </span>
              </div>
              <input
                id="la-low"
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={alphaLow}
                disabled={!liquidAlphaOn}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setAlphaLow(v);
                  if (v > alphaHigh) setAlphaHigh(v);
                }}
                className="tb-slider mt-1 w-full disabled:opacity-40"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="la-high" className="text-[#415266]">
                  Liquid α_high (consensus bond rate)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {alphaHigh.toFixed(2)}
                </span>
              </div>
              <input
                id="la-high"
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={alphaHigh}
                disabled={!liquidAlphaOn}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setAlphaHigh(v);
                  if (v < alphaLow) setAlphaLow(v);
                }}
                className="tb-slider mt-1 w-full disabled:opacity-40"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="cr-period" className="text-[#415266]">
                  Commit-Reveal period (tempos)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {commitRevealPeriod}
                </span>
              </div>
              <input
                id="cr-period"
                type="range"
                min={1}
                max={5}
                step={1}
                value={commitRevealPeriod}
                disabled={!commitRevealEnabled}
                onChange={(e) => setCommitRevealPeriod(Number(e.target.value))}
                className="tb-slider mt-1 w-full disabled:opacity-40"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="copycat-lag" className="text-[#415266]">
                  Copycat observation lag (tempos)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {copycatLagTempos}
                </span>
              </div>
              <input
                id="copycat-lag"
                type="range"
                min={1}
                max={5}
                step={1}
                value={copycatLagTempos}
                onChange={(e) => setCopycatLagTempos(Number(e.target.value))}
                className="tb-slider mt-1 w-full"
              />
            </div>
          </div>

          <p className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs leading-relaxed text-[#415266]">
            {result.summary}
          </p>
        </div>

        {/* Chart & Dividend Split */}
        <div className="min-w-0 space-y-4 overflow-hidden border border-[#D5DDE6] bg-white p-4 xl:col-span-8">
          <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] border border-[#E2E8F0]">
            <div className="p-3">
              <div className="text-xs text-[#52657A]">Honest evaluator share</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0B7A5C] tabular-nums">
                {result.finalHonestSharePct.toFixed(1)}%
              </div>
            </div>
            <div className="p-3">
              <div className="text-xs text-[#52657A]">Copycat validator share</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#C9352A] tabular-nums">
                {result.finalCopycatSharePct.toFixed(1)}%
              </div>
            </div>
            <div className="p-3">
              <div className="text-xs text-[#52657A]">Copycat yield suppressed</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0052FF] tabular-nums">
                {result.copycatSuppressionPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              Validator Bond Accumulation B_ij(t) — Honest Evaluator vs Lagging Copycat
            </h3>
            <p className="mt-0.5 text-xs text-[#52657A]">
              Bond EMA formula: B(t) = α_liquid · ΔB(t) + (1 − α_liquid) · B(t−1) across 24 active miner-turnover epochs.
            </p>
            <div className="mt-3 h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={result.points}
                  margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="epoch"
                    tick={{ fontSize: 11, fill: '#52657A' }}
                    tickFormatter={(v) => `E${v}`}
                  />
                  <YAxis
                    domain={[0, 1]}
                    tick={{ fontSize: 11, fill: '#52657A' }}
                    width={42}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 4,
                      borderColor: '#CBD5E1',
                    }}
                    labelFormatter={(v) => `Epoch ${v}`}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="honestBond"
                    name="Honest Early Validator Bond"
                    stroke="#0B7A5C"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="copycatBond"
                    name="Lagging Copycat Validator Bond"
                    stroke="#C9352A"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
