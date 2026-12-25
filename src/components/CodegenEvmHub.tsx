'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, ArrowRight } from 'lucide-react';
import { generateDeveloperArtifacts } from '@/lib/codegen-engine';
import type { AddressConversionResult } from '@/lib/address-codec';
import type { AuditReport, NetworkMeta, SubnetSnapshot } from '@/lib/types';

interface CodegenEvmHubProps {
  subnet: SubnetSnapshot;
  meta: NetworkMeta;
  audit: AuditReport;
}

type ArtifactKey =
  | 'subnetSpecYaml'
  | 'btcliCommands'
  | 'pythonSdk'
  | 'typescriptPolkadot'
  | 'solidityPrecompile';

const ARTIFACT_TABS: { key: ArtifactKey; label: string; filename: (id: number) => string }[] = [
  { key: 'subnetSpecYaml', label: 'subnet-spec.yaml', filename: (id) => `sn${id}-spec.yaml` },
  { key: 'btcliCommands', label: 'btcli Remediation', filename: (id) => `sn${id}-btcli.sh` },
  { key: 'pythonSdk', label: 'Python SDK', filename: (id) => `monitor_sn${id}.py` },
  { key: 'typescriptPolkadot', label: 'TypeScript Polkadot', filename: (id) => `query_sn${id}.ts` },
  { key: 'solidityPrecompile', label: 'Solidity Precompile', filename: (id) => `SN${id}Guard.sol` },
];

const OFFICIAL_PRECOMPILES = [
  { name: 'Ed25519 Verify', addr: '0x0000000000000000000000000000000000000402' },
  { name: 'Metagraph Precompile', addr: '0x0000000000000000000000000000000000000802' },
  { name: 'Subnet Precompile', addr: '0x0000000000000000000000000000000000000803' },
  { name: 'Staking Precompile (v2)', addr: '0x0000000000000000000000000000000000000805' },
];

