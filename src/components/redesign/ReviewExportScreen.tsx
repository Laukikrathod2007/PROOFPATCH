import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ArchilExecutionReport, ArchilStatusSummary } from '../../lib/archilAdapter';
import {
  buildAuditReportMarkdown,
  type ProofPatchRunResult,
  type StrategyId,
  type StrategyResult,
} from '../../lib/proofpatch';
import {
  getDiffKey,
  type ApprovedExecutionSummary,
  type DiffDecision,
} from '../../lib/reviewWorkflow';
import type { WorkspaceViewId } from './AppShell';
import { downloadTextFile, formatUtcTimestamp, shortHash } from './utils';

interface ReviewExportScreenProps {
  datasetName: string;
  runResult: ProofPatchRunResult | null;
  selectedStrategyId: StrategyId;
  onSelectStrategy: (id: StrategyId) => void;
  decisions: Record<string, DiffDecision>;
  onToggleDiffDecision: (diffKey: string, decision: DiffDecision) => void;
  onApproveAll: () => void;
  onResetDecisions: () => void;
  applyExactDeduplication: boolean;
  onToggleExactDeduplication: (next: boolean) => void;
  executedSummary: ApprovedExecutionSummary | null;
  validationCheck: { validationPassed: boolean; validationIssues: string[] } | null;
  onExecuteApprovedChanges: () => Promise<void>;
  onRunValidation: () => void;
  archilStatus: ArchilStatusSummary | null;
  archilReport: ArchilExecutionReport | null;
  onNavigate: (view: WorkspaceViewId) => void;
}

