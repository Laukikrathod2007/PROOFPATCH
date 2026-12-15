/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  MESSY_CUSTOMER_ORDERS_CSV,
  runProofPatchStrategies,
  type ProofPatchRunResult,
  type StrategyId,
} from './lib/proofpatch';
import type { ArchilExecutionReport, ArchilStatusSummary } from './lib/archilAdapter';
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
  const [isRunningStrategies, setIsRunningStrategies] = useState(false);
  const [isTestingArchil, setIsTestingArchil] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initializeDecisionsFromRun = useCallback((run: ProofPatchRunResult) => {
    const initial: Partial<Record<StrategyId, Record<string, DiffDecision>>> = {};
    for (const s of run.strategies) {
      initial[s.id] = buildInitialDecisions(s);
    }
    setDecisionsByStrategy(initial);
    setExecutedSummary(null);
    setValidationCheck(null);
  }, []);

  const executeRun = useCallback(
    async (csvText: string = datasetCsv, name: string = datasetName) => {
      setErrorMsg(null);
      setIsRunningStrategies(true);
      try {
        const res = await fetch('/api/proofpatch/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            datasetCsv: csvText,
            datasetName: name,
            fromCheckpoint: checkpointInput.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Failed to run parallel repair strategies.');
          return;
        }
        const run = data.run as ProofPatchRunResult;
        setRunResult(run);
        setArchilReport(data.archil as ArchilExecutionReport);
        initializeDecisionsFromRun(run);
      } catch {
        // Fallback to pure client deterministic execution if backend is unreachable
        try {
          const localRun = await runProofPatchStrategies(csvText, name);
          setRunResult(localRun);
          initializeDecisionsFromRun(localRun);
        } catch (localErr) {
          setErrorMsg(
            localErr instanceof Error ? localErr.message : 'Failed to parse CSV dataset.'
          );
        }
      } finally {
        setIsRunningStrategies(false);
      }
    },
    [checkpointInput, datasetCsv, datasetName, initializeDecisionsFromRun]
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
    try {
      const res = await fetch('/api/archil/persistence-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ datasetCsv }),
      });
      const report = (await res.json()) as ArchilExecutionReport;
      setArchilReport(report);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to reach Archil verification endpoint.'
      );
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
                errorMsg={errorMsg}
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
