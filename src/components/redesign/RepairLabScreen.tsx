import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  Play,
  RotateCcw,
  Terminal,
  Upload,
} from 'lucide-react';
import type { ArchilExecutionReport } from '../../lib/archilAdapter';
import type { LiveStreamEvent } from '../../lib/liveStream';
import type { ProofPatchRunResult } from '../../lib/proofpatch';
import type { WorkspaceViewId } from './AppShell';
import { copyToClipboard, downloadTextFile, shortHash } from './utils';

interface RepairLabScreenProps {
  datasetName: string;
  datasetCsv: string;
  runResult: ProofPatchRunResult | null;
  archilReport: ArchilExecutionReport | null;
  isRunningStrategies: boolean;
  isLiveEditing?: boolean;
  liveEvents?: LiveStreamEvent[];
  lastRunDurationMs?: number | null;
  errorMsg: string | null;
  onLiveEditCsv?: (nextCsv: string) => void;
  onRunStrategies: (csvText?: string, name?: string) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onUploadDataset: (csvText: string, fileName: string) => Promise<void>;
  onNavigate: (view: WorkspaceViewId) => void;
}

export function RepairLabScreen({
  datasetName,
  datasetCsv,
  runResult,
  archilReport,
  isRunningStrategies,
  isLiveEditing = false,
  liveEvents = [],
  lastRunDurationMs = null,
  errorMsg,
  onLiveEditCsv,
  onRunStrategies,
  onLoadSample,
  onUploadDataset,
  onNavigate,
}: RepairLabScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showOriginalRows, setShowOriginalRows] = useState(false);
  const [inputMode, setInputMode] = useState<'upload' | 'editor'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await onUploadDataset(text, file.name);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    await handleFileSelected(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    await handleFileSelected(file);
  };

  const handleCopyHash = async () => {
    if (!runResult?.originalMetrics.originalHash) return;
    const ok = await copyToClipboard(runResult.originalMetrics.originalHash);
    if (ok) {
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    }
  };

  const metrics = runResult?.originalMetrics;
  const rows = runResult?.originalRecords ?? [];

  return (
    <div className="space-y-8">
      {/* Compact Editorial Title Header */}
      <section className="border-b border-[#DFE1DC] pb-6">
        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-[#515966]">
          Three strategies · One original dataset · Zero silent changes
        </p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-[#171B22] sm:text-[34px] leading-[1.18]">
          Repair your data. Keep the evidence.
        </h1>
        <p className="mt-2.5 max-w-[68ch] text-[16px] leading-[1.6] text-[#515966]">
          Inspect a dataset, compare three repair strategies and approve every uncertain change.
        </p>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to process dataset</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Primary Workspace + Optional Desktop Contextual Summary Rail */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_312px]">
        <div className="space-y-6 min-w-0">
          {/* Dataset Ingestion & Run Control Surface */}
          <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-[#171B22]">
                  1. Dataset Input & Execution
                </h2>
                <p className="mt-1 text-[14px] text-[#515966]">
                  Upload a customer-orders CSV, edit rows live, or use the verified sample dataset
                  to stream Conservative, Standard, and Investigative pipelines in parallel.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-md border border-[#DFE1DC] bg-[#F7F7F4] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                    inputMode === 'upload'
                      ? 'bg-white text-[#171B22] shadow-2xs ring-1 ring-[#DFE1DC]'
                      : 'text-[#515966] hover:text-[#171B22]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>File Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('editor')}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                    inputMode === 'editor'
                      ? 'bg-white text-[#171B22] shadow-2xs ring-1 ring-[#DFE1DC]'
                      : 'text-[#515966] hover:text-[#171B22]'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Live CSV Editor</span>
                </button>
              </div>
            </div>

            {inputMode === 'upload' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => void handleDrop(e)}
                className={`mt-5 rounded-md border border-dashed px-5 py-6 transition-colors ${
                  isDragging
                    ? 'border-[#3159C9] bg-[#F4F7FE]'
                    : 'border-[#C5C9C1] bg-[#F7F7F4]'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <FileSpreadsheet
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#3159C9]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-[#171B22]">
                        Drop a <span className="font-mono">.csv</span> file here, or choose from disk
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#515966]">
                        Required headers: order_id, customer_email, order_date, category, order_total,
                        quantity, status
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <label className="inline-flex items-center gap-2 rounded-md border border-[#DFE1DC] bg-white px-3.5 py-2 text-[14px] font-medium text-[#171B22] transition-colors hover:bg-[#EFEEE9] cursor-pointer">
                      <Upload className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                      <span>Upload CSV</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(e) => void handleFileChange(e)}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => void onLoadSample()}
                      disabled={isRunningStrategies}
                      className="inline-flex items-center gap-2 rounded-md border border-[#DFE1DC] bg-white px-3.5 py-2 text-[14px] font-medium text-[#171B22] transition-colors hover:bg-[#EFEEE9] disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                      <span>Load sample</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#515966]">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isLiveEditing ? 'bg-[#3159C9] animate-pulse' : 'bg-[#327B68]'
                      }`}
                    />
                    {isLiveEditing
                      ? 'Recomputing hashes & strategies...'
                      : 'Live sync active — edit any cell to watch metrics update instantly'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onLoadSample()}
                    className="font-medium text-[#3159C9] hover:underline cursor-pointer"
                  >
                    Reset sample
                  </button>
                </div>
                <textarea
                  value={datasetCsv}
                  onChange={(e) => onLiveEditCsv?.(e.target.value)}
                  spellCheck={false}
                  rows={8}
                  aria-label="Live CSV Editor"
                  className="w-full rounded-md border border-[#DFE1DC] bg-[#F7F7F4] p-3 font-mono text-[12px] leading-relaxed text-[#171B22] focus:border-[#3159C9] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {/* Primary CTA row */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#DFE1DC] pt-5">
              <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#515966]">
                <span className="font-mono tabular-nums">
                  {Math.max(0, datasetCsv.split(/\r?\n/).filter(Boolean).length - 1)} data rows
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => downloadTextFile(datasetName, datasetCsv, 'text/csv;charset=utf-8')}
                  className="inline-flex items-center gap-1 font-medium text-[#515966] hover:text-[#171B22] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download original</span>
                </button>
                {lastRunDurationMs !== null && (
                  <span className="rounded border border-[#DFE1DC] bg-[#F7F7F4] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#515966]">
                    {lastRunDurationMs} ms
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void onRunStrategies()}
                disabled={isRunningStrategies}
                className="inline-flex items-center gap-2 rounded-md bg-[#3159C9] px-5 py-2.5 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-[#2647A8] disabled:opacity-60 cursor-pointer"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isRunningStrategies ? 'Streaming strategies...' : 'Run & persist in real time'}
                </span>
              </button>
            </div>
          </section>

          {/* Baseline Metrics & Detected Issues */}
          {runResult && metrics && (
            <section className="rounded-md border border-[#DFE1DC] bg-white">
              <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-semibold text-[#171B22]">
                    2. Baseline Provenance & Detected Issues
                  </h2>
                  <p className="mt-0.5 text-[14px] text-[#515966]">
                    Verified prior to any transformation
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded border px-2.5 py-1 font-mono text-[12px] font-semibold ${
                    metrics.validationPassed
                      ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  Baseline Validation: {metrics.validationPassed ? 'PASS' : 'FAIL'}
                </span>
              </div>

              {/* Structured Key-Value Provenance Grid */}
              <div className="grid grid-cols-2 divide-y divide-[#DFE1DC] sm:grid-cols-[1.5fr_1fr_1fr_0.85fr] sm:divide-y-0 sm:divide-x border-b border-[#DFE1DC]">
                <div className="px-5 py-4 min-w-0">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
                    Dataset
                  </p>
                  <p
                    title={runResult.datasetName}
                    className="mt-1 truncate font-mono text-[14px] font-semibold text-[#171B22]"
                  >
                    {runResult.datasetName}
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
                    Dimensions
                  </p>
                  <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-[#171B22]">
                    {metrics.totalRows} rows × 7 cols
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
                    Category Consistency
                  </p>
                  <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-[#171B22]">
                    {metrics.categoryConsistencyPct}%
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
                    Ambiguous Records
                  </p>
                  <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-[#171B22]">
                    {metrics.ambiguousRecordCount}
                  </p>
                </div>
              </div>

              {/* Original SHA-256 Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE1DC] bg-[#F7F7F4] px-5 py-3 sm:px-6">
                <div className="min-w-0">
                  <span className="mr-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#515966]">
                    Original SHA-256
                  </span>
                  <code className="break-all font-mono text-[13px] text-[#171B22]">
                    {metrics.originalHash}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyHash()}
                  aria-label="Copy original SHA-256 hash"
                  className="inline-flex items-center gap-1.5 rounded border border-[#DFE1DC] bg-white px-2.5 py-1 text-[12px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer shrink-0"
                >
                  {copiedHash ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#515966]" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Detected Issues List */}
              <div className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#171B22]">
                    Detected Issue Summary
                  </h3>
                  <span className="font-mono text-[12px] tabular-nums text-[#515966]">
                    {metrics.missingValueCount} missing · {metrics.invalidFormatCount} invalid format
                  </span>
                </div>

                {metrics.validationIssues.length === 0 ? (
                  <p className="mt-2 text-[14px] text-[#166534]">
                    No baseline schema or formatting issues detected.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#DFE1DC] rounded-md border border-[#DFE1DC] bg-[#F7F7F4]">
                    {metrics.validationIssues.map((issue) => (
                      <li
                        key={issue}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 text-[14px] text-[#171B22]"
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#92400E]"
                          aria-hidden="true"
                        />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Collapsible Original Rows Table */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowOriginalRows((prev) => !prev)}
                    aria-expanded={showOriginalRows}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DFE1DC] bg-white px-3 py-1.5 text-[13px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
                  >
                    {showOriginalRows ? (
                      <>
                        <ChevronUp className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                        <span>Hide original rows</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                        <span>Show original rows ({rows.length})</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('comparison')}
                    className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#3159C9] hover:text-[#2647A8] cursor-pointer"
                  >
                    <span>Compare strategy outcomes</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {showOriginalRows && (
                  <div className="mt-4 overflow-x-auto rounded-md border border-[#DFE1DC]">
                    <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#DFE1DC] bg-[#EFEEE9] text-[12px] font-semibold uppercase tracking-[0.04em] text-[#515966]">
                          <th className="px-3 py-2.5">Row</th>
                          <th className="px-3 py-2.5">order_id</th>
                          <th className="px-3 py-2.5">customer_email</th>
                          <th className="px-3 py-2.5">order_date</th>
                          <th className="px-3 py-2.5">category</th>
                          <th className="px-3 py-2.5 text-right">order_total</th>
                          <th className="px-3 py-2.5 text-right">qty</th>
                          <th className="px-3 py-2.5">status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFE1DC] bg-white font-mono text-[12px]">
                        {rows.map((rec) => (
                          <tr key={rec.rowIndex} className="hover:bg-[#F7F7F4]">
                            <td className="px-3 py-2 tabular-nums text-[#515966]">{rec.rowIndex}</td>
                            <td className="px-3 py-2 whitespace-pre text-[#171B22]">
                              {rec.order_id}
                            </td>
                            <td className="px-3 py-2 whitespace-pre text-[#171B22]">
                              {rec.customer_email || <span className="text-[#991B1B]">(empty)</span>}
                            </td>
                            <td className="px-3 py-2 text-[#171B22]">{rec.order_date}</td>
                            <td className="px-3 py-2 text-[#171B22]">{rec.category}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-[#171B22]">
                              {rec.order_total || <span className="text-[#991B1B]">(missing)</span>}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums text-[#171B22]">
                              {rec.quantity}
                            </td>
                            <td className="px-3 py-2 text-[#171B22]">{rec.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right Contextual Evidence Rail */}
        <aside className="space-y-4">
          <div className="rounded-md border border-[#DFE1DC] bg-white p-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#515966]">
              Workflow State
            </p>
            <ol className="mt-4 space-y-3.5 text-[14px]">
              <li className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#171B22]">1. Baseline Ingested</p>
                  <p className="text-[13px] text-[#515966]">
                    {runResult
                      ? `${runResult.originalMetrics.totalRows} rows · ${shortHash(runResult.originalMetrics.originalHash, 8, 4)}`
                      : 'Pending'}
                  </p>
                </div>
                <span className="font-mono text-[12px] text-[#166534]">
                  {runResult ? 'OK' : '—'}
                </span>
              </li>

              <li className="border-t border-[#DFE1DC] pt-3.5 flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#171B22]">2. Parallel Strategies</p>
                  <p className="text-[13px] text-[#515966]">
                    {runResult
                      ? `${runResult.strategies.length} outputs computed`
                      : 'Not executed'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('comparison')}
                  className="font-mono text-[12px] font-medium text-[#3159C9] hover:underline cursor-pointer"
                >
                  Compare
                </button>
              </li>

              <li className="border-t border-[#DFE1DC] pt-3.5 flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#171B22]">3. Archil Persistence</p>
                  <p className="text-[13px] text-[#515966]">
                    {archilReport?.connected
                      ? `Verified on ${archilReport.diskName}`
                      : archilReport?.configured
                        ? 'Configured · Not run'
                        : 'Local deterministic mode'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('archil')}
                  className="font-mono text-[12px] font-medium text-[#3159C9] hover:underline cursor-pointer"
                >
                  Inspect
                </button>
              </li>

              <li className="border-t border-[#DFE1DC] pt-3.5 flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#171B22]">4. Human Review & Audit</p>
                  <p className="text-[13px] text-[#515966]">
                    Approve diffs, validate & export
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('review')}
                  className="font-mono text-[12px] font-medium text-[#3159C9] hover:underline cursor-pointer"
                >
                  Review
                </button>
              </li>
            </ol>
          </div>

          {/* Live Real-Time Execution Console */}
          <div className="rounded-md border border-[#DFE1DC] bg-[#171B22] text-[#F7F7F4] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#93C5FD]" aria-hidden="true" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Live Execution Stream
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A7F3D0]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isRunningStrategies ? 'bg-[#60A5FA] animate-pulse' : 'bg-[#34D399]'
                  }`}
                />
                {isRunningStrategies ? 'LIVE' : 'IDLE'}
              </span>
            </div>
            <div className="max-h-[260px] overflow-y-auto px-4 py-3 space-y-2.5 font-mono text-[11px]">
              {liveEvents.length === 0 ? (
                <p className="text-white/50">Awaiting execution stream...</p>
              ) : (
                liveEvents.map((ev) => (
                  <div key={ev.id} className="leading-snug">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          ev.status === 'ok'
                            ? 'text-[#6EE7B7]'
                            : ev.status === 'error'
                              ? 'text-[#FCA5A5]'
                              : ev.status === 'running'
                                ? 'text-[#93C5FD]'
                                : 'text-[#FDE68A]'
                        }`}
                      >
                        [{ev.status.toUpperCase()}] {ev.label}
                      </span>
                      {typeof ev.durationMs === 'number' && (
                        <span className="shrink-0 text-white/40 tabular-nums">{ev.durationMs}ms</span>
                      )}
                    </div>
                    {ev.detail && <p className="mt-0.5 break-words text-white/70">{ev.detail}</p>}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-md border border-[#DFE1DC] bg-[#EFEEE9] p-5 text-[13px] leading-relaxed text-[#515966]">
            <p className="font-semibold text-[#171B22]">Zero silent changes guarantee</p>
            <p className="mt-1.5">
              ProofPatch never mutates the original CSV hash and never auto-guesses missing
              totals, invalid emails, or conflicting duplicate order IDs.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
