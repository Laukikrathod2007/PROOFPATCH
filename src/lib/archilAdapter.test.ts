import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getArchilStatusSummary,
  PINNED_ARCHIL_BRANCH,
  PINNED_ARCHIL_DISK_ID,
  PINNED_ARCHIL_DISK_NAME,
  PINNED_ARCHIL_REGION,
  runArchilPersistenceTest,
} from './archilAdapter';

test('getArchilStatusSummary pins strictly to existing proofpatch disk without creating a new disk', () => {
  const status = getArchilStatusSummary();
  assert.equal(status.diskId, PINNED_ARCHIL_DISK_ID);
  assert.equal(status.diskId, 'dsk-00000000002bd87b');
  assert.equal(status.diskName, PINNED_ARCHIL_DISK_NAME);
  assert.equal(status.diskName, 'proofpatch');
  assert.equal(status.branch, PINNED_ARCHIL_BRANCH);
  assert.equal(status.branch, 'main');
  assert.equal(status.region, PINNED_ARCHIL_REGION);
  assert.equal(status.region, 'aws-us-east-1');
  assert.ok(status.verifiedMethods.some((m) => m.includes('never creates a new disk')));
});

test('runArchilPersistenceTest reports unconfigured honestly without fabricating disk writes', async () => {
  const originalKey = process.env.ARCHIL_API_KEY;
  delete process.env.ARCHIL_API_KEY;
  try {
    const report = await runArchilPersistenceTest('order_id,customer_email\nORD-1,a@b.com');
    assert.equal(report.configured, false);
    assert.equal(report.connected, false);
    assert.equal(report.mode, 'local-only');
    assert.equal(report.diskId, 'dsk-00000000002bd87b');
    assert.equal(report.readBackVerified, false);
    assert.equal(report.events[0]?.status, 'UNCONFIGURED');
  } finally {
    if (originalKey !== undefined) {
      process.env.ARCHIL_API_KEY = originalKey;
    }
  }
});
