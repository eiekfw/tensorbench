'use client';

import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitCompareArrows,
} from 'lucide-react';
import type { AuditReport, AuditSeverity, SubnetSnapshot } from '@/lib/types';

interface HyperparameterAuditDiffProps {
  subnet: SubnetSnapshot;
  audit: AuditReport;
  allSubnets: SubnetSnapshot[];
}

export function HyperparameterAuditDiff({
  subnet,
  audit,
  allSubnets,
}: HyperparameterAuditDiffProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const defaultCompare = useMemo(() => {
    const preferred = [1, 44, 64, 80, 114].find(
      (id) => id !== subnet.netuid && allSubnets.some((s) => s.netuid === id)
    );
    return preferred ?? allSubnets.find((s) => s.netuid !== subnet.netuid)?.netuid ?? subnet.netuid;
  }, [allSubnets, subnet.netuid]);

  const [compareNetuid, setCompareNetuid] = useState<number>(defaultCompare);
  const compareSubnet = useMemo(
    () =>
      allSubnets.find((s) => s.netuid === compareNetuid && s.netuid !== subnet.netuid) ??
      allSubnets.find((s) => s.netuid !== subnet.netuid) ??
      subnet,
    [allSubnets, compareNetuid, subnet]
  );

  const visibleRules = useMemo(
    () =>
      severityFilter === 'all'
        ? audit.rules
        : audit.rules.filter((r) => r.severity === severityFilter),
    [audit.rules, severityFilter]
  );

  const copyCommand = async (id: string, cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadMarkdownReport = () => {
    const lines = [
      `# TensorBench Security & dTAO Audit Report — SN${subnet.netuid} (${subnet.name})`,
      '',
      `- **Network**: ${audit.network} (Block #${audit.blockNumber})`,
      `- **Overall Score**: ${audit.score}/100 (Grade ${audit.grade})`,
      `- **Findings**: ${audit.criticalCount} Critical, ${audit.warningCount} Warning, ${audit.passCount} Passed`,
      '',
      '| Rule | Category | Severity | Live Value | Recommended |',
      '| :--- | :--- | :--- | :--- | :--- |',
      ...audit.rules.map(
        (r) =>
          `| ${r.id} ${r.title} | ${r.category} | ${r.severity.toUpperCase()} | ${r.currentValue} | ${r.recommendedValue} |`
      ),
      '',
      '## Recommended btcli Remediations',
      '```bash',
      ...audit.rules
        .filter((r) => r.remediationCmd)
        .map((r) => `# ${r.id}: ${r.title}\n${r.remediationCmd}`),
      '```',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tensorbench-audit-sn${subnet.netuid}-block${audit.blockNumber}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const diffRows = [
    {
      label: 'TAO Pool Reserve',
      a: `${subnet.taoIn.toLocaleString(undefined, { maximumFractionDigits: 1 })} τ`,
      b: `${compareSubnet.taoIn.toLocaleString(undefined, { maximumFractionDigits: 1 })} τ`,
      differs: Math.abs(subnet.taoIn - compareSubnet.taoIn) > 1,
    },
    {
      label: 'Spot Alpha Price',
      a: `${subnet.spotPriceTao.toFixed(5)} τ`,
      b: `${compareSubnet.spotPriceTao.toFixed(5)} τ`,
      differs: Math.abs(subnet.spotPriceTao - compareSubnet.spotPriceTao) > 0.0001,
    },
    {
      label: '100-TAO Unstake Slippage',
      a: `${subnet.slippage100TaoPct.toFixed(2)}%`,
      b: `${compareSubnet.slippage100TaoPct.toFixed(2)}%`,
      differs: Math.abs(subnet.slippage100TaoPct - compareSubnet.slippage100TaoPct) > 0.1,
    },
    {
      label: 'Commit-Reveal Weights',
      a: subnet.hyperparams.commitRevealWeightsEnabled
        ? `Enabled (${subnet.hyperparams.commitRevealPeriod}t)`
        : 'Disabled',
      b: compareSubnet.hyperparams.commitRevealWeightsEnabled
        ? `Enabled (${compareSubnet.hyperparams.commitRevealPeriod}t)`
        : 'Disabled',
      differs:
        subnet.hyperparams.commitRevealWeightsEnabled !==
        compareSubnet.hyperparams.commitRevealWeightsEnabled,
    },
    {
      label: 'Liquid Alpha EMA',
      a: subnet.hyperparams.liquidAlphaOn
        ? `Enabled (${subnet.hyperparams.alphaLow.toFixed(2)}–${subnet.hyperparams.alphaHigh.toFixed(2)})`
        : 'Disabled',
      b: compareSubnet.hyperparams.liquidAlphaOn
        ? `Enabled (${compareSubnet.hyperparams.alphaLow.toFixed(2)}–${compareSubnet.hyperparams.alphaHigh.toFixed(2)})`
        : 'Disabled',
      differs:
        subnet.hyperparams.liquidAlphaOn !== compareSubnet.hyperparams.liquidAlphaOn,
    },
    {
      label: 'Tempo (blocks/epoch)',
      a: `${subnet.hyperparams.tempo}`,
      b: `${compareSubnet.hyperparams.tempo}`,
      differs: subnet.hyperparams.tempo !== compareSubnet.hyperparams.tempo,
    },
    {
      label: 'Immunity Period (blocks)',
      a: `${subnet.hyperparams.immunityPeriod}`,
      b: `${compareSubnet.hyperparams.immunityPeriod}`,
      differs: subnet.hyperparams.immunityPeriod !== compareSubnet.hyperparams.immunityPeriod,
    },
    {
      label: 'Weights Set Rate Limit',
      a: `${subnet.hyperparams.weightsRateLimit} blocks`,
      b: `${compareSubnet.hyperparams.weightsRateLimit} blocks`,
      differs: subnet.hyperparams.weightsRateLimit !== compareSubnet.hyperparams.weightsRateLimit,
    },
    {
      label: 'Max Validator Permits',
      a: `${subnet.hyperparams.maxAllowedValidators}`,
      b: `${compareSubnet.hyperparams.maxAllowedValidators}`,
      differs:
        subnet.hyperparams.maxAllowedValidators !== compareSubnet.hyperparams.maxAllowedValidators,
    },
    {
      label: 'Min Allowed Weights',
      a: `${subnet.hyperparams.minAllowedWeights}`,
      b: `${compareSubnet.hyperparams.minAllowedWeights}`,
      differs:
        subnet.hyperparams.minAllowedWeights !== compareSubnet.hyperparams.minAllowedWeights,
    },
    {
      label: 'Recycle Registration Burn',
      a: `${subnet.hyperparams.burnTao.toFixed(4)} τ`,
      b: `${compareSubnet.hyperparams.burnTao.toFixed(4)} τ`,
      differs: Math.abs(subnet.hyperparams.burnTao - compareSubnet.hyperparams.burnTao) > 0.001,
    },
    {
      label: 'Security Audit Score',
      a: `${subnet.auditScore}/100 (${subnet.auditGrade})`,
      b: `${compareSubnet.auditScore}/100 (${compareSubnet.auditGrade})`,
      differs: subnet.auditScore !== compareSubnet.auditScore,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 12-Rule Linter Card */}
      <div className="border border-[#D5DDE6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D5DDE6] p-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              12-Rule Hyperparameter &amp; dTAO Security Audit — SN{subnet.netuid}
            </h3>
            <p className="mt-0.5 text-xs text-[#52657A]">
              Deterministic static checks run against live on-chain Subtensor storage at block #{audit.blockNumber.toLocaleString()}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Severity Filter Pills */}
            <div className="inline-flex rounded border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
              {(
                [
                  ['all', `All (${audit.rules.length})`],
                  ['critical', `Critical (${audit.criticalCount})`],
                  ['warning', `Warning (${audit.warningCount})`],
                  ['pass', `Pass (${audit.passCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSeverityFilter(key)}
                  className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
                    severityFilter === key
                      ? 'bg-[#0D1B2A] text-white'
                      : 'text-[#415266] hover:text-[#0D1B2A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={downloadMarkdownReport}
              className="inline-flex items-center gap-1.5 rounded border border-[#0052FF] bg-[#EFF5FF] px-2.5 py-1.5 text-xs font-semibold text-[#0052FF] hover:bg-[#0052FF] hover:text-white transition-colors"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Audit (.md)
            </button>
          </div>
        </div>

        {/* Accessible Scrollable Responsive Table */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Subnet hyperparameter security audit rules"
          className="tb-table-region max-h-[460px]"
        >
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[#D5DDE6] bg-[#F4F6F9] text-[#415266]">
              <tr>
                <th scope="col" className="w-[21%] px-3 py-2.5 font-semibold">
                  Rule
                </th>
                <th scope="col" className="w-[10%] px-2 py-2.5 font-semibold">
                  Status
                </th>
                <th scope="col" className="w-[17%] px-2.5 py-2.5 font-semibold">
                  Live On-Chain Value
                </th>
                <th scope="col" className="w-[16%] px-2.5 py-2.5 font-semibold">
                  Target Baseline
                </th>
                <th scope="col" className="w-[36%] px-3 py-2.5 font-semibold">
                  Impact &amp; Remediation
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF4]">
              {visibleRules.map((rule) => (
                <tr key={rule.id} className="align-top hover:bg-[#F8FAFC]">
                  <th
                    scope="row"
                    className="px-3 py-3 font-medium text-[#0D1B2A] break-words"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[#0052FF]">
                        {rule.id}
                      </span>
                      <span>{rule.title}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-normal text-[#64748B]">
                      {rule.category}
                    </div>
                  </th>
                  <td className="whitespace-nowrap px-2 py-3">
                    {rule.severity === 'critical' ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[#F2C2BE] bg-[#FDECEC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C9352A]">
                        <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                        Critical
                      </span>
                    ) : rule.severity === 'warning' ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[#F0D5A0] bg-[#FDF4E3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#9A5800]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Warning
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded border border-[#B6E2D4] bg-[#E6F5F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A5C]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Pass
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-3 font-mono text-[#0D1B2A] tabular-nums break-words">
                    {rule.currentValue}
                  </td>
                  <td className="px-2.5 py-3 font-mono text-[#52657A] break-words">
                    {rule.recommendedValue}
                  </td>
                  <td className="px-3 py-3 text-[#415266] break-words">
                    <p className="leading-relaxed">{rule.impact}</p>
                    {rule.remediationCmd && (
                      <div className="mt-2 flex items-start justify-between gap-2 rounded border border-[#D5DDE6] bg-[#0D1B2A] px-2.5 py-1.5 font-mono text-[11px] text-[#DCE6F2]">
                        <code className="min-w-0 flex-1 break-all">
                          {rule.remediationCmd}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyCommand(rule.id, rule.remediationCmd!)}
                          className="inline-flex shrink-0 items-center gap-1 rounded bg-[#1C3552] px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#0052FF]"
                        >
                          {copiedId === rule.id ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy fix
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Side-by-Side Subnet Diff */}
      <div className="border border-[#D5DDE6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D5DDE6] p-4">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-[#0052FF]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0D1B2A]">
              Live Side-by-Side Subnet Diff
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#0052FF]">
              SN{subnet.netuid} {subnet.name}
            </span>
            <span className="text-[#64748B]">vs</span>
            <select
              aria-label="Select subnet to compare against"
              value={compareSubnet.netuid}
              onChange={(e) => setCompareNetuid(Number(e.target.value))}
              className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0D1B2A] focus:border-[#0052FF] focus:outline-none"
            >
              {allSubnets
                .filter((s) => s.netuid !== subnet.netuid)
                .map((s) => (
                  <option key={s.netuid} value={s.netuid}>
                    SN{s.netuid} — {s.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Side by side subnet parameter comparison"
          className="tb-table-region"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#D5DDE6] bg-[#F4F6F9] text-[#415266]">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Parameter
                </th>
                <th scope="col" className="px-4 py-2 font-semibold text-[#0052FF]">
                  SN{subnet.netuid} ({subnet.name})
                </th>
                <th scope="col" className="px-4 py-2 font-semibold text-[#0D1B2A]">
                  SN{compareSubnet.netuid} ({compareSubnet.name})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF4]">
              {diffRows.map((row) => (
                <tr
                  key={row.label}
                  className={row.differs ? 'bg-[#FEFDF7]' : 'bg-white'}
                >
                  <th scope="row" className="px-4 py-2 font-medium text-[#415266]">
                    {row.label}
                  </th>
                  <td className="px-4 py-2 font-mono font-semibold text-[#0D1B2A] tabular-nums">
                    {row.a}
                  </td>
                  <td className="px-4 py-2 font-mono text-[#334155] tabular-nums">
                    {row.b}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
