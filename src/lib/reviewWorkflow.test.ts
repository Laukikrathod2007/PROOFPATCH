import assert from 'node:assert/strict';
import test from 'node:test';
import { MESSY_CUSTOMER_ORDERS_CSV, runProofPatchStrategies } from './proofpatch';
import {
  buildInitialDecisions,
  executeApprovedChanges,
  getDiffKey,
} from './reviewWorkflow';

test('executeApprovedChanges preserves strategy output when all diffs are approved', async () => {
  const run = await runProofPatchStrategies(MESSY_CUSTOMER_ORDERS_CSV, 'customer_orders.csv');
  const standard = run.strategies.find((s) => s.id === 'standard')!;
  const decisions = buildInitialDecisions(standard);

  const executed = await executeApprovedChanges(run, standard, decisions, true);
  assert.equal(executed.outputHash, standard.metrics.outputHash);
  assert.equal(executed.records.length, 12);
  assert.equal(executed.rejectedDiffCount, 0);
  assert.equal(executed.validationPassed, false);
});

test('executeApprovedChanges excludes rejected cell diffs and recomputes real SHA-256', async () => {
  const run = await runProofPatchStrategies(MESSY_CUSTOMER_ORDERS_CSV, 'customer_orders.csv');
  const standard = run.strategies.find((s) => s.id === 'standard')!;
  const decisions = buildInitialDecisions(standard);

  const firstCategoryIdx = standard.diffs.findIndex((d) => d.column === 'category');
  assert.ok(firstCategoryIdx >= 0);
  decisions[getDiffKey(standard.diffs[firstCategoryIdx], firstCategoryIdx)] = 'rejected';

  const executed = await executeApprovedChanges(run, standard, decisions, true);
  assert.notEqual(executed.outputHash, standard.metrics.outputHash);
  assert.equal(executed.rejectedDiffCount, 1);
  assert.equal(executed.validationPassed, false);
});
