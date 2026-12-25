'use client';

import { useMemo, useState } from 'react';
import { Search, ArrowUpDown } from 'lucide-react';
import type { SubnetSnapshot } from '@/lib/types';

type SortKey = 'taoIn' | 'netuid' | 'spotPriceTao' | 'auditScore' | 'slippage100TaoPct';

interface SubnetRailProps {
  subnets: SubnetSnapshot[];
  selectedNetuid: number;
  onSelect: (netuid: number) => void;
  loading: boolean;
}

const PINNED_NETUIDS = [1, 44, 64, 80, 114];

function gradeClasses(grade: SubnetSnapshot['auditGrade']): string {
  switch (grade) {
    case 'A':
      return 'bg-[#E6F5F0] text-[#0B7A5C] border-[#B6E2D4]';
    case 'B':
      return 'bg-[#EAF1FF] text-[#0052FF] border-[#C2D6FF]';
    case 'C':
      return 'bg-[#FDF4E3] text-[#9A5800] border-[#F0D5A0]';
    default:
      return 'bg-[#FDECEC] text-[#C9352A] border-[#F2C2BE]';
  }
}

export function SubnetRail({
  subnets,
  selectedNetuid,
  onSelect,
  loading,
}: SubnetRailProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('taoIn');

  const pinned = useMemo(
    () =>
      PINNED_NETUIDS.map((id) => subnets.find((s) => s.netuid === id)).filter(
        (s): s is SubnetSnapshot => Boolean(s)
      ),
    [subnets]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? subnets.filter(
          (s) =>
            String(s.netuid) === q ||
            `sn${s.netuid}`.includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.ownerSs58.toLowerCase().includes(q)
        )
      : subnets;

    return [...list].sort((a, b) => {
      if (sortBy === 'netuid') return a.netuid - b.netuid;
      if (sortBy === 'slippage100TaoPct') return b.slippage100TaoPct - a.slippage100TaoPct;
      return b[sortBy] - a[sortBy];
    });
  }, [subnets, query, sortBy]);

  return (
    <aside
      aria-label="Live Bittensor subnets directory"
      className="flex flex-col border border-[#D5DDE6] bg-white lg:h-[calc(100vh-148px)] lg:sticky lg:top-[64px]"
    >
      <div className="border-b border-[#D5DDE6] p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0D1B2A]">
            Live Subnet Index
          </h2>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            {filtered.length} / {subnets.length}
          </span>
        </div>

        {/* Search input */}
        <div className="relative mt-2.5">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SN#, name, or owner..."
            aria-label="Filter subnets by number, name, or owner"
            className="w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#0D1B2A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Sort selector */}
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          <label
            htmlFor="subnet-sort"
            className="inline-flex items-center gap-1 text-[#415266]"
          >
            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
            Sort by
          </label>
          <select
            id="subnet-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-medium text-[#0D1B2A] focus:border-[#0052FF] focus:outline-none"
          >
            <option value="taoIn">TAO Pool Depth</option>
            <option value="spotPriceTao">Spot Alpha Price</option>
            <option value="auditScore">Audit Score</option>
            <option value="slippage100TaoPct">100-τ Slippage (Risk)</option>
            <option value="netuid">NetUID (Ascending)</option>
          </select>
        </div>

        {/* Quick-jump ecosystem pins */}
        {pinned.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {pinned.map((s) => (
              <button
                key={s.netuid}
                type="button"
                onClick={() => onSelect(s.netuid)}
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                  selectedNetuid === s.netuid
                    ? 'border-[#0052FF] bg-[#0052FF] text-white'
                    : 'border-[#D5DDE6] bg-[#F8FAFC] text-[#334155] hover:border-[#0052FF] hover:text-[#0052FF]'
                }`}
              >
                SN{s.netuid} {s.name.slice(0, 9)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Subnet List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#E9EEF4]">
        {loading && subnets.length === 0 ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded bg-[#EEF2F6]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            No active subnets match &ldquo;{query}&rdquo;. Clear the search filter to browse all on-chain pools.
          </div>
        ) : (
          filtered.map((s) => {
            const isSelected = s.netuid === selectedNetuid;
            return (
              <button
                key={s.netuid}
                type="button"
                onClick={() => onSelect(s.netuid)}
                className={`group flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'border-l-[3px] border-l-[#0052FF] bg-[#EFF5FF]'
                    : 'border-l-[3px] border-l-transparent hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-[#0052FF] tabular-nums">
                      SN{s.netuid}
                    </span>
                    <span className="truncate text-xs font-semibold text-[#0D1B2A]">
                      {s.name}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-[#52657A] tabular-nums">
                    <span>{s.taoIn.toLocaleString(undefined, { maximumFractionDigits: 0 })} τ</span>
                    <span className="text-[#CBD5E1]">/</span>
                    <span>{s.spotPriceTao.toFixed(4)} τ/α</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums ${gradeClasses(s.auditGrade)}`}
                  >
                    {s.auditGrade} {s.auditScore}
                  </span>
                  <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                    {s.slippage100TaoPct.toFixed(1)}% slip
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
