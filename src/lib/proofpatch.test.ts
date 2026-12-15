import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditReportMarkdown,
  MESSY_CUSTOMER_ORDERS_CSV,
  runProofPatchStrategies,
  sha256Hex,
} from './proofpatch';

test('runProofPatchStrategies keeps identical original SHA-256 across all three strategies', async () => {
  const result = await runProofPatchStrategies(MESSY_CUSTOMER_ORDERS_CSV, 'orders.csv');

  assert.equal(result.originalRecords.length, 13);
  assert.equal(result.strategies.length, 3);

  const [conservative, standard, investigative] = result.strategies;

  // All share identical original hash
  assert.equal(conservative.metrics.originalHash, result.originalMetrics.originalHash);
  assert.equal(standard.metrics.originalHash, result.originalMetrics.originalHash);
  assert.equal(investigative.metrics.originalHash, result.originalMetrics.originalHash);

  // Conservative retains all 13 rows and leaves exact duplicate + categories untouched
  assert.equal(conservative.metrics.rowsRetained, 13);
  assert.equal(conservative.metrics.rowsRemovedCount, 0);
  assert.ok(conservative.metrics.modificationCount > 0);
  assert.equal(
    await sha256Hex(conservative.csvOutput),
    conservative.metrics.outputHash
  );

  // Standard removes the 1 exact duplicate of ORD-1002 and raises category consistency
  assert.equal(standard.metrics.rowsRetained, 12);
  assert.equal(standard.metrics.rowsRemovedCount, 1);
  assert.equal(standard.metrics.removedRows[0].orderId, 'ORD-1002');
  assert.ok(
    standard.metrics.categoryConsistencyPct > conservative.metrics.categoryConsistencyPct
  );

  // Investigative retains all 13 rows and flags uncertain/conflicting rows without dropping
  assert.equal(investigative.metrics.rowsRetained, 13);
  assert.equal(investigative.metrics.rowsRemovedCount, 0);
  assert.ok(investigative.flaggedRecords.length >= 5);
  assert.match(investigative.csvOutput, /NEEDS_REVIEW/);
});

test('buildAuditReportMarkdown emits verifiable hashes and real modification counts', async () => {
  const result = await runProofPatchStrategies(MESSY_CUSTOMER_ORDERS_CSV, 'orders.csv');
  const standard = result.strategies[1];
  const md = buildAuditReportMarkdown(result, standard, {
    mode: 'local-only',
    branchSupport: 'Single-workspace local fallback (ARCHIL_API_KEY not set)',
    events: [
      {
        step: 'Archil Credentials Check',
        status: 'SKIPPED',
        detail: 'ARCHIL_API_KEY not configured in server environment.',
      },
    ],
  });

  assert.match(md, new RegExp(standard.metrics.originalHash));
  assert.match(md, new RegExp(standard.metrics.outputHash));
  assert.match(md, /ORD-1002/);
  assert.match(md, /Archil Credentials Check/);
});