export function ReviewExportScreen({
  datasetName,
  runResult,
  selectedStrategyId,
  onSelectStrategy,
  decisions,
  onToggleDiffDecision,
  onApproveAll,
  onResetDecisions,
  applyExactDeduplication,
  onToggleExactDeduplication,
  executedSummary,
  validationCheck,
  onExecuteApprovedChanges,
  onRunValidation,
  archilStatus,
  archilReport,
  onNavigate,
}: ReviewExportScreenProps) {
  const [diffQuery, setDiffQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<'all' | 'approved' | 'rejected'>('all');

  const selectedStrategy: StrategyResult | null = useMemo(() => {
    if (!runResult) return null;
    return runResult.strategies.find((s) => s.id === selectedStrategyId) || runResult.strategies[0];
  }, [runResult, selectedStrategyId]);

  const filteredDiffs = useMemo(() => {
    if (!selectedStrategy) return [];
    const q = diffQuery.trim().toLowerCase();
    return selectedStrategy.diffs
      .map((diff, idx) => ({ diff, idx, key: getDiffKey(diff, idx) }))
      .filter(({ diff, key }) => {
        const state = decisions[key] ?? 'approved';
        if (diffFilter !== 'all' && state !== diffFilter) return false;
        if (!q) return true;
        return (
          diff.orderId.toLowerCase().includes(q) ||
          diff.column.toLowerCase().includes(q) ||
          diff.before.toLowerCase().includes(q) ||
          diff.after.toLowerCase().includes(q) ||
          diff.rule.toLowerCase().includes(q)
        );
      });
  }, [selectedStrategy, decisions, diffFilter, diffQuery]);

  const diffStats = useMemo(() => {
    if (!selectedStrategy) return { approved: 0, rejected: 0 };
    let approved = 0;
    let rejected = 0;
    selectedStrategy.diffs.forEach((d, idx) => {
      const state = decisions[getDiffKey(d, idx)] ?? 'approved';
      if (state === 'approved') approved++;
      else rejected++;
    });
    return { approved, rejected };
  }, [selectedStrategy, decisions]);

  if (!runResult || !selectedStrategy) {
    return (
      <div className="rounded-md border border-[#DFE1DC] bg-white p-8 text-center">
        <p className="text-[16px] font-semibold text-[#171B22]">No repair run to review</p>
        <p className="mt-1 text-[14px] text-[#515966]">
          Run the three repair strategies from Repair Lab before reviewing changes and exporting
          audit artifacts.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('repair-lab')}
          className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#3159C9] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#2647A8] cursor-pointer"
        >
          <span>Go to Repair Lab</span>
        </button>
      </div>
    );
  }

  const effectiveCsv = executedSummary?.csvOutput ?? selectedStrategy.csvOutput;
  const effectiveHash = executedSummary?.outputHash ?? selectedStrategy.metrics.outputHash;
  const activeValidation = validationCheck ??
    (executedSummary
      ? {
          validationPassed: executedSummary.validationPassed,
          validationIssues: executedSummary.validationIssues,
        }
      : {
          validationPassed: selectedStrategy.metrics.validationPassed,
          validationIssues: selectedStrategy.metrics.validationIssues,
        });

  const handleDownloadCsv = () => {
    const baseName = datasetName.replace(/\.csv$/i, '');
    downloadTextFile(
      `${baseName}.${selectedStrategy.id}.repaired.csv`,
      effectiveCsv,
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadMarkdownAudit = () => {
    const approvedStrategySnapshot: StrategyResult = executedSummary
      ? {
          ...selectedStrategy,
          records: executedSummary.records,
          csvOutput: executedSummary.csvOutput,
          metrics: {
            ...selectedStrategy.metrics,
            rowsRetained: executedSummary.records.length,
            rowsRemovedCount: runResult.originalMetrics.totalRows - executedSummary.records.length,
            outputHash: executedSummary.outputHash,
            modificationCount: executedSummary.approvedDiffCount,
            validationPassed: activeValidation.validationPassed,
            validationIssues: activeValidation.validationIssues,
          },
          diffs: selectedStrategy.diffs.filter(
            (d, idx) => (decisions[getDiffKey(d, idx)] ?? 'approved') === 'approved'
          ),
        }
      : selectedStrategy;

    const report = buildAuditReportMarkdown(runResult, approvedStrategySnapshot, {
      mode: archilReport?.mode ?? 'local-only',
      diskId: archilReport?.diskId,
      region: archilReport?.region ?? archilStatus?.region ?? 'aws-us-east-1',
      branchSupport:
        archilReport?.branchSupport ??
        archilStatus?.branchingNote ??
        'Local deterministic repair run',
      events: archilReport?.events ?? [],
    });

    const baseName = datasetName.replace(/\.csv$/i, '');
    downloadTextFile(
      `${baseName}.${selectedStrategy.id}.audit.md`,
      report,
      'text/markdown;charset=utf-8'
    );
  };

  const handleDownloadJsonAudit = () => {
    const payload = {
      datasetName: runResult.datasetName,
      generatedAt: runResult.generatedAt,
      originalMetrics: runResult.originalMetrics,
      selectedStrategy: {
        id: selectedStrategy.id,
        name: selectedStrategy.name,
        metrics: selectedStrategy.metrics,
        diffs: selectedStrategy.diffs.map((d, idx) => ({
          ...d,
          decision: decisions[getDiffKey(d, idx)] ?? 'approved',
        })),
        flaggedRecords: selectedStrategy.flaggedRecords,
      },
      approvedExecution: executedSummary
        ? {
            outputHash: executedSummary.outputHash,
            approvedDiffCount: executedSummary.approvedDiffCount,
            rejectedDiffCount: executedSummary.rejectedDiffCount,
            removedRowsApplied: executedSummary.removedRowsApplied,
            validationPassed: activeValidation.validationPassed,
            validationIssues: activeValidation.validationIssues,
            executedAt: executedSummary.executedAt,
          }
        : null,
      comparisonAllStrategies: runResult.strategies.map((s) => ({
        id: s.id,
        name: s.name,
        metrics: s.metrics,
      })),
      tradeoffSummary: runResult.tradeoffSummary,
      archilEvidence: archilReport,
    };

    const baseName = datasetName.replace(/\.csv$/i, '');
    downloadTextFile(
      `${baseName}.${selectedStrategy.id}.audit.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-8">
      <section className="border-b border-[#DFE1DC] pb-5">
        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-[#515966]">
          Human-in-the-Loop Approval & Reproducible Output
        </p>
        <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.02em] text-[#171B22] sm:text-[30px]">
          Review & Export
        </h1>
        <p className="mt-2 max-w-[72ch] text-[15px] leading-[1.6] text-[#515966]">
          Select a repair pipeline, approve or reject individual cell edits, execute your final
          approved set, and export verifiable CSV and audit artifacts.
        </p>
      </section>

      {/* Strategy Selector & Execution Control Bar */}
      <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#515966]">
              Active Strategy
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Select strategy">
              {runResult.strategies.map((s) => {
                const active = s.id === selectedStrategy.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectStrategy(s.id)}
                    className={`rounded-md border px-3.5 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#3159C9] bg-[#3159C9] text-white'
                        : 'border-[#DFE1DC] bg-[#F7F7F4] text-[#171B22] hover:bg-[#EFEEE9]'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onApproveAll}
              className="rounded-md border border-[#DFE1DC] bg-white px-3 py-2 text-[13px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
            >
              Approve all ({selectedStrategy.diffs.length})
            </button>
            <button
              type="button"
              onClick={onResetDecisions}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DFE1DC] bg-white px-3 py-2 text-[13px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#515966]" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => void onExecuteApprovedChanges()}
              className="inline-flex items-center gap-2 rounded-md bg-[#3159C9] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#2647A8] cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Execute approved changes</span>
            </button>
            <button
              type="button"
              onClick={onRunValidation}
              className="inline-flex items-center gap-2 rounded-md border border-[#327B68] bg-white px-4 py-2 text-[14px] font-semibold text-[#327B68] hover:bg-[#F3FAF7] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Run validation</span>
            </button>
          </div>
        </div>

        {/* Standard Exact Deduplication Checkbox + Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DFE1DC] pt-4 text-[13px]">
          <div className="flex flex-wrap items-center gap-5">
            <span className="font-mono tabular-nums text-[#171B22]">
              Approved: <strong className="text-[#166534]">{diffStats.approved}</strong>
            </span>
            <span className="font-mono tabular-nums text-[#171B22]">
              Rejected: <strong className="text-[#991B1B]">{diffStats.rejected}</strong>
            </span>
            <span className="font-mono tabular-nums text-[#171B22]">
              Flagged records:{' '}
              <strong className="text-[#92400E]">{selectedStrategy.flaggedRecords.length}</strong>
            </span>
            {selectedStrategy.id === 'standard' && (
              <label className="inline-flex items-center gap-2 font-medium text-[#171B22] cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyExactDeduplication}
                  onChange={(e) => onToggleExactDeduplication(e.target.checked)}
                  className="h-4 w-4 rounded border-[#DFE1DC] accent-[#3159C9]"
                />
                <span>
                  Remove {selectedStrategy.metrics.removedRows.length} exact duplicate row(s)
                </span>
              </label>
            )}
          </div>

          <div className="font-mono text-[12px] text-[#515966]">
            {executedSummary ? (
              <span>
                Executed {formatUtcTimestamp(executedSummary.executedAt)} · Output SHA-256:{' '}
                <strong className="text-[#171B22]">{shortHash(effectiveHash, 10, 6)}</strong>
              </span>
            ) : (
              <span>
                Strategy Output SHA-256:{' '}
                <strong className="text-[#171B22]">{shortHash(effectiveHash, 10, 6)}</strong>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Honest Validation Status Banner */}
      <section
        aria-live="polite"
        className={`rounded-md border px-5 py-4 ${
          activeValidation.validationPassed
            ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]'
            : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
        }`}
      >
        <div className="flex items-start gap-3">
          {activeValidation.validationPassed ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[15px] font-semibold">
                {activeValidation.validationPassed
                  ? 'Validation PASS — All schema and consistency checks satisfied'
                  : 'Validation INCOMPLETE — Unresolved issues remain for human decision'}
              </p>
              <span className="font-mono text-[12px] font-semibold">
                {activeValidation.validationPassed ? 'PASS' : 'NEEDS HUMAN REVIEW'}
              </span>
            </div>

            {activeValidation.validationIssues.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px]">
                {activeValidation.validationIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Cell-by-Cell Diff Table */}
      <section className="rounded-md border border-[#DFE1DC] bg-white">
        <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[17px] font-semibold text-[#171B22]">
              Cell-by-Cell Proposed Changes ({filteredDiffs.length}/{selectedStrategy.diffs.length})
            </h2>
            <p className="mt-0.5 text-[13px] text-[#515966]">
              Toggle Approve or Reject on any cell change, then click &ldquo;Execute approved
              changes&rdquo; to update the exportable CSV and SHA-256 hash.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#515966]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={diffQuery}
                onChange={(e) => setDiffQuery(e.target.value)}
                placeholder="Filter diffs..."
                aria-label="Filter cell diffs"
                className="w-44 rounded-md border border-[#DFE1DC] bg-[#F7F7F4] py-1.5 pl-8 pr-2.5 text-[12px] text-[#171B22] placeholder:text-[#515966] focus:border-[#3159C9] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="inline-flex rounded-md border border-[#DFE1DC] bg-[#F7F7F4] p-0.5 text-[12px]">
              {(['all', 'approved', 'rejected'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDiffFilter(mode)}
                  className={`rounded px-2.5 py-1 font-medium capitalize cursor-pointer ${
                    diffFilter === mode
                      ? 'bg-white text-[#171B22] shadow-2xs ring-1 ring-[#DFE1DC]'
                      : 'text-[#515966] hover:text-[#171B22]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#DFE1DC] bg-[#F7F7F4] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                <th className="px-4 py-3">Row</th>
                <th className="px-4 py-3">Record ID</th>
                <th className="px-4 py-3">Field</th>
                <th className="px-4 py-3">Before</th>
                <th className="px-4 py-3">After</th>
                <th className="px-4 py-3">Applied Rule</th>
                <th className="px-4 py-3 text-right">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1DC] text-[13px]">
              {filteredDiffs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[13px] text-[#515966]">
                    No cell diffs match your current search/filter.
                  </td>
                </tr>
              )}
              {filteredDiffs.map(({ diff, key }) => {
                const decision = decisions[key] ?? 'approved';
                const isRejected = decision === 'rejected';
                return (
                  <tr
                    key={key}
                    className={isRejected ? 'bg-[#FEF2F2]/50' : 'hover:bg-[#F7F7F4]'}
                  >
                    <td className="px-4 py-3 font-mono tabular-nums text-[#515966]">
                      {diff.rowIndex}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-[#171B22]">
                      {diff.orderId}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#171B22]">{diff.column}</td>
                    <td className="px-4 py-3 font-mono text-[#991B1B] whitespace-pre-wrap break-words max-w-[230px]">
                      {diff.before.trim() !== diff.before ? (
                        <span className="inline-block max-w-full rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 whitespace-pre-wrap break-all">
                          {diff.before}
                        </span>
                      ) : (
                        diff.before
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 font-mono whitespace-pre-wrap break-words max-w-[230px] ${
                        isRejected ? 'line-through text-[#515966]' : 'font-medium text-[#166534]'
                      }`}
                    >
                      {diff.before.trim() !== diff.before && !isRejected ? (
                        <span className="inline-block max-w-full rounded border border-[#BBF7D0] bg-[#ECFDF3] px-1.5 py-0.5 whitespace-pre-wrap break-all">
                          {diff.after}
                        </span>
                      ) : (
                        diff.after
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#515966]">{diff.rule}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex rounded border border-[#DFE1DC] bg-[#F7F7F4] p-0.5">
                        <button
                          type="button"
                          onClick={() => onToggleDiffDecision(key, 'approved')}
                          aria-label={`Approve row ${diff.rowIndex} ${diff.column}`}
                          aria-pressed={!isRejected}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[12px] font-medium cursor-pointer ${
                            !isRejected
                              ? 'bg-[#166534] text-white'
                              : 'text-[#515966] hover:text-[#171B22]'
                          }`}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleDiffDecision(key, 'rejected')}
                          aria-label={`Reject row ${diff.rowIndex} ${diff.column}`}
                          aria-pressed={isRejected}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[12px] font-medium cursor-pointer ${
                            isRejected
                              ? 'bg-[#991B1B] text-white'
                              : 'text-[#515966] hover:text-[#171B22]'
                          }`}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {selectedStrategy.diffs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[#515966]">
                    No cell diffs generated for this strategy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unresolved / Flagged Records Table */}
      <section className="rounded-md border border-[#DFE1DC] bg-white">
        <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6">
          <h2 className="text-[17px] font-semibold text-[#171B22]">
            Unresolved Records Requiring Human Decision ({selectedStrategy.flaggedRecords.length})
          </h2>
          <p className="mt-0.5 text-[13px] text-[#515966]">
            ProofPatch preserves these records verbatim rather than inventing missing totals,
            guessing malformed emails, or silently picking between conflicting duplicates.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#DFE1DC] bg-[#F7F7F4] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                <th className="px-4 py-3">Row</th>
                <th className="px-4 py-3">Record ID</th>
                <th className="px-4 py-3">Review Reason(s)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1DC] text-[14px]">
              {selectedStrategy.flaggedRecords.map((item) => (
                <tr key={item.rowIndex} className="hover:bg-[#F7F7F4]">
                  <td className="px-4 py-3 font-mono tabular-nums text-[#515966]">
                    {item.rowIndex}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#171B22]">
                    {item.orderId}
                  </td>
                  <td className="px-4 py-3 text-[#92400E]">{item.reasons.join('; ')}</td>
                </tr>
              ))}
              {selectedStrategy.flaggedRecords.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[#166534]">
                    All records in this strategy are clean with zero unresolved flags.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export Artifacts Toolbar */}
      <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[17px] font-semibold text-[#171B22]">
              Export Verified Artifacts
            </h2>
            <p className="mt-1 text-[13px] text-[#515966]">
              Full Output SHA-256:{' '}
              <code className="break-all font-mono text-[#171B22]">{effectiveHash}</code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-md bg-[#171B22] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#2C3340] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Repaired CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdownAudit}
              className="inline-flex items-center gap-2 rounded-md border border-[#DFE1DC] bg-white px-4 py-2 text-[14px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#515966]" aria-hidden="true" />
              <span>Audit Markdown (.md)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJsonAudit}
              className="inline-flex items-center gap-2 rounded-md border border-[#DFE1DC] bg-white px-4 py-2 text-[14px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#515966]" aria-hidden="true" />
              <span>Audit JSON (.json)</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
