'use client';

import { RefreshCw, Radio, Layers, Activity } from 'lucide-react';
import type { NetworkId, NetworkMeta } from '@/lib/types';

interface TopTelemetryBarProps {
  network: NetworkId;
  onNetworkChange: (network: NetworkId) => void;
  meta: NetworkMeta | null;
  loading: boolean;
  onRefresh: () => void;
}

export function TopTelemetryBar({
  network,
  onNetworkChange,
  meta,
  loading,
  onRefresh,
}: TopTelemetryBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1E3147] bg-[#0D1B2A] text-white">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand mark & title */}
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-[#2C4663] bg-[#13263B]">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 7H20M12 7V20M7 12L12 7L17 12"
                stroke="#4DA3FF"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
              <circle cx="12" cy="19" r="2" fill="#22C59B" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-base font-semibold tracking-tight text-white">
              TensorBench
            </span>
            <span className="hidden text-xs text-[#9BB0C9] md:inline">
              Bittensor dTAO Forensics &amp; Subnet Fork Workbench
            </span>
          </div>
        </div>

        {/* Network switcher & live RPC telemetry */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Finney Mainnet / Testnet toggle */}
          <div
            className="inline-flex rounded border border-[#2A4059] bg-[#132336] p-0.5 text-xs"
            role="group"
            aria-label="Select Bittensor Subtensor network"
          >
            <button
              type="button"
              onClick={() => onNetworkChange('finney')}
              disabled={loading && network === 'finney'}
              className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
                network === 'finney'
                  ? 'bg-[#0052FF] text-white'
                  : 'text-[#A6B8CE] hover:text-white'
              }`}
            >
              Finney Mainnet
            </button>
            <button
              type="button"
              onClick={() => onNetworkChange('test')}
              disabled={loading && network === 'test'}
              className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
                network === 'test'
                  ? 'bg-[#0052FF] text-white'
                  : 'text-[#A6B8CE] hover:text-white'
              }`}
            >
              Finney Testnet
            </button>
          </div>

          {/* Live RPC status readout */}
          <div className="hidden items-center gap-3 rounded border border-[#243952] bg-[#102033] px-3 py-1 font-mono text-xs tabular-nums lg:flex">
            <span className="inline-flex items-center gap-1.5 text-[#34D399]">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? 'Syncing RPC...' : 'Live RPC'}
            </span>
            {meta && (
              <>
                <span className="text-[#3C5675]">|</span>
                <span className="inline-flex items-center gap-1 text-[#DCE6F2]">
                  <Layers className="h-3.5 w-3.5 text-[#7AA7D9]" aria-hidden="true" />
                  Block #{meta.blockNumber.toLocaleString()}
                </span>
                <span className="text-[#3C5675]">|</span>
                <span className="inline-flex items-center gap-1 text-[#9BB0C9]">
                  <Activity className="h-3.5 w-3.5 text-[#7AA7D9]" aria-hidden="true" />
                  v{meta.specVersion} ({meta.cached ? 'cached' : `${meta.latencyMs}ms`})
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-[#2D4663] bg-[#15283E] px-2.5 py-1.5 text-xs font-medium text-[#E2EBF5] hover:bg-[#1C3552] disabled:opacity-50"
            title="Fetch fresh live snapshot from Subtensor RPC"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
