'use client';

import { useState } from 'react';
import { Check, Copy, Play, Terminal } from 'lucide-react';
import type { NetworkId } from '@/lib/types';

interface RestApiExplorerProps {
  network: NetworkId;
  selectedNetuid: number;
  ownerSs58: string;
}

interface EndpointSpec {
  id: string;
  method: 'GET';
  label: string;
  description: string;
  buildPath: (network: NetworkId, netuid: number, owner: string) => string;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    id: 'subnet',
    method: 'GET',
    label: 'Single Subnet Telemetry + Audit + Codegen',
    description:
      'Returns live Subtensor dTAO pool reserves, hyperparameters, 12-rule audit report, and generated artifacts for a specific NetUID.',
    buildPath: (network, netuid) => `/api/subtensor/subnet/${netuid}?network=${network}`,
  },
  {
    id: 'audit',
    method: 'GET',
    label: 'CI/CD Security Audit Report',
    description:
      'Lightweight JSON audit payload designed for GitHub Actions and automated hyperparameter governance checks.',
    buildPath: (network, netuid) => `/api/subtensor/audit/${netuid}?network=${network}`,
  },
  {
    id: 'subnets',
    method: 'GET',
    label: 'All Active dTAO Subnets Index',
    description:
      'Batch-hydrated directory of all active subnets on Finney Mainnet or Testnet with spot/moving prices and audit grades.',
    buildPath: (network) => `/api/subtensor/subnets?network=${network}`,
  },
  {
    id: 'convert',
    method: 'GET',
    label: 'SS58 ↔ EVM H160 Address Codec',
    description:
      'Programmatic address conversion between Bittensor SS58, bytes32 public keys, and Subtensor Frontier EVM H160.',
    buildPath: (_network, _netuid, owner) =>
      `/api/subtensor/convert?address=${encodeURIComponent(
        owner || '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      )}`,
  },
];

export function RestApiExplorer({
  network,
  selectedNetuid,
  ownerSs58,
}: RestApiExplorerProps) {
  const [activeId, setActiveId] = useState<string>('audit');
  const [responseText, setResponseText] = useState<string>('');
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const activeEndpoint = ENDPOINTS.find((e) => e.id === activeId)!;
  const path = activeEndpoint.buildPath(network, selectedNetuid, ownerSs58);

  const executeRequest = async () => {
    setRunning(true);
    const t0 = performance.now();
    try {
      const res = await fetch(path);
      setStatusCode(res.status);
      const data = await res.json();
      setLatencyMs(Math.round(performance.now() - t0));
      const pretty = JSON.stringify(data, null, 2);
      setResponseText(
        pretty.length > 18000
          ? `${pretty.slice(0, 18000)}\n\n... [truncated ${pretty.length.toLocaleString()} bytes for display]`
          : pretty
      );
    } catch (err) {
      setStatusCode(0);
      setLatencyMs(Math.round(performance.now() - t0));
      setResponseText(
        JSON.stringify(
          { error: err instanceof Error ? err.message : 'Request failed' },
          null,
          2
        )
      );
    } finally {
      setRunning(false);
    }
  };

  const copyCurl = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    await navigator.clipboard.writeText(`curl -s "${origin}${path}" | jq .`);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 1800);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      {/* Endpoint selector */}
      <div className="border border-[#D5DDE6] bg-white p-4 xl:col-span-5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#0052FF]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            Open Subtensor REST Endpoints
          </h3>
        </div>
        <p className="mt-1 text-xs text-[#52657A]">
          Zero-auth JSON endpoints built directly over live Subtensor RPC for bots, dashboards, and CI/CD subnet guardrails.
        </p>

        <div className="mt-3 space-y-2">
          {ENDPOINTS.map((ep) => {
            const epPath = ep.buildPath(network, selectedNetuid, ownerSs58);
            const selected = ep.id === activeId;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  setActiveId(ep.id);
                  setResponseText('');
                  setStatusCode(null);
                }}
                className={`w-full rounded border p-3 text-left transition-colors ${
                  selected
                    ? 'border-[#0052FF] bg-[#EFF5FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0B7A5C] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    {ep.method}
                  </span>
                  <span className="text-xs font-semibold text-[#0D1B2A]">
                    {ep.label}
                  </span>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-[#0052FF]">
                  {epPath}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#52657A]">
                  {ep.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Response Inspector */}
      <div className="flex flex-col border border-[#D5DDE6] bg-white xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D5DDE6] p-3.5">
          <code className="truncate font-mono text-xs font-medium text-[#0D1B2A]">
            GET {path}
          </code>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyCurl}
              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              {copiedCurl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0B7A5C]" aria-hidden="true" />
                  Copied curl
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy curl
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void executeRequest()}
              disabled={running}
              className="inline-flex items-center gap-1.5 rounded bg-[#0052FF] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0041CC] disabled:opacity-50"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              {running ? 'Running...' : 'Send Live Request'}
            </button>
          </div>
        </div>

        {statusCode !== null && (
          <div className="flex items-center gap-3 border-b border-[#1E3147] bg-[#132336] px-4 py-1.5 font-mono text-[11px] text-[#DCE6F2] tabular-nums">
            <span
              className={
                statusCode >= 200 && statusCode < 300
                  ? 'font-semibold text-[#34D399]'
                  : 'font-semibold text-[#F87171]'
              }
            >
              HTTP {statusCode}
            </span>
            <span>|</span>
            <span>{latencyMs} ms</span>
            <span>|</span>
            <span>application/json</span>
          </div>
        )}

        <pre className="min-h-[340px] max-h-[460px] flex-1 overflow-auto bg-[#0D1B2A] p-4 font-mono text-xs leading-relaxed text-[#DCE6F2]">
          <code>
            {responseText ||
              `// Click "Send Live Request" to query ${path} directly from this server's live Subtensor RPC connection.`}
          </code>
        </pre>
      </div>
    </div>
  );
}