export function CodegenEvmHub({ subnet, meta, audit }: CodegenEvmHubProps) {
  const [activeArtifact, setActiveArtifact] = useState<ArtifactKey>('subnetSpecYaml');
  const [copied, setCopied] = useState(false);

  // SS58 <-> EVM H160 converter state (reset on subnet change via parent key)
  const [addressInput, setAddressInput] = useState(subnet.ownerSs58);
  const [convResult, setConvResult] = useState<AddressConversionResult | null>(null);
  const [convLoading, setConvLoading] = useState(false);

  const runConvert = async (addr: string) => {
    if (!addr.trim()) return;
    setConvLoading(true);
    try {
      const res = await fetch(
        `/api/subtensor/convert?address=${encodeURIComponent(addr.trim())}`
      );
      const json = (await res.json()) as AddressConversionResult;
      setConvResult(json);
    } catch {
      setConvResult(null);
    } finally {
      setConvLoading(false);
    }
  };

  useEffect(() => {
    if (!subnet.ownerSs58) return;
    let active = true;
    fetch(`/api/subtensor/convert?address=${encodeURIComponent(subnet.ownerSs58)}`)
      .then((res) => res.json())
      .then((json: AddressConversionResult) => {
        if (active) setConvResult(json);
      })
      .catch(() => {
        if (active) setConvResult(null);
      });
    return () => {
      active = false;
    };
  }, [subnet.ownerSs58]);

  const artifacts = useMemo(
    () => generateDeveloperArtifacts(subnet, meta, audit),
    [subnet, meta, audit]
  );

  const currentTabMeta = ARTIFACT_TABS.find((t) => t.key === activeArtifact)!;
  const code = artifacts[activeArtifact];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentTabMeta.filename(subnet.netuid);
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Codegen Panel */}
      <div className="border border-[#D5DDE6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D5DDE6] px-4 py-3">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#0052FF]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              Generated Developer Artifacts — SN{subnet.netuid} ({subnet.name})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0D1B2A] hover:bg-[#F8FAFC]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0B7A5C]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded border border-[#0052FF] bg-[#0052FF] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0041CC]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download {currentTabMeta.filename(subnet.netuid)}
            </button>
          </div>
        </div>

        {/* Artifact selector bar */}
        <div className="flex overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC] px-3">
          {ARTIFACT_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveArtifact(t.key)}
              className={`shrink-0 border-b-2 px-3 py-2 font-mono text-xs font-medium transition-colors ${
                activeArtifact === t.key
                  ? 'border-[#0052FF] text-[#0052FF] bg-white'
                  : 'border-transparent text-[#52657A] hover:text-[#0D1B2A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <pre className="max-h-[400px] overflow-auto bg-[#0D1B2A] p-4 font-mono text-xs leading-relaxed text-[#E2EBF5]">
          <code>{code}</code>
        </pre>
      </div>

      {/* SS58 <-> Subtensor EVM H160 Precompile Converter */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="border border-[#D5DDE6] bg-white p-4 xl:col-span-8">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            SS58 ↔ Subtensor EVM H160 Address Converter
          </h3>
          <p className="mt-1 text-xs text-[#52657A]">
            Convert between Bittensor SS58 coldkeys/hotkeys, 32-byte Solidity <code className="font-mono">bytes32</code> precompile arguments, and Frontier HashedAddressMapping (<code className="font-mono">blake2_256(&quot;evm:&quot; || h160)</code>).
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runConvert(addressInput);
            }}
            className="mt-3 flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Paste SS58 (5...) or EVM H160 (0x...) or bytes32..."
              aria-label="Bittensor SS58 or EVM address"
              className="min-w-[260px] flex-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-[#0D1B2A] focus:border-[#0052FF] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={convLoading}
              className="inline-flex items-center gap-1.5 rounded bg-[#0052FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0041CC] disabled:opacity-50"
            >
              Convert
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setAddressInput(subnet.ownerSs58);
                void runConvert(subnet.ownerSs58);
              }}
              className="rounded border border-[#D5DDE6] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[#334155] hover:border-[#0052FF]"
            >
              Use SN{subnet.netuid} Owner SS58
            </button>
            <button
              type="button"
              onClick={() => {
                const sampleEvm = '0x0000000000000000000000000000000000000805';
                setAddressInput(sampleEvm);
                void runConvert(sampleEvm);
              }}
              className="rounded border border-[#D5DDE6] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[#334155] hover:border-[#0052FF]"
            >
              Test EVM H160 → SS58
            </button>
          </div>

          {convResult && (
            <div
              className={`mt-3 rounded border p-3 font-mono text-xs ${
                convResult.valid
                  ? 'border-[#B6E2D4] bg-[#F3FBF8]'
                  : 'border-[#F2C2BE] bg-[#FDECEC] text-[#C9352A]'
              }`}
            >
              {convResult.valid ? (
                <div className="space-y-1.5 text-[#0D1B2A]">
                  <div className="break-all">
                    <span className="text-[#52657A]">SS58 (prefix 42): </span>
                    <span className="font-semibold">{convResult.ss58Format42}</span>
                  </div>
                  <div className="break-all">
                    <span className="text-[#52657A]">AccountId bytes32: </span>
                    <span>{convResult.publicKeyHex32}</span>
                  </div>
                  <div className="break-all">
                    <span className="text-[#52657A]">EVM H160 (20-byte): </span>
                    <span>{convResult.truncatedH160}</span>
                  </div>
                  <div className="pt-1 font-sans text-[11px] text-[#0B7A5C]">
                    {convResult.note}
                  </div>
                </div>
              ) : (
                <div>{convResult.note}</div>
              )}
            </div>
          )}
        </div>

        {/* Official Precompile Quick Reference */}
        <div className="border border-[#D5DDE6] bg-white p-4 xl:col-span-4">
          <h3 className="text-sm font-semibold text-[#0D1B2A]">
            Subtensor EVM Precompiles
          </h3>
          <p className="mt-1 text-xs text-[#52657A]">
            Native chain precompile addresses exposed on Subtensor Finney &amp; Testnet EVM.
          </p>
          <ul className="mt-3 divide-y divide-[#E9EEF4] border-t border-[#E9EEF4]">
            {OFFICIAL_PRECOMPILES.map((p) => (
              <li key={p.addr} className="py-2">
                <div className="text-xs font-semibold text-[#0D1B2A]">{p.name}</div>
                <div className="mt-0.5 break-all font-mono text-[11px] text-[#0052FF]">
                  {p.addr}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
