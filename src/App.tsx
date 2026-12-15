/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  MESSY_CUSTOMER_ORDERS_CSV,
  runProofPatchStrategies,
  type ProofPatchRunResult,
  type StrategyId,
} from './lib/proofpatch';
import type { ArchilExecutionReport, ArchilStatusSummary } from './lib/archilAdapter';
import type { LiveEventStatus, LiveServerHealth, LiveStreamEvent } from './lib/liveStream';
import {
  buildInitialDecisions,
  executeApprovedChanges,
  validateOrderRecords,
  type ApprovedExecutionSummary,
  type DiffDecision,
} from './lib/reviewWorkflow';
import { AppShell, type WorkspaceViewId } from './components/redesign/AppShell';
import { RepairLabScreen } from './components/redesign/RepairLabScreen';
import { StrategyComparisonScreen } from './components/redesign/StrategyComparisonScreen';
import { ArchilEvidenceScreen } from './components/redesign/ArchilEvidenceScreen';
import { ReviewExportScreen } from './components/redesign/ReviewExportScreen';

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceViewId>('repair-lab');

  const [datasetName, setDatasetName] = useState('customer_orders.csv');
  const [datasetCsv, setDatasetCsv] = useState(MESSY_CUSTOMER_ORDERS_CSV);
  const [checkpointInput, setCheckpointInput] = useState('');

  const [runResult, setRunResult] = useState<ProofPatchRunResult | null>(null);
  const [selectedStrategyId, setSelectedStrategyId] = useState<StrategyId>('standard');

  const [decisionsByStrategy, setDecisionsByStrategy] = useState<
    Partial<Record<StrategyId, Record<string, DiffDecision>>>
  >({});
  const [applyExactDeduplication, setApplyExactDeduplication] = useState(true);
  const [executedSummary, setExecutedSummary] = useState<ApprovedExecutionSummary | null>(null);
  const [validationCheck, setValidationCheck] = useState<{
    validationPassed: boolean;
    validationIssues: string[];
  } | null>(null);

  const [archilStatus, setArchilStatus] = useState<ArchilStatusSummary | null>(null);
  const [archilReport, setArchilReport] = useState<ArchilExecutionReport | null>(null);
  const [liveEvents, setLiveEvents] = useState<LiveStreamEvent[]>([]);
  const [lastRunDurationMs, setLastRunDurationMs] = useState<number | null>(null);
  const [serverHealth, setServerHealth] = useState<LiveServerHealth | null>(null);

  const [isRunningStrategies, setIsRunningStrategies] = useState(false);
  const [isTestingArchil, setIsTestingArchil] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLiveEditing, setIsLiveEditing] = useState(false);
  const editTimerRef = useRef<number | null>(null);

  const initializeDecisionsFromRun = useCallback((run: ProofPatchRunResult) => {
    const initial: Partial<Record<StrategyId, Record<string, DiffDecision>>> = {};
    for (const s of run.strategies) {
      initial[s.id] = buildInitialDecisions(s);
    }
    setDecisionsByStrategy(initial);
    setExecutedSummary(null);
    setValidationCheck(null);
  }, []);

  // Poll /api/health every 15s for real server status & latency
  useEffect(() => {
    let cancelled = false;
    const checkHealth = async () => {
      const start = performance.now();
      try {
        const res = await fetch('/api/health');
        const latencyMs = Math.max(1, Math.round(performance.now() - start));
        if (!cancelled && res.ok) {
          const data = await res.json();
          setServerHealth({
            ok: Boolean(data.ok),
            latencyMs,
            archilConfigured: Boolean(data.archilConfigured),
            lastChecked: new Date().toISOString(),
          });
        }
      } catch {
        if (!cancelled) {
          setServerHealth({
            ok: false,
            latencyMs: 0,
            archilConfigured: false,
            lastChecked: new Date().toISOString(),
          });
        }
      }
    };
    void checkHealth();
    const interval = window.setInterval(() => void checkHealth(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const pushLiveEvent = useCallback((ev: Omit<LiveStreamEvent, 'id'>) => {
    setLiveEvents((prev) => [
      ...prev.slice(-24),
      { ...ev, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` },
    ]);
  }, []);

  const executeRun = useCallback(
    async (csvText: string = datasetCsv, name: string = datasetName) => {
      setErrorMsg(null);
      setIsRunningStrategies(true);
      setLiveEvents([]);
      setLastRunDurationMs(null);
      const tStart = performance.now();

      try {
        const res = await fetch('/api/proofpatch/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            datasetCsv: csvText,
            datasetName: name,
            fromCheckpoint: checkpointInput.trim() || undefined,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error('SSE stream unavailable');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let receivedComplete = false;

        const processBlock = (block: string) => {
          const lines = block.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) return;
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(dataLine) as Record<string, unknown>;
          } catch {
            return;
          }
          const timestamp =
            typeof payload.timestamp === 'string' ? payload.timestamp : new Date().toISOString();

          if (eventName === 'stage') {
            pushLiveEvent({
              kind: 'stage',
              label: String(payload.label ?? 'Stage'),
              status: (payload.status as LiveEventStatus) ?? 'ok',
              detail: String(payload.detail ?? ''),
              durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : undefined,
              timestamp,
            });
          } else if (eventName === 'strategy') {
            pushLiveEvent({
              kind: 'strategy',
              label: String(payload.name ?? payload.id ?? 'Strategy'),
              status: 'ok',
              detail: String(payload.detail ?? ''),
              timestamp,
            });
          } else if (eventName === 'archil_event') {
            pushLiveEvent({
              kind: 'archil_event',
              label: String(payload.step ?? 'Archil'),
              status: (payload.status as LiveEventStatus) ?? 'ok',
              detail: String(payload.detail ?? ''),
              timestamp,
            });
          } else if (eventName === 'complete') {
            receivedComplete = true;
            const run = payload.run as ProofPatchRunResult;
            const archil = payload.archil as ArchilExecutionReport;
            setRunResult(run);
            setArchilReport(archil);
            initializeDecisionsFromRun(run);
            const totalMs =
              typeof payload.totalMs === 'number'
                ? payload.totalMs
                : Math.round((performance.now() - tStart) * 10) / 10;
            setLastRunDurationMs(totalMs);
            pushLiveEvent({
              kind: 'complete',
              label: 'Parallel repair run complete',
              status: 'ok',
              detail: `Finished in ${totalMs} ms · Original SHA-256 ${run.originalMetrics.originalHash.slice(0, 12)}...`,
              durationMs: totalMs,
              timestamp,
            });
          } else if (eventName === 'error') {
            setErrorMsg(String(payload.error ?? 'Failed to parse CSV dataset.'));
            pushLiveEvent({
              kind: 'error',
              label: 'Run failed',
              status: 'error',
              detail: String(payload.error ?? 'Unknown error'),
              timestamp,
            });
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';
          for (const part of parts) {
            if (part.trim()) processBlock(part);
          }
        }
        if (buffer.trim()) processBlock(buffer);

        if (!receivedComplete && !errorMsg) {
          // Graceful fallback if stream ended early without complete
          const localRun = await runProofPatchStrategies(csvText, name);
          setRunResult(localRun);
          initializeDecisionsFromRun(localRun);
        }
      } catch {
        // Fallback to pure client deterministic execution if backend is unreachable
        try {
          const localStart = performance.now();
          const localRun = await runProofPatchStrategies(csvText, name);
          const ms = Math.round((performance.now() - localStart) * 10) / 10;
          setRunResult(localRun);
          initializeDecisionsFromRun(localRun);
          setLastRunDurationMs(ms);
          pushLiveEvent({
            kind: 'complete',
            label: 'Local deterministic fallback complete',
            status: 'warn',
            detail: `Backend unreachable · Executed 3 strategies in browser in ${ms} ms`,
            durationMs: ms,
            timestamp: new Date().toISOString(),
          });
        } catch (localErr) {
          setErrorMsg(
            localErr instanceof Error ? localErr.message : 'Failed to parse CSV dataset.'
          );
        }
      } finally {
        setIsRunningStrategies(false);
      }
    },
    [checkpointInput, datasetCsv, datasetName, errorMsg, initializeDecisionsFromRun, pushLiveEvent]
  );

  // Instant debounced client-side re-computation when editing raw CSV live
  const handleLiveEditCsv = useCallback(
    (nextCsv: string) => {
      setDatasetCsv(nextCsv);
      setIsLiveEditing(true);
      if (editTimerRef.current) {
        window.clearTimeout(editTimerRef.current);
      }
      editTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            const t0 = performance.now();
            const liveRun = await runProofPatchStrategies(nextCsv, datasetName);
            const ms = Math.round((performance.now() - t0) * 10) / 10;
            setErrorMsg(null);
            setRunResult(liveRun);
            initializeDecisionsFromRun(liveRun);
            setLastRunDurationMs(ms);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Invalid CSV format.');
          } finally {
            setIsLiveEditing(false);
          }
        })();
      }, 280);
    },
    [datasetName, initializeDecisionsFromRun]
  );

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
    return () => {
      if (editTimerRef.current) window.clearTimeout(editTimerRef.current);
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadSample = async () => {
    setDatasetName('customer_orders.csv');
    setDatasetCsv(MESSY_CUSTOMER_ORDERS_CSV);
    await executeRun(MESSY_CUSTOMER_ORDERS_CSV, 'customer_orders.csv');
  };

  const handleUploadDataset = async (csvText: string, fileName: string) => {
    setDatasetName(fileName);
    setDatasetCsv(csvText);
    await executeRun(csvText, fileName);
  };

  const handleVerifyWriteAndRead = async () => {
    setErrorMsg(null);
    setIsTestingArchil(true);
    pushLiveEvent({
      kind: 'stage',
      label: 'Starting live Archil write + read-back verification',
      status: 'running',
      detail: 'Sending payload to /api/archil/persistence-test...',
      timestamp: new Date().toISOString(),
    });
    try {
      const t0 = performance.now();
      const res = await fetch('/api/archil/persistence-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ datasetCsv }),
      });
      const report = (await res.json()) as ArchilExecutionReport;
      const ms = Math.round((performance.now() - t0) * 10) / 10;
      setArchilReport(report);
      pushLiveEvent({
        kind: 'archil_event',
        label: report.connected ? 'Archil verification passed' : 'Archil verification notice',
        status: report.connected ? 'ok' : report.configured ? 'error' : 'unconfigured',
        detail: report.branchSupport,
        durationMs: ms,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reach Archil verification endpoint.';
      setErrorMsg(msg);
      pushLiveEvent({
        kind: 'error',
        label: 'Archil verification error',
        status: 'error',
        detail: msg,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsTestingArchil(false);
    }
  };

  const activeStrategy = useMemo(() => {
    if (!runResult) return null;
    return runResult.strategies.find((s) => s.id === selectedStrategyId) || runResult.strategies[0];
  }, [runResult, selectedStrategyId]);

  const activeDecisions = useMemo(() => {
    if (!activeStrategy) return {};
    return decisionsByStrategy[activeStrategy.id] ?? buildInitialDecisions(activeStrategy);
  }, [activeStrategy, decisionsByStrategy]);

  const handleSelectStrategy = (id: StrategyId) => {
    setSelectedStrategyId(id);
    setExecutedSummary(null);
    setValidationCheck(null);
  };

  const handleToggleDiffDecision = (diffKey: string, decision: DiffDecision) => {
    setDecisionsByStrategy((prev) => ({
      ...prev,
      [selectedStrategyId]: {
        ...(prev[selectedStrategyId] ?? activeDecisions),
        [diffKey]: decision,
      },
    }));
    setExecutedSummary(null);
    setValidationCheck(null);
  };

  const handleApproveAll = () => {
    if (!activeStrategy) return;
    setDecisionsByStrategy((prev) => ({
      ...prev,
      [activeStrategy.id]: buildInitialDecisions(activeStrategy),
    }));
    setExecutedSummary(null);
    setValidationCheck(null);
  };

  const handleResetDecisions = () => {
    handleApproveAll();
    setApplyExactDeduplication(true);
  };

  const handleExecuteApprovedChanges = async () => {
    if (!runResult || !activeStrategy) return;
    const summary = await executeApprovedChanges(
      runResult,
      activeStrategy,
      activeDecisions,
      applyExactDeduplication
    );
    setExecutedSummary(summary);
    setValidationCheck({
      validationPassed: summary.validationPassed,
      validationIssues: summary.validationIssues,
    });
  };

  const handleRunValidation = () => {
    if (!activeStrategy) return;
    const targetRecords = executedSummary ? executedSummary.records : activeStrategy.records;
    setValidationCheck(validateOrderRecords(targetRecords));
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeView={activeView}
        onSelectView={setActiveView}
        datasetName={datasetName}
        runResult={runResult}
        archilStatus={archilStatus}
        archilReport={archilReport}
        isRunningStrategies={isRunningStrategies}
        serverHealth={serverHealth}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {activeView === 'repair-lab' && (
              <RepairLabScreen
                datasetName={datasetName}
                datasetCsv={datasetCsv}
                runResult={runResult}
                archilReport={archilReport}
                isRunningStrategies={isRunningStrategies}
                isLiveEditing={isLiveEditing}
                liveEvents={liveEvents}
                lastRunDurationMs={lastRunDurationMs}
                errorMsg={errorMsg}
                onLiveEditCsv={handleLiveEditCsv}
                onRunStrategies={(csv, name) => executeRun(csv ?? datasetCsv, name ?? datasetName)}
                onLoadSample={handleLoadSample}
                onUploadDataset={handleUploadDataset}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'comparison' && (
              <StrategyComparisonScreen
                runResult={runResult}
                selectedStrategyId={selectedStrategyId}
                onSelectStrategy={handleSelectStrategy}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'archil' && (
              <ArchilEvidenceScreen
                archilStatus={archilStatus}
                archilReport={archilReport}
                checkpointInput={checkpointInput}
                onChangeCheckpointInput={setCheckpointInput}
                isTestingArchil={isTestingArchil}
                isRunningStrategies={isRunningStrategies}
                onVerifyWriteAndRead={handleVerifyWriteAndRead}
                onRerunStrategiesToArchil={() => executeRun(datasetCsv, datasetName)}
              />
            )}

            {activeView === 'review' && (
              <ReviewExportScreen
                datasetName={datasetName}
                runResult={runResult}
                selectedStrategyId={selectedStrategyId}
                onSelectStrategy={handleSelectStrategy}
                decisions={activeDecisions}
                onToggleDiffDecision={handleToggleDiffDecision}
                onApproveAll={handleApproveAll}
                onResetDecisions={handleResetDecisions}
                applyExactDeduplication={applyExactDeduplication}
                onToggleExactDeduplication={(next) => {
                  setApplyExactDeduplication(next);
                  setExecutedSummary(null);
                  setValidationCheck(null);
                }}
                executedSummary={executedSummary}
                validationCheck={validationCheck}
                onExecuteApprovedChanges={handleExecuteApprovedChanges}
                onRunValidation={handleRunValidation}
                archilStatus={archilStatus}
                archilReport={archilReport}
                onNavigate={setActiveView}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </MotionConfig>
  );
}
