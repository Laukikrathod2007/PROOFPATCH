import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  Play,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  buildAuditReportMarkdown,
  MESSY_CUSTOMER_ORDERS_CSV,
  runProofPatchStrategies,
  type ProofPatchRunResult,
  type StrategyId,
} from '../lib/proofpatch';
import type { ArchilExecutionReport, ArchilStatusSummary } from '../lib/archilAdapter';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function shortHash(hash: string): string {
  return hash ? `${hash.slice(0, 12)}...${hash.slice(-6)}` : '—';
}

type InspectorTab = 'diffs' | 'flagged' | 'preview';

export function RepairLabWorkbench() {
  const [datasetName, setDatasetName] = useState('customer_orders.csv');
  const [datasetCsv, setDatasetCsv] = useState(MESSY_CUSTOMER_ORDERS_CSV);
  const [diskIdInput, setDiskIdInput] = useState('dsk-00000000002bd87b');
  const [checkpointInput, setCheckpointInput] = useState('');

  const [runResult, setRunResult] = useState<ProofPatchRunResult | null>(null);
  const [selectedStrategyId, setSelectedStrategyId] = useState<StrategyId>('standard');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('diffs');
  const [showOriginalTable, setShowOriginalTable] = useState(true);

  const [archilStatus, setArchilStatus] = useState<ArchilStatusSummary | null>(null);
  const [archilReport, setArchilReport] = useState<ArchilExecutionReport | null>(null);
  const [isRunningStrategies, setIsRunningStrategies] = useState(false);
  const [isTestingArchil, setIsTestingArchil] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const executeRun = async (csvText: string, name: string) => {
    setErrorMsg(null);
    setIsRunningStrategies(true);
    try {
      const res = await fetch('/api/proofpatch/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetCsv: csvText,
          datasetName: name,
          diskId: diskIdInput.trim() || undefined,
          fromCheckpoint: checkpointInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to run parallel repair strategies.');
        setIsRunningStrategies(false);
        return;
      }
      setRunResult(data.run as ProofPatchRunResult);
      setArchilReport(data.archil as ArchilExecutionReport);
    } catch {
      // Fallback to pure client deterministic execution if server is unreachable
      try {
        const localRun = await runProofPatchStrategies(csvText, name);
        setRunResult(localRun);
      } catch (localErr) {
        setErrorMsg(localErr instanceof Error ? localErr.message : 'Failed to parse CSV dataset.');
      }
    } finally {
      setIsRunningStrategies(false);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const statusRes = await fetch('/api/archil/status');
        if (statusRes.ok) {
          setArchilStatus((await statusRes.json()) as ArchilStatusSummary);
        }
      } catch {
        // ignore initial status fetch errors
      }
      await executeRun(MESSY_CUSTOMER_ORDERS_CSV, 'customer_orders.csv');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDatasetName(file.name);
    setDatasetCsv(text);
    await executeRun(text, file.name);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetSample = async () => {
    setDatasetName('customer_orders.csv');
    setDatasetCsv(MESSY_CUSTOMER_ORDERS_CSV);
    await executeRun(MESSY_CUSTOMER_ORDERS_CSV, 'customer_orders.csv');
  };

  const handleArchilPersistenceTest = async () => {
    setErrorMsg(null);
    setIsTestingArchil(true);
    try {
      const res = await fetch('/api/archil/persistence-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetCsv,
          diskId: diskIdInput.trim() || undefined,
        }),
      });
      const report = (await res.json()) as ArchilExecutionReport;
      setArchilReport(report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reach Archil status endpoint.');
    } finally {
      setIsTestingArchil(false);
    }
  };

  const selectedStrategy = useMemo(() => {
    if (!runResult) return null;
    return (
      runResult.strategies.find((s) => s.id === selectedStrategyId) || runResult.strategies[0]
    );
  }, [runResult, selectedStrategyId]);

  const handleDownloadCsv = () => {
    if (!selectedStrategy) return;
    const baseName = datasetName.replace(/\.csv$/i, '');
    downloadTextFile(
      `${baseName}.${selectedStrategy.id}.repaired.csv`,
      selectedStrategy.csvOutput,
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadMarkdownAudit = () => {
    if (!runResult || !selectedStrategy) return;
    const report = buildAuditReportMarkdown(runResult, selectedStrategy, {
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
    if (!runResult || !selectedStrategy) return;
    const payload = {
      datasetName: runResult.datasetName,
      generatedAt: runResult.generatedAt,
      originalMetrics: runResult.originalMetrics,
      selectedStrategy: {
        id: selectedStrategy.id,
        name: selectedStrategy.name,
        metrics: selectedStrategy.metrics,
        diffs: selectedStrategy.diffs,
        flaggedRecords: selectedStrategy.flaggedRecords,
      },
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
    <div id="top" className="border-b border-stone-200/80 bg-[#FAFAF8]">
      {/* Hero / Lab Control Header */}
      <section className="mx-auto max-w-[1200px] px-6 pt-12 pb-12 lg:pt-16 lg:pb-14">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#C83E2B]">
            Archil Holiday Hackathon · ProofPatch — Parallel Repair Lab
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#111816] sm:text-5xl text-balance">
            Three strategies. One original dataset. Zero silent changes.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
            Compare independent Conservative, Standard, and Investigative repair pipelines side by
            side against a single immutable SHA-256 baseline before selecting the repaired output and
            exporting a verifiable audit report.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void executeRun(datasetCsv, datasetName)}
            disabled={isRunningStrategies}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C83E2B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE3221] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{isRunningStrategies ? 'Running 3 Strategies...' : 'Run 3 Parallel Strategies'}</span>
          </button>

          <label className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#111816] transition-colors hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer">
            <Upload className="h-4 w-4 text-stone-600" aria-hidden="true" />
            <span>Upload .CSV</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileUpload(e)}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleResetSample()}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-stone-500" aria-hidden="true" />
            <span>Load Messy Customer Orders</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#C83E2B]/30 bg-[#C83E2B]/5 p-3.5 text-sm text-[#8E2416]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C83E2B]" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Stage 1: Immutable Original Dataset & Baseline Hash */}
      {runResult && (
        <section id="dataset" className="scroll-mt-20 border-t border-stone-200/80 bg-white">
          <div className="mx-auto max-w-[1200px] px-6 py-10">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-stone-500">
                  Stage 1 · Immutable Seed State
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111816]">
                  Original Dataset: <span className="font-mono text-xl">{runResult.datasetName}</span>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowOriginalTable((v) => !v)}
                className="rounded-lg border border-stone-300 bg-[#FAFAF8] px-3.5 py-2 text-xs font-semibold text-[#111816] hover:bg-stone-100 cursor-pointer"
              >
                {showOriginalTable ? 'Hide original rows' : 'Show original rows'}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF8] p-4 sm:col-span-2">
                <p className="text-xs font-medium text-stone-500">Original SHA-256 Digest</p>
                <p
                  data-testid="original-sha256"
                  className="mt-1.5 font-mono text-xs font-medium text-[#111816] break-all"
                >
                  {runResult.originalMetrics.originalHash}
                </p>
              </div>

              <div className="rounded-xl border border-stone-200 bg-[#FAFAF8] p-4">
                <p className="text-xs font-medium text-stone-500">Input Rows &amp; Missing/Invalid</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-[#111816] tabular-nums">
                  {runResult.originalMetrics.totalRows} rows ·{' '}
                  {runResult.originalMetrics.missingValueCount} missing ·{' '}
                  {runResult.originalMetrics.invalidFormatCount} invalid
                </p>
              </div>

              <div className="rounded-xl border border-stone-200 bg-[#FAFAF8] p-4">
                <p className="text-xs font-medium text-stone-500">Baseline Validation</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-[#C83E2B]">
                  {runResult.originalMetrics.validationPassed
                    ? 'PASS'
                    : `FAIL (${runResult.originalMetrics.validationIssues.length} issue groups)`}
                </p>
              </div>
            </div>

            {runResult.originalMetrics.validationIssues.length > 0 && (
              <div className="mt-4 rounded-xl border border-stone-200 bg-[#FAFAF8] p-4">
                <p className="text-xs font-semibold text-stone-700">
                  Detected baseline anomalies before repair
                </p>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-stone-600 sm:grid-cols-2">
                  {runResult.originalMetrics.validationIssues.map((issue, idx) => (
                    <li key={idx} className="font-mono">
                      • {issue}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {showOriginalTable && (
              <div className="mt-5 overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-stone-200 bg-[#FAFAF8] text-stone-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">#</th>
                      <th className="px-3 py-2.5 font-semibold">order_id</th>
                      <th className="px-3 py-2.5 font-semibold">customer_email</th>
                      <th className="px-3 py-2.5 font-semibold">order_date</th>
                      <th className="px-3 py-2.5 font-semibold">category</th>
                      <th className="px-3 py-2.5 font-semibold">order_total</th>
                      <th className="px-3 py-2.5 font-semibold">quantity</th>
                      <th className="px-3 py-2.5 font-semibold">status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 bg-white font-mono">
                    {runResult.originalRecords.map((row) => (
                      <tr key={row.rowIndex} className="hover:bg-stone-50/60">
                        <td className="px-3 py-2 text-stone-400 tabular-nums">{row.rowIndex}</td>
                        <td className="px-3 py-2 text-[#111816] whitespace-pre">{row.order_id}</td>
                        <td className="px-3 py-2 text-stone-700 whitespace-pre">
                          {row.customer_email || <span className="text-[#C83E2B]">(empty)</span>}
                        </td>
                        <td className="px-3 py-2 text-stone-700">{row.order_date}</td>
                        <td className="px-3 py-2 text-stone-700">{row.category}</td>
                        <td className="px-3 py-2 text-stone-700 tabular-nums">
                          {row.order_total || <span className="text-[#C83E2B]">(missing)</span>}
                        </td>
                        <td className="px-3 py-2 text-stone-700 tabular-nums">{row.quantity}</td>
                        <td className="px-3 py-2 text-stone-700">{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Stage 2: Three Independent Strategy Runs & Archil Evidence */}
      {runResult && (
        <section id="archil-evidence" className="scroll-mt-20 border-t border-stone-200/80 bg-[#FAFAF8]">
          <div className="mx-auto max-w-[1200px] px-6 py-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-stone-500">
                Stage 2 · Isolated Parallel Experiments
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111816] sm:text-3xl">
                Three repair strategies &amp; Archil platform evidence
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Every strategy reads the identical original SHA-256 snapshot independently. One
                strategy’s writes never mutate another strategy’s input or output.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {runResult.strategies.map((strategy) => {
                const isSelected = strategy.id === selectedStrategyId;
                return (
                  <div
                    key={strategy.id}
                    className={`flex flex-col justify-between rounded-xl border p-6 transition-colors ${
                      isSelected
                        ? 'border-[#111816] bg-white'
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#111816]">
                            {strategy.name}
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-stone-500">
                            {strategy.subtitle}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold ${
                            strategy.metrics.validationPassed
                              ? 'text-[#15803D]'
                              : 'text-[#B45309]'
                          }`}
                        >
                          {strategy.metrics.validationPassed ? 'VALID' : 'REVIEW'}
                        </span>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-stone-600">
                        {strategy.description}
                      </p>

                      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 text-xs">
                        <div>
                          <dt className="text-stone-500">Rows retained</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#111816] tabular-nums">
                            {strategy.metrics.rowsRetained} / {strategy.metrics.totalRows}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-500">Modifications</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#111816] tabular-nums">
                            {strategy.metrics.modificationCount}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-500">Category consistency</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#111816] tabular-nums">
                            {strategy.metrics.categoryConsistencyPct}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-stone-500">Flagged records</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#111816] tabular-nums">
                            {strategy.flaggedRecords.length}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 border-t border-stone-100 pt-3 text-xs">
                        <span className="text-stone-500">Output SHA-256: </span>
                        <span
                          title={strategy.metrics.outputHash}
                          className="font-mono text-stone-800"
                        >
                          {shortHash(strategy.metrics.outputHash)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedStrategyId(strategy.id)}
                      className={`mt-5 w-full rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#111816] text-white'
                          : 'border border-stone-300 bg-[#FAFAF8] text-[#111816] hover:bg-stone-100'
                      }`}
                    >
                      {isSelected ? 'Selected for Inspection & Export' : `Select ${strategy.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Real Archil SDK Persistence & Branching Evidence Panel */}
            <div className="mt-8 rounded-xl border border-stone-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#111816]">
                      Archil Platform Execution Evidence
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-stone-600">
                    Target disk:{' '}
                    <span className="font-mono font-semibold text-[#111816]">
                      {archilReport?.diskName || archilStatus?.diskName || 'proofpatch'}
                    </span>{' '}
                    (
                    <span data-testid="archil-disk-id" className="font-mono text-[#111816]">
                      {archilReport?.diskId || archilStatus?.diskId || 'dsk-00000000002bd87b'}
                    </span>
                    ) · Branch:{' '}
                    <span className="font-mono text-[#111816]">
                      {archilReport?.branch || archilStatus?.branch || 'main'}
                    </span>{' '}
                    · Region:{' '}
                    <span className="font-mono text-[#111816]">
                      {archilReport?.region || archilStatus?.region || 'aws-us-east-1'}
                    </span>{' '}
                    · SDK: <span className="font-mono">{archilStatus?.sdkPackage || 'disk@1.21.1'}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleArchilPersistenceTest()}
                  disabled={isTestingArchil}
                  className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-[#FAFAF8] px-4 py-2 text-xs font-semibold text-[#111816] transition-colors hover:bg-stone-100 disabled:opacity-60 cursor-pointer"
                >
                  <GitBranch className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                  <span>
                    {isTestingArchil ? 'Running Write + Read Test...' : 'Run Archil Write + Read Test'}
                  </span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="archil-disk-id"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Pinned Existing Archil Disk ID (never creates another disk)
                  </label>
                  <input
                    id="archil-disk-id"
                    type="text"
                    value={diskIdInput}
                    onChange={(e) => setDiskIdInput(e.target.value)}
                    placeholder="dsk-00000000002bd87b"
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="archil-checkpoint"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Optional Committed Checkpoint Name (for disk.createBranch)
                  </label>
                  <input
                    id="archil-checkpoint"
                    type="text"
                    value={checkpointInput}
                    onChange={(e) => setCheckpointInput(e.target.value)}
                    placeholder="e.g. seed-checkpoint (optional)"
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                  />
                </div>
              </div>

              {(archilReport?.writeExecution || archilReport?.readExecution) && (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {archilReport.writeExecution && (
                    <div className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4 text-xs">
                      <p className="font-semibold text-[#15803D]">
                        Execution 1 · Genuine Write Confirmed
                      </p>
                      <dl className="mt-2 space-y-1 font-mono text-[11px] text-stone-700">
                        <div>
                          <dt className="inline text-stone-500">Path: </dt>
                          <dd className="inline break-all text-[#111816]">
                            {archilReport.writeExecution.key}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-stone-500">Size: </dt>
                          <dd className="inline tabular-nums">
                            {archilReport.writeExecution.byteLength} bytes
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-stone-500">SHA-256: </dt>
                          <dd className="inline break-all">{archilReport.writeExecution.sha256}</dd>
                        </div>
                      </dl>
                    </div>
                  )}
                  {archilReport.readExecution && (
                    <div className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4 text-xs">
                      <p
                        className={`font-semibold ${
                          archilReport.readExecution.verified ? 'text-[#15803D]' : 'text-[#C83E2B]'
                        }`}
                      >
                        Execution 2 · Separate Read{' '}
                        {archilReport.readExecution.verified ? 'Verified' : 'Mismatch'}
                      </p>
                      <dl className="mt-2 space-y-1 font-mono text-[11px] text-stone-700">
                        <div>
                          <dt className="inline text-stone-500">Path: </dt>
                          <dd className="inline break-all text-[#111816]">
                            {archilReport.readExecution.key}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-stone-500">Read bytes: </dt>
                          <dd className="inline tabular-nums">
                            {archilReport.readExecution.byteLength} bytes
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-stone-500">SHA-256: </dt>
                          <dd className="inline break-all">{archilReport.readExecution.sha256}</dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4 text-xs leading-relaxed text-stone-700">
                  <p className="font-semibold text-[#111816]">Verified SDK Operations &amp; Honest Branch Scope</p>
                  <p className="mt-1.5 text-stone-600">
                    {archilReport?.branchSupport ||
                      archilStatus?.branchingNote ||
                      'disk.createBranch({ name, fromCheckpoint }) creates isolated branches from a committed checkpoint.'}
                  </p>
                  <p className="mt-2 font-medium text-stone-700">
                    Note: Separate Archil branches isolate writes between repair experiments for comparison, and do not provide a security boundary.
                  </p>
                </div>

                <div
                  data-testid="archil-events-log"
                  className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4 text-xs"
                >
                  <p className="font-semibold text-[#111816]">Latest Archil Operation Log</p>
                  {archilReport && archilReport.events.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {archilReport.events.map((ev, idx) => (
                        <li key={idx} className="flex items-start gap-2 font-mono text-[11px]">
                          <span
                            className={`shrink-0 font-semibold ${
                              ev.status === 'OK'
                                ? 'text-[#15803D]'
                                : ev.status === 'ERROR'
                                ? 'text-[#C83E2B]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            [{ev.status}]
                          </span>
                          <span className="text-stone-700">
                            <strong className="text-[#111816]">{ev.step}:</strong> {ev.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-stone-500">
                      Click Run Archil Persistence Test or Run 3 Parallel Strategies to record live SDK calls.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Stage 3: Comparison Engine */}
      {runResult && (
        <section id="comparison" className="scroll-mt-20 border-t border-stone-200/80 bg-white">
          <div className="mx-auto max-w-[1200px] px-6 py-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-stone-500">
                Stage 3 · Evidence-Based Comparison Engine
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111816] sm:text-3xl">
                Measured outcomes across every branch
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Real counts and cryptographic hashes from each strategy output—showing actual
                trade-offs between row preservation, schema consistency, and unresolved ambiguity.
              </p>
            </div>

            <div className="mt-7 overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-stone-200 bg-[#FAFAF8] text-stone-700">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Measured Metric</th>
                    <th className="px-4 py-3 font-semibold">Original Baseline</th>
                    {runResult.strategies.map((s) => (
                      <th key={s.id} className="px-4 py-3 font-semibold">
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white font-mono">
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">Rows retained</td>
                    <td className="px-4 py-3 tabular-nums">{runResult.originalMetrics.rowsRetained}</td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.rowsRetained}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Rows removed (with reasons)
                    </td>
                    <td className="px-4 py-3 tabular-nums">0</td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3">
                        <span className="tabular-nums">{s.metrics.rowsRemovedCount}</span>
                        {s.metrics.removedRows.length > 0 && (
                          <span className="mt-1 block font-sans text-[11px] text-stone-500">
                            {s.metrics.removedRows
                              .map((r) => `Row ${r.rowIndex} (${r.orderId}): ${r.reason}`)
                              .join('; ')}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Missing-value counts
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {runResult.originalMetrics.missingValueCount}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.missingValueCount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Invalid-format counts
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {runResult.originalMetrics.invalidFormatCount}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.invalidFormatCount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Category consistency
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {runResult.originalMetrics.categoryConsistencyPct}%
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.categoryConsistencyPct}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Ambiguous records
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {runResult.originalMetrics.ambiguousRecordCount}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.ambiguousRecordCount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">Modifications</td>
                    <td className="px-4 py-3 tabular-nums">0</td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 tabular-nums">
                        {s.metrics.modificationCount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Validation pass / fail
                    </td>
                    <td className="px-4 py-3 text-[#C83E2B]">
                      {runResult.originalMetrics.validationPassed ? 'PASS' : 'FAIL'}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td
                        key={s.id}
                        className={`px-4 py-3 font-semibold ${
                          s.metrics.validationPassed ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {s.metrics.validationPassed ? 'PASS' : 'FAIL (human review required)'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Original data SHA-256
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {shortHash(runResult.originalMetrics.originalHash)}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 text-stone-600">
                        {shortHash(s.metrics.originalHash)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-sans font-medium text-[#111816]">
                      Output data SHA-256
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {shortHash(runResult.originalMetrics.outputHash)}
                    </td>
                    {runResult.strategies.map((s) => (
                      <td key={s.id} className="px-4 py-3 text-[#111816]">
                        {shortHash(s.metrics.outputHash)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-5 rounded-xl border border-stone-200 bg-[#FAFAF8] p-5">
              <h3 className="font-display text-base font-bold text-[#111816]">
                Explicit Strategy Trade-Offs (No Artificial Ranking)
              </h3>
              <ul className="mt-2.5 space-y-2 text-sm text-stone-700">
                {runResult.tradeoffSummary.map((line, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Stage 4: Human Selection, Final Validation & Audit Export */}
      {runResult && selectedStrategy && (
        <section id="selection" className="scroll-mt-20 border-t border-stone-200/80 bg-[#FAFAF8]">
          <div className="mx-auto max-w-[1200px] px-6 py-12">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-stone-500">
                  Stage 4 · Human Decision, Diff Inspection &amp; Reproducible Audit
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111816] sm:text-3xl">
                  Selected: {selectedStrategy.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111816] px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download Repaired CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdownAudit}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#111816] hover:bg-stone-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Audit Report (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJsonAudit}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#111816] hover:bg-stone-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Audit Report (.json)</span>
                </button>
              </div>
            </div>

            {/* Final Validation Status Box */}
            <div className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-start gap-3">
                {selectedStrategy.metrics.validationPassed ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
                )}
                <div>
                  <p className="font-display text-base font-bold text-[#111816]">
                    Final Validation:{' '}
                    {selectedStrategy.metrics.validationPassed
                      ? 'Passed all automated schema checks'
                      : 'Flagged remaining issues requiring human review'}
                  </p>
                  {selectedStrategy.metrics.validationIssues.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs font-mono text-stone-600">
                      {selectedStrategy.metrics.validationIssues.map((issue, idx) => (
                        <li key={idx}>• {issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Inspector Tabs */}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setInspectorTab('diffs')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                  inspectorTab === 'diffs'
                    ? 'bg-[#111816] text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                Cell-by-Cell Diffs ({selectedStrategy.diffs.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('flagged')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                  inspectorTab === 'flagged'
                    ? 'bg-[#111816] text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                Flagged for Human Review ({selectedStrategy.flaggedRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('preview')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                  inspectorTab === 'preview'
                    ? 'bg-[#111816] text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                Repaired CSV Preview ({selectedStrategy.records.length} rows)
              </button>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200 bg-white">
              {inspectorTab === 'diffs' && (
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-stone-200 bg-[#FAFAF8] text-stone-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Row</th>
                      <th className="px-4 py-2.5 font-semibold">Order ID</th>
                      <th className="px-4 py-2.5 font-semibold">Column</th>
                      <th className="px-4 py-2.5 font-semibold">Before</th>
                      <th className="px-4 py-2.5 font-semibold">After</th>
                      <th className="px-4 py-2.5 font-semibold">Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-mono">
                    {selectedStrategy.diffs.map((d, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 text-stone-500 tabular-nums whitespace-nowrap">
                          {d.rowIndex}
                        </td>
                        <td className="px-4 py-2.5 text-[#111816] whitespace-nowrap">
                          {d.orderId}
                        </td>
                        <td className="px-4 py-2.5 text-stone-700 whitespace-nowrap">{d.column}</td>
                        <td className="px-4 py-2.5 text-[#C83E2B] whitespace-pre-wrap break-words max-w-[220px]">
                          {d.before}
                        </td>
                        <td className="px-4 py-2.5 text-[#15803D] whitespace-pre-wrap break-words max-w-[260px]">
                          {d.after}
                        </td>
                        <td className="px-4 py-2.5 font-sans text-stone-600 whitespace-normal">
                          {d.rule}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'flagged' && (
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-stone-200 bg-[#FAFAF8] text-stone-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Row</th>
                      <th className="px-4 py-2.5 font-semibold">Order ID</th>
                      <th className="px-4 py-2.5 font-semibold">Why Human Decision Is Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {selectedStrategy.flaggedRecords.map((f, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-mono text-stone-500 tabular-nums">
                          {f.rowIndex}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#111816]">
                          {f.orderId}
                        </td>
                        <td className="px-4 py-2.5 text-stone-700">{f.reasons.join('; ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'preview' && (
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-stone-200 bg-[#FAFAF8] text-stone-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">#</th>
                      <th className="px-3 py-2.5 font-semibold">order_id</th>
                      <th className="px-3 py-2.5 font-semibold">customer_email</th>
                      <th className="px-3 py-2.5 font-semibold">order_date</th>
                      <th className="px-3 py-2.5 font-semibold">category</th>
                      <th className="px-3 py-2.5 font-semibold">order_total</th>
                      <th className="px-3 py-2.5 font-semibold">quantity</th>
                      <th className="px-3 py-2.5 font-semibold">status</th>
                      {selectedStrategy.id === 'investigative' && (
                        <>
                          <th className="px-3 py-2.5 font-semibold">review_flag</th>
                          <th className="px-3 py-2.5 font-semibold">review_reason</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-mono">
                    {selectedStrategy.records.map((rec) => (
                      <tr key={rec.rowIndex}>
                        <td className="px-3 py-2 text-stone-400 tabular-nums">{rec.rowIndex}</td>
                        <td className="px-3 py-2 text-[#111816]">{rec.order_id}</td>
                        <td className="px-3 py-2 text-stone-700">{rec.customer_email}</td>
                        <td className="px-3 py-2 text-stone-700">{rec.order_date}</td>
                        <td className="px-3 py-2 text-stone-700">{rec.category}</td>
                        <td className="px-3 py-2 text-stone-700 tabular-nums">
                          {rec.order_total || <span className="text-[#C83E2B]">(missing)</span>}
                        </td>
                        <td className="px-3 py-2 text-stone-700 tabular-nums">{rec.quantity}</td>
                        <td className="px-3 py-2 text-stone-700">{rec.status}</td>
                        {selectedStrategy.id === 'investigative' && (
                          <>
                            <td
                              className={`px-3 py-2 font-semibold ${
                                rec.review_flag === 'CLEAN'
                                  ? 'text-[#15803D]'
                                  : 'text-[#B45309]'
                              }`}
                            >
                              {rec.review_flag}
                            </td>
                            <td className="px-3 py-2 font-sans text-stone-600">
                              {rec.review_reason || '—'}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
