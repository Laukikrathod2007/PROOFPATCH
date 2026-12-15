import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCountdown,
  evaluateEligibility,
  HACKATHON_DEADLINE_ISO,
  validateEntrySubmission,
  validateJoinForm,
} from './hackathon';

test('calculateCountdown returns exact padded days/hours/minutes/seconds', () => {
  const deadlineMs = Date.parse(HACKATHON_DEADLINE_ISO);
  const nowMs = deadlineMs - (13 * 3600 + 11 * 60 + 52) * 1000;
  const result = calculateCountdown(nowMs, deadlineMs);

  assert.equal(result.isExpired, false);
  assert.equal(result.days, '00');
  assert.equal(result.hours, '13');
  assert.equal(result.minutes, '11');
  assert.equal(result.seconds, '52');
});

test('calculateCountdown clamps expired timestamps to zeroes', () => {
  const deadlineMs = Date.parse(HACKATHON_DEADLINE_ISO);
  const result = calculateCountdown(deadlineMs + 5000, deadlineMs);

  assert.equal(result.isExpired, true);
  assert.equal(result.days, '00');
  assert.equal(result.hours, '00');
  assert.equal(result.minutes, '00');
  assert.equal(result.seconds, '00');
});

test('evaluateEligibility requires all 4 unique checklist items', () => {
  assert.equal(evaluateEligibility([]).isEligible, false);
  assert.equal(evaluateEligibility(['built-on-archil', 'built-on-archil']).completedCount, 1);

  const full = evaluateEligibility([
    'built-on-archil',
    'public-github',
    'public-youtube',
    'post-on-x',
  ]);
  assert.equal(full.isEligible, true);
  assert.equal(full.statusLabel, 'ELIGIBLE');
});

test('validateEntrySubmission rejects invalid URLs and generates formatted X post when valid', () => {
  const bad = validateEntrySubmission({
    projectTitle: 'A',
    githubUrl: 'https://gitlab.com/user/repo',
    youtubeUrl: 'https://vimeo.com/123',
    archilFeature: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.projectTitle);
  assert.ok(bad.errors.githubUrl);
  assert.ok(bad.errors.youtubeUrl);
  assert.ok(bad.errors.archilFeature);

  const good = validateEntrySubmission({
    projectTitle: 'NightShift CI Agent',
    githubUrl: 'https://github.com/archil-builder/nightshift-ci',
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
    archilFeature: 'Archil Sandboxes + Persistent Disks',
  });
  assert.equal(good.valid, true);
  assert.match(good.postText, /@archildata/);
  assert.match(good.postText, /#ArchilHolidayHack/);
  assert.match(good.intentUrl, /^https:\/\/x\.com\/intent\/tweet\?text=/);
});

test('validateJoinForm checks name, email format, and idea length', () => {
  const invalid = validateJoinForm({ name: 'J', email: 'bad-email', agentIdea: 'short' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.agentIdea);

  const valid = validateJoinForm({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    agentIdea: 'Automated PR benchmark runner inside Archil sandboxes',
  });
  assert.equal(valid.valid, true);
});
