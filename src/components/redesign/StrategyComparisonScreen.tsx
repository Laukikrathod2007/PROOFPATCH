import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, X } from 'lucide-react';
import type { ProofPatchRunResult, StrategyId, StrategyResult } from '../../lib/proofpatch';
import type { WorkspaceViewId } from './AppShell';
import { shortHash } from './utils';

interface StrategyComparisonScreenProps {
  runResult: ProofPatchRunResult | null;
  selectedStrategyId: StrategyId;
  onSelectStrategy: (id: StrategyId) => void;
  onNavigate: (view: WorkspaceViewId) => void;
}

export function StrategyComparisonScreen({
  runResult,
  selectedStrategyId,
  onSelectStrategy,
  onNavigate,
}: StrategyComparisonScreenProps) {
  const [inspectedStrategy, setInspectedStrategy] = useState<StrategyResult | null>(null);

  if (!runResult) {
    return (
      <div className="rounded-md border border-[#DFE1DC] bg-white p-8 text-center">
        <p className="text-[16px] font-semibold text-[#171B22]">No repair run loaded yet</p>
        <p className="mt-1 text-[14px] text-[#515966]">
          Load a dataset and run the three strategies from Repair Lab to inspect comparison metrics.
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

  const allRemovedRows = runResult.strategies.flatMap((s) =>
    s.metrics.removedRows.map((r) => ({ ...r, strategyName: s.name }))
  );

  const handleOpenInReview = (id: StrategyId) => {
    onSelectStrategy(id);
    onNavigate('review');
  };

  return (
    <div className="space-y-8">
      <section className="border-b border-[#DFE1DC] pb-5">
        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-[#515966]">
          Parallel Strategy Evaluation
        </p>
        <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.02em] text-[#171B22] sm:text-[30px]">
          Strategy Comparison
        </h1>
        <p className="mt-2 max-w-[70ch] text-[15px] leading-[1.6] text-[#515966]">
          Each strategy executes independently against the same SHA-256 baseline (
          <code className="font-mono text-[13px] text-[#171B22]">
            {shortHash(runResult.originalMetrics.originalHash, 10, 6)}
          </code>
          ). Trade-offs are measured directly from resulting records without synthetic rankings.
        </p>
      </section>

      {/* Editorial Comparison Table */}
      <section className="rounded-md border border-[#DFE1DC] bg-white">
        <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold text-[#171B22]">
            Pipeline Outcome Matrix
          </h2>
          <span className="font-mono text-[12px] text-[#515966]">
            Baseline: {runResult.originalMetrics.totalRows} rows ·{' '}
            {runResult.originalMetrics.categoryConsistencyPct}% category consistency
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#DFE1DC] bg-[#F7F7F4] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                <th className="px-5 py-3">Strategy</th>
                <th className="px-4 py-3">Philosophy</th>
                <th className="px-4 py-3 text-right">Rows retained</th>
                <th className="px-4 py-3 text-right">Modifications</th>
                <th className="px-4 py-3 text-right">Category consistency</th>
                <th className="px-4 py-3 text-right">Flagged records</th>
                <th className="px-4 py-3">Output hash</th>
                <th className="px-5 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1DC] text-[14px]">
              {runResult.strategies.map((strat) => {
                const isSelected = strat.id === selectedStrategyId;
                const isInspected = inspectedStrategy?.id === strat.id;
                return (
                  <tr
                    key={strat.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#F4F7FE]/70' : 'hover:bg-[#F7F7F4]'
                    }`}
                  >
                    <td className="px-5 py-4 align-top min-w-[180px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="whitespace-nowrap font-semibold text-[#171B22]">
                          {strat.name}
                        </span>
                        {isSelected && (
                          <span className="rounded border border-[#3159C9]/30 bg-[#EEF2FC] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#3159C9]">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#515966]">
                        {strat.metrics.validationPassed ? 'Validation PASS' : 'Needs human review'}
                      </p>
                    </td>
                    <td className="px-4 py-4 align-top text-[13px] text-[#515966] max-w-[240px]">
                      {strat.subtitle}
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono tabular-nums text-[#171B22]">
                      <span>{strat.metrics.rowsRetained}/{strat.metrics.totalRows}</span>
                      <div className="mt-1.5 ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-[#EFEEE9]">
                        <div
                          className="h-full rounded-full bg-[#327B68] transition-all duration-300"
                          style={{
                            width: `${strat.metrics.totalRows ? Math.round((strat.metrics.rowsRetained / strat.metrics.totalRows) * 100) : 100}%`,
                          }}
                        />
                      </div>
                      {strat.metrics.rowsRemovedCount > 0 && (
                        <span className="mt-1 block text-[11px] text-[#515966]">
                          (-{strat.metrics.rowsRemovedCount} removed)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono tabular-nums text-[#171B22]">
                      {strat.metrics.modificationCount}
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono tabular-nums text-[#171B22]">
                      <span>{strat.metrics.categoryConsistencyPct}%</span>
                      <div className="mt-1.5 ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-[#EFEEE9]">
                        <div
                          className="h-full rounded-full bg-[#3159C9] transition-all duration-300"
                          style={{ width: `${strat.metrics.categoryConsistencyPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono tabular-nums">
                      <span
                        className={
                          strat.flaggedRecords.length > 0
                            ? 'font-semibold text-[#92400E]'
                            : 'text-[#166534]'
                        }
                      >
                        {strat.flaggedRecords.length}
                      </span>
                    </td>
                    <td className="px-4 py-4 align-top font-mono text-[12px] text-[#515966]">
                      {shortHash(strat.metrics.outputHash, 8, 6)}
                    </td>
                    <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedStrategy((prev) =>
                              prev?.id === strat.id ? null : strat
                            )
                          }
                          aria-expanded={isInspected}
                          className="inline-flex items-center gap-1 rounded border border-[#DFE1DC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#515966]" aria-hidden="true" />
                          <span>{isInspected ? 'Close' : 'Inspect'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenInReview(strat.id)}
                          className="inline-flex items-center gap-1 rounded bg-[#3159C9] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#2647A8] cursor-pointer"
                        >
                          <span>Review</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Strategy Details Drawer */}
      <AnimatePresence>
        {inspectedStrategy && (
          <motion.section
            key={inspectedStrategy.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            aria-label={`Details for ${inspectedStrategy.name}`}
            className="rounded-md border border-[#3159C9]/40 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DFE1DC] pb-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#3159C9]">
                  Strategy Details
                </p>
                <h3 className="mt-1 text-[20px] font-semibold text-[#171B22]">
                  {inspectedStrategy.name} — {inspectedStrategy.subtitle}
                </h3>
                <p className="mt-1.5 max-w-[72ch] text-[14px] text-[#515966]">
                  {inspectedStrategy.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedStrategy(null)}
                aria-label="Close strategy details"
                className="rounded border border-[#DFE1DC] bg-[#F7F7F4] p-1.5 text-[#515966] hover:text-[#171B22] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h4 className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                  Sample Modifications ({inspectedStrategy.diffs.length} total)
                </h4>
                <ul className="mt-2.5 divide-y divide-[#DFE1DC] rounded border border-[#DFE1DC] bg-[#F7F7F4]">
                  {inspectedStrategy.diffs.slice(0, 5).map((d, idx) => (
                    <li
                      key={`${d.rowIndex}-${d.column}-${idx}`}
                      className="px-3.5 py-2.5 text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[12px]">
                        <span className="font-semibold text-[#171B22]">
                          Row {d.rowIndex} ({d.orderId}) · {d.column}
                        </span>
                        <span className="text-[#515966]">{d.certainty}</span>
                      </div>
                      <p className="mt-1 font-mono text-[12px] text-[#515966]">
                        <span className="line-through text-[#991B1B]">{d.before}</span>{' '}
                        <span aria-hidden="true">-&gt;</span>{' '}
                        <span className="font-medium text-[#166534]">{d.after}</span>
                      </p>
                    </li>
                  ))}
                  {inspectedStrategy.diffs.length === 0 && (
                    <li className="px-3.5 py-3 text-[13px] text-[#515966]">
                      No modifications in this strategy.
                    </li>
                  )}
                </ul>
              </div>

              <div>
                <h4 className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                  Flagged & Unresolved Records ({inspectedStrategy.flaggedRecords.length})
                </h4>
                <ul className="mt-2.5 divide-y divide-[#DFE1DC] rounded border border-[#DFE1DC] bg-[#F7F7F4]">
                  {inspectedStrategy.flaggedRecords.slice(0, 5).map((f) => (
                    <li key={f.rowIndex} className="px-3.5 py-2.5 text-[13px]">
                      <p className="font-mono text-[12px] font-semibold text-[#171B22]">
                        Row {f.rowIndex} ({f.orderId})
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#92400E]">
                        {f.reasons.join('; ')}
                      </p>
                    </li>
                  ))}
                  {inspectedStrategy.flaggedRecords.length === 0 && (
                    <li className="px-3.5 py-3 text-[13px] text-[#166534]">
                      Zero remaining flagged records.
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE1DC] pt-4">
              <p className="font-mono text-[12px] text-[#515966]">
                Output SHA-256: {inspectedStrategy.metrics.outputHash}
              </p>
              <button
                type="button"
                onClick={() => handleOpenInReview(inspectedStrategy.id)}
                className="inline-flex items-center gap-2 rounded-md bg-[#3159C9] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#2647A8] cursor-pointer"
              >
                <span>Open in Review & Export</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Measurable Trade-offs & Removed Rows */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold text-[#171B22]">
            Measurable Trade-offs
          </h2>
          <p className="mt-1 text-[13px] text-[#515966]">
            Direct comparison of information preservation versus normalization depth
          </p>
          <ul className="mt-4 space-y-3 text-[14px] leading-relaxed text-[#171B22]">
            {runResult.tradeoffSummary.map((line, i) => (
              <li
                key={i}
                className="rounded border border-[#DFE1DC] bg-[#F7F7F4] px-4 py-3"
              >
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold text-[#171B22]">
            Rows Removed & Reasons
          </h2>
          <p className="mt-1 text-[13px] text-[#515966]">
            Every dropped row is logged with its exact row index and justification
          </p>
          {allRemovedRows.length === 0 ? (
            <p className="mt-4 rounded border border-[#DFE1DC] bg-[#F7F7F4] px-4 py-3 text-[14px] text-[#515966]">
              No rows were removed by any strategy on this dataset.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#DFE1DC] rounded border border-[#DFE1DC] bg-[#F7F7F4]">
              {allRemovedRows.map((item) => (
                <li
                  key={`${item.strategyName}-${item.rowIndex}`}
                  className="px-4 py-3 text-[14px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold text-[#171B22]">
                      Row {item.rowIndex} ({item.orderId})
                    </span>
                    <span className="font-mono text-[12px] text-[#327B68]">
                      {item.strategyName}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-[#515966]">{item.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
