'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Flame,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Waves,
} from 'lucide-react';
import { runSubnetAudit } from '@/lib/linter-engine';
import type { NetworkId, NetworkMeta, SubnetSnapshot } from '@/lib/types';
import { TopTelemetryBar } from './TopTelemetryBar';
import { SubnetRail } from './SubnetRail';
import { DtaoShockLab } from './DtaoShockLab';
import { YumaLiquidAlphaLab } from './YumaLiquidAlphaLab';
import { HyperparameterAuditDiff } from './HyperparameterAuditDiff';
import { CodegenEvmHub } from './CodegenEvmHub';
import { RestApiExplorer } from './RestApiExplorer';

type TabId = 'shock' | 'yuma3' | 'audit' | 'codegen' | 'api';

const WORKBENCH_TABS: {
  id: TabId;
  label: string;
  icon: typeof Flame;
}[] = [
  { id: 'shock', label: 'dTAO Shock Lab', icon: Flame },
  { id: 'yuma3', label: 'Yuma3 & Liquid Alpha', icon: Waves },
  { id: 'audit', label: 'Hyperparameter Audit & Diff', icon: ShieldCheck },
  { id: 'codegen', label: 'Codegen & EVM Interop', icon: Code2 },
  { id: 'api', label: 'Public REST API', icon: Terminal },
];

interface TensorBenchAppProps {
  initialNetwork?: NetworkId;
  initialNetuid?: number;
  initialTab?: TabId;
}

