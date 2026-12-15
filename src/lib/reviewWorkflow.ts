import {
  CANONICAL_CATEGORIES,
  serializeRecordsToCsv,
  sha256Hex,
  type CellDiff,
  type OrderRecord,
  type ProofPatchRunResult,
  type StrategyResult,
} from './proofpatch';

export type DiffDecision = 'approved' | 'rejected';

export interface ApprovedExecutionSummary {
  strategyId: StrategyResult['id'];
  records: OrderRecord[];
  csvOutput: string;
  outputHash: string;
  approvedDiffCount: number;
  rejectedDiffCount: number;
  removedRowsApplied: boolean;
  validationPassed: boolean;
  validationIssues: string[];
  executedAt: string;
}

const VALID_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);
const CANONICAL_CATEGORY_SET = new Set<string>(CANONICAL_CATEGORIES);

export function getDiffKey(diff: CellDiff, index: number): string {
  return `${diff.rowIndex}:${diff.column}:${index}`;
}

export function buildInitialDecisions(strategy: StrategyResult): Record<string, DiffDecision> {
  const map: Record<string, DiffDecision> = {};
  strategy.diffs.forEach((diff, index) => {
    // Investigative review_flag annotations are informational flags; mark approved by default so user can toggle any cell change
    map[getDiffKey(diff, index)] = 'approved';
  });
  return map;
}

export function validateOrderRecords(records: OrderRecord[]): {
  validationPassed: boolean;
  validationIssues: string[];
} {
  let missingValueCount = 0;
  let invalidFormatCount = 0;
  let canonicalMatches = 0;

  const byOrderId = new Map<string, OrderRecord[]>();
  for (const r of records) {
    const idKey = r.order_id.trim();
    const list = byOrderId.get(idKey) || [];
    list.push(r);
    byOrderId.set(idKey, list);
  }

  let exactDupCount = 0;
  let conflictingDupCount = 0;
  for (const [, group] of byOrderId) {
    if (group.length > 1) {
      const signatures = new Set(
        group.map((g) =>
          [
            g.customer_email,
            g.order_date,
            g.category,
            g.order_total,
            g.quantity,
            g.status,
          ].join('|')
        )
      );
      if (signatures.size === 1) {
        exactDupCount += group.length - 1;
      } else {
        conflictingDupCount += group.length;
      }
    }
  }

  for (const r of records) {
    const fields = [
      r.order_id,
      r.customer_email,
      r.order_date,
      r.category,
      r.order_total,
      r.quantity,
      r.status,
    ];
    for (const val of fields) {
      if (val.trim() === '') missingValueCount++;
    }
    if (r.customer_email.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.customer_email)) {
      invalidFormatCount++;
    }
    if (r.order_date.trim() !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(r.order_date)) {
      invalidFormatCount++;
    }
    if (r.order_total.trim() !== '' && !/^\d+\.\d{2}$/.test(r.order_total)) {
      invalidFormatCount++;
    }
    if (r.quantity.trim() !== '' && !/^[1-9]\d*$/.test(r.quantity)) {
      invalidFormatCount++;
    }
    if (r.status.trim() !== '' && !VALID_STATUSES.has(r.status)) {
      invalidFormatCount++;
    }
    if (CANONICAL_CATEGORY_SET.has(r.category)) {
      canonicalMatches++;
    }
  }

  const issues: string[] = [];
  if (missingValueCount > 0) issues.push(`${missingValueCount} missing field value(s)`);
  if (invalidFormatCount > 0) issues.push(`${invalidFormatCount} invalid format field(s)`);
  if (exactDupCount > 0) issues.push(`${exactDupCount} exact duplicate row(s)`);
  if (conflictingDupCount > 0) {
    issues.push(`${conflictingDupCount} conflicting duplicate row(s) requiring human decision`);
  }
  const categoryConsistencyPct =
    records.length === 0 ? 100 : Math.round((canonicalMatches / records.length) * 100);
  if (categoryConsistencyPct < 100) {
    issues.push(`Category consistency is ${categoryConsistencyPct}% (expected 100%)`);
  }

  return {
    validationPassed: issues.length === 0,
    validationIssues: issues,
  };
}

export async function executeApprovedChanges(
  run: ProofPatchRunResult,
  strategy: StrategyResult,
  decisions: Record<string, DiffDecision>,
  applyExactDeduplication: boolean
): Promise<ApprovedExecutionSummary> {
  const rowMap = new Map<number, OrderRecord>();
  for (const orig of run.originalRecords) {
    rowMap.set(orig.rowIndex, { ...orig });
  }

  let approvedDiffCount = 0;
  let rejectedDiffCount = 0;

  strategy.diffs.forEach((diff, index) => {
    const decision = decisions[getDiffKey(diff, index)] ?? 'approved';
    const target = rowMap.get(diff.rowIndex);
    if (!target) return;

    if (decision === 'approved') {
      approvedDiffCount++;
      if (diff.column === 'review_flag') {
        const stratRec = strategy.records.find((r) => r.rowIndex === diff.rowIndex);
        if (stratRec) {
          target.review_flag = stratRec.review_flag;
          target.review_reason = stratRec.review_reason;
        }
      } else if (
        diff.column === 'order_id' ||
        diff.column === 'customer_email' ||
        diff.column === 'order_date' ||
        diff.column === 'category' ||
        diff.column === 'order_total' ||
        diff.column === 'quantity' ||
        diff.column === 'status'
      ) {
        target[diff.column] = diff.after;
      }
    } else {
      rejectedDiffCount++;
    }
  });

  if (strategy.id === 'investigative') {
    for (const stratRec of strategy.records) {
      const target = rowMap.get(stratRec.rowIndex);
      if (target && !target.review_flag && stratRec.review_flag === 'CLEAN') {
        target.review_flag = 'CLEAN';
        target.review_reason = '';
      }
    }
  }

  let nextRecords = Array.from(rowMap.values());
  let removedRowsApplied = false;

  if (strategy.id === 'standard' && applyExactDeduplication && strategy.metrics.removedRows.length > 0) {
    const removedSet = new Set(strategy.metrics.removedRows.map((r) => r.rowIndex));
    nextRecords = nextRecords.filter((r) => !removedSet.has(r.rowIndex));
    removedRowsApplied = true;
  }

  const csvOutput = serializeRecordsToCsv(nextRecords, strategy.id === 'investigative');
  const outputHash = await sha256Hex(csvOutput);
  const validation = validateOrderRecords(nextRecords);

  return {
    strategyId: strategy.id,
    records: nextRecords,
    csvOutput,
    outputHash,
    approvedDiffCount,
    rejectedDiffCount,
    removedRowsApplied,
    validationPassed: validation.validationPassed,
    validationIssues: validation.validationIssues,
    executedAt: new Date().toISOString(),
  };
}