export function TensorBenchApp({
  initialNetwork = 'finney',
  initialNetuid = 44,
  initialTab = 'shock',
}: TensorBenchAppProps) {
  const [network, setNetwork] = useState<NetworkId>(initialNetwork);
  const [meta, setMeta] = useState<NetworkMeta | null>(null);
  const [subnets, setSubnets] = useState<SubnetSnapshot[]>([]);
  const [selectedNetuid, setSelectedNetuid] = useState<number>(initialNetuid);
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedOwner, setCopiedOwner] = useState<boolean>(false);

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const syncUrl = useCallback(
    (nextNetwork: NetworkId, nextNetuid: number, nextTab: TabId) => {
      if (typeof window === 'undefined') return;
      const url = new URL(window.location.href);
      url.searchParams.set('network', nextNetwork);
      url.searchParams.set('netuid', String(nextNetuid));
      url.searchParams.set('tab', nextTab);
      window.history.replaceState({}, '', url.toString());
    },
    []
  );

  const fetchNetworkSnapshot = useCallback(
    async (targetNet: NetworkId, forceRefresh: boolean, signal?: AbortSignal) => {
      try {
        const res = await fetch(
          `/api/subtensor/subnets?network=${targetNet}${forceRefresh ? '&refresh=1' : ''}`,
          { cache: 'no-store', signal }
        );
        const payload = await res.json();
        if (signal?.aborted) return;
        if (!res.ok || payload.status !== 'live') {
          throw new Error(payload.error || `Subtensor RPC returned HTTP ${res.status}`);
        }
        setMeta(payload.meta as NetworkMeta);
        const list = payload.subnets as SubnetSnapshot[];
        setSubnets(list);
        setError(null);

        setSelectedNetuid((prev) => {
          if (list.some((s) => s.netuid === prev)) return prev;
          if (list.some((s) => s.netuid === 44)) return 44;
          if (list.some((s) => s.netuid === 1)) return 1;
          return list[0]?.netuid ?? 1;
        });
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to Bittensor Subtensor RPC.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/subtensor/subnets?network=${network}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const payload = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok || payload.status !== 'live') {
          throw new Error(payload.error || `Subtensor RPC returned HTTP ${res.status}`);
        }
        setMeta(payload.meta as NetworkMeta);
        const list = payload.subnets as SubnetSnapshot[];
        setSubnets(list);
        setError(null);
        setSelectedNetuid((prev) => {
          if (list.some((s) => s.netuid === prev)) return prev;
          if (list.some((s) => s.netuid === 44)) return 44;
          if (list.some((s) => s.netuid === 1)) return 1;
          return list[0]?.netuid ?? 1;
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to Bittensor Subtensor RPC.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [network]);

  const handleManualRefresh = () => {
    setLoading(true);
    setError(null);
    void fetchNetworkSnapshot(network, true);
  };

  const selectedSubnet = useMemo(
    () =>
      subnets.find((s) => s.netuid === selectedNetuid) ??
      subnets[0] ??
      null,
    [subnets, selectedNetuid]
  );

  const ecosystemStats = useMemo(() => {
    if (subnets.length === 0) {
      return {
        totalPooledTao: 0,
        commitRevealPct: 0,
        median100TaoSlip: 0,
        totalMovingPriceSum: 1,
      };
    }
    const totalPooledTao = subnets.reduce((acc, s) => acc + s.taoIn, 0);
    const crCount = subnets.filter((s) => s.hyperparams.commitRevealWeightsEnabled).length;
    const slips = [...subnets].map((s) => s.slippage100TaoPct).sort((a, b) => a - b);
    const median100TaoSlip = slips[Math.floor(slips.length / 2)] ?? 0;
    const totalMovingPriceSum = Math.max(
      subnets.reduce((acc, s) => acc + s.movingPriceTao, 0),
      1e-6
    );
    return {
      totalPooledTao,
      commitRevealPct: (crCount / subnets.length) * 100,
      median100TaoSlip,
      totalMovingPriceSum,
    };
  }, [subnets]);

  const selectedAudit = useMemo(() => {
    if (!selectedSubnet || !meta) return null;
    return runSubnetAudit(selectedSubnet, meta.network, meta.blockNumber);
  }, [selectedSubnet, meta]);

  const handleSelectSubnet = (netuid: number) => {
    setSelectedNetuid(netuid);
    syncUrl(network, netuid, activeTab);
  };

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    syncUrl(network, selectedNetuid, tab);
  };

  const handleNetworkChange = (nextNet: NetworkId) => {
    if (nextNet === network) return;
    setLoading(true);
    setError(null);
    setNetwork(nextNet);
    syncUrl(nextNet, selectedNetuid, activeTab);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % WORKBENCH_TABS.length;
      handleSelectTab(WORKBENCH_TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + WORKBENCH_TABS.length) % WORKBENCH_TABS.length;
      handleSelectTab(WORKBENCH_TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      handleSelectTab(WORKBENCH_TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = WORKBENCH_TABS.length - 1;
      handleSelectTab(WORKBENCH_TABS[last].id);
      tabRefs.current[last]?.focus();
    }
  };

  const copyOwner = async () => {
    if (!selectedSubnet?.ownerSs58) return;
    await navigator.clipboard.writeText(selectedSubnet.ownerSs58);
    setCopiedOwner(true);
    setTimeout(() => setCopiedOwner(false), 1600);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      <TopTelemetryBar
        network={network}
        onNetworkChange={handleNetworkChange}
        meta={meta}
        loading={loading}
        onRefresh={handleManualRefresh}
      />

      {/* Compact Value Strip & Live Ecosystem Pulse */}
      <section className="border-b border-[#D5DDE6] bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="max-w-2xl">
            <h1 className="text-lg font-semibold tracking-tight text-[#0D1B2A] sm:text-xl">
              Fork any live Bittensor subnet to stress-test dTAO liquidity, audit hyperparameters, and ship verified configs.
            </h1>
            <p className="mt-0.5 text-xs text-[#52657A]">
              Connected directly to public OpenTensor Subtensor Substrate RPCs with zero mock chain data. Every what-if test is explicitly isolated in Sandbox Fork mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center divide-x divide-[#D5DDE6] border border-[#D5DDE6] bg-[#F8FAFC] text-xs">
            <div className="px-3.5 py-2">
              <div className="text-[11px] text-[#64748B]">Active dTAO pools</div>
              <div className="font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                {subnets.length > 0 ? subnets.length : '—'}
              </div>
            </div>
            <div className="px-3.5 py-2">
              <div className="text-[11px] text-[#64748B]">Total pooled TAO</div>
              <div className="font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                {subnets.length > 0
                  ? `${ecosystemStats.totalPooledTao.toLocaleString(undefined, { maximumFractionDigits: 0 })} τ`
                  : '—'}
              </div>
            </div>
            <div className="px-3.5 py-2">
              <div className="text-[11px] text-[#64748B]">Commit-Reveal adoption</div>
              <div className="font-mono text-sm font-semibold text-[#0B7A5C] tabular-nums">
                {subnets.length > 0 ? `${ecosystemStats.commitRevealPct.toFixed(0)}%` : '—'}
              </div>
            </div>
            <div className="px-3.5 py-2">
              <div className="text-[11px] text-[#64748B]">Median 100-τ slip</div>
              <div className="font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                {subnets.length > 0 ? `${ecosystemStats.median100TaoSlip.toFixed(2)}%` : '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split-Bench Content */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4 sm:px-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-[#F2C2BE] bg-[#FDECEC] px-4 py-3 text-xs text-[#9E221A]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Live Subtensor RPC error:</strong> {error}
              </span>
            </div>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1 rounded border border-[#C9352A] bg-white px-2.5 py-1 font-semibold text-[#C9352A] hover:bg-[#C9352A] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry live RPC
            </button>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
          {/* Left Live Subnet Directory */}
          <SubnetRail
            subnets={subnets}
            selectedNetuid={selectedNetuid}
            onSelect={handleSelectSubnet}
            loading={loading}
          />

          {/* Right Engineering Workbench */}
          <div className="min-w-0 space-y-4">
            {!selectedSubnet || !meta || !selectedAudit ? (
              <div className="border border-[#D5DDE6] bg-white p-8">
                {loading ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-[#0D1B2A]">
                      <RefreshCw className="h-4 w-4 animate-spin text-[#0052FF]" />
                      Hydrating live dTAO reserves and hyperparameters from Bittensor{' '}
                      {network === 'finney' ? 'Finney Mainnet' : 'Finney Testnet'}...
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-16 animate-pulse rounded bg-[#EEF2F6]" />
                      ))}
                    </div>
                    <div className="h-72 animate-pulse rounded bg-[#EEF2F6]" />
                  </div>
                ) : (
                  <div className="text-center text-sm text-[#52657A]">
                    No live subnet snapshot loaded. Switch networks or retry the Subtensor RPC connection above.
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Selected Subnet Architectural Telemetry Ledger */}
                <section
                  aria-label="Selected subnet live telemetry"
                  className="border border-[#D5DDE6] bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#0D1B2A] px-2 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                          SN{selectedSubnet.netuid}
                        </span>
                        <h2 className="text-base font-semibold text-[#0D1B2A]">
                          {selectedSubnet.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded border border-[#B6E2D4] bg-[#E6F5F0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0B7A5C]">
                          Live {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 max-w-3xl text-xs text-[#52657A] line-clamp-2">
                        {selectedSubnet.description}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 text-xs">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#52657A]">
                        <span>Owner:</span>
                        <span className="text-[#0D1B2A]">
                          {selectedSubnet.ownerSs58
                            ? `${selectedSubnet.ownerSs58.slice(0, 8)}...${selectedSubnet.ownerSs58.slice(-6)}`
                            : 'N/A'}
                        </span>
                        {selectedSubnet.ownerSs58 && (
                          <button
                            type="button"
                            onClick={() => void copyOwner()}
                            className="rounded border border-[#D5DDE6] bg-[#F8FAFC] p-1 text-[#415266] hover:border-[#0052FF] hover:text-[#0052FF]"
                            title="Copy owner SS58 address"
                          >
                            {copiedOwner ? (
                              <Check className="h-3 w-3 text-[#0B7A5C]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        {selectedSubnet.activeNeurons} / {selectedSubnet.hyperparams.maxAllowedUids} UIDs · Tempo {selectedSubnet.hyperparams.tempo} blocks
                      </div>
                    </div>
                  </div>

                  {/* 5-Column Hairline Telemetry Strip */}
                  <div className="grid grid-cols-2 divide-y divide-[#E2E8F0] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
                    <div className="p-3.5">
                      <div className="text-[11px] text-[#64748B]">Spot Alpha price</div>
                      <div className="mt-1 font-mono text-base font-semibold text-[#0D1B2A] tabular-nums">
                        {selectedSubnet.spotPriceTao.toFixed(5)} τ
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#52657A] tabular-nums">
                        MCap {selectedSubnet.marketCapTao.toLocaleString(undefined, { maximumFractionDigits: 0 })} τ
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="text-[11px] text-[#64748B]">Moving price &amp; spread</div>
                      <div className="mt-1 font-mono text-base font-semibold text-[#0D1B2A] tabular-nums">
                        {selectedSubnet.movingPriceTao.toFixed(5)} τ
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-[11px] font-medium tabular-nums ${
                          Math.abs(selectedSubnet.priceSpreadPct) > 10
                            ? 'text-[#B56700]'
                            : 'text-[#0B7A5C]'
                        }`}
                      >
                        {selectedSubnet.priceSpreadPct >= 0 ? '+' : ''}
                        {selectedSubnet.priceSpreadPct.toFixed(2)}% vs spot
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="text-[11px] text-[#64748B]">dTAO pool reserves</div>
                      <div className="mt-1 font-mono text-base font-semibold text-[#0D1B2A] tabular-nums">
                        {selectedSubnet.taoIn.toLocaleString(undefined, { maximumFractionDigits: 1 })} τ
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#52657A] tabular-nums">
                        {selectedSubnet.alphaIn.toLocaleString(undefined, { maximumFractionDigits: 0 })} α in pool
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="text-[11px] text-[#64748B]">100-τ unstake slip</div>
                      <div
                        className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                          selectedSubnet.slippage100TaoPct > 15
                            ? 'text-[#C9352A]'
                            : selectedSubnet.slippage100TaoPct > 5
                              ? 'text-[#B56700]'
                              : 'text-[#0B7A5C]'
                        }`}
                      >
                        {selectedSubnet.slippage100TaoPct.toFixed(2)}%
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#52657A] tabular-nums">
                        Est. emission {selectedSubnet.emissionSharePct.toFixed(2)}%
                      </div>
                    </div>

                    <div className="col-span-2 p-3.5 sm:col-span-1">
                      <div className="text-[11px] text-[#64748B]">12-rule audit grade</div>
                      <div className="mt-1 flex items-baseline gap-2 font-mono text-base font-semibold text-[#0D1B2A] tabular-nums">
                        <span>
                          {selectedAudit.grade} ({selectedAudit.score}/100)
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#52657A] tabular-nums">
                        {selectedAudit.criticalCount} crit · {selectedAudit.warningCount} warn
                      </div>
                    </div>
                  </div>
                </section>

                {/* Accessible Single-Row Workbench Tablist */}
                <div className="border-b border-[#D5DDE6] bg-white px-2">
                  <div
                    role="tablist"
                    aria-label="TensorBench analysis tools"
                    className="flex overflow-x-auto"
                  >
                    {WORKBENCH_TABS.map((tab, idx) => {
                      const Icon = tab.icon;
                      const isSelected = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          ref={(el) => {
                            tabRefs.current[idx] = el;
                          }}
                          id={`tab-${tab.id}`}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          tabIndex={isSelected ? 0 : -1}
                          onClick={() => handleSelectTab(tab.id)}
                          onKeyDown={(e) => handleTabKeyDown(e, idx)}
                          className={`tb-tab inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0052FF] ${
                            isSelected
                              ? 'text-[#0052FF]'
                              : 'text-[#415266] hover:text-[#0D1B2A]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Tab Panel */}
                <div
                  role="tabpanel"
                  aria-labelledby={`tab-${activeTab}`}
                  className="min-h-[420px]"
                >
                  {activeTab === 'shock' && (
                    <DtaoShockLab
                      subnet={selectedSubnet}
                      allSubnets={subnets}
                      totalMovingPriceSum={ecosystemStats.totalMovingPriceSum}
                      blockNumber={meta.blockNumber}
                    />
                  )}
                  {activeTab === 'yuma3' && (
                    <YumaLiquidAlphaLab
                      key={`${network}-${selectedSubnet.netuid}`}
                      subnet={selectedSubnet}
                    />
                  )}
                  {activeTab === 'audit' && (
                    <HyperparameterAuditDiff
                      key={`${network}-${selectedSubnet.netuid}`}
                      subnet={selectedSubnet}
                      audit={selectedAudit}
                      allSubnets={subnets}
                    />
                  )}
                  {activeTab === 'codegen' && (
                    <CodegenEvmHub
                      key={`${network}-${selectedSubnet.netuid}`}
                      subnet={selectedSubnet}
                      meta={meta}
                      audit={selectedAudit}
                    />
                  )}
                  {activeTab === 'api' && (
                    <RestApiExplorer
                      network={network}
                      selectedNetuid={selectedSubnet.netuid}
                      ownerSs58={selectedSubnet.ownerSs58}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Minimal Architectural Footer */}
      <footer className="mt-8 border-t border-[#D5DDE6] bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#52657A] sm:px-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#0052FF]" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-[#0D1B2A]">TensorBench</strong> — Open-source Bittensor dTAO Developer Infrastructure (2026 Bittensor Global Hackathon · Track 2)
            </span>
          </div>
          <div className="font-mono text-[11px] text-[#64748B]">
            RPC: {meta?.rpcEndpoint ?? 'wss://entrypoint-finney.opentensor.ai:443'}
          </div>
        </div>
      </footer>
    </div>
  );
}
