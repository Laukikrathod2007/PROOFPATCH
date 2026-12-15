import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyApiError, extractUrlsFromMarkdown, parseInteraction } from './research';

test('parseInteraction aggregates multiple model_output steps, thoughts, searches, and sources', () => {
  const parsed = parseInteraction({
    id: 'int_123',
    status: 'completed',
    steps: [
      {
        type: 'thought',
        summary: [{ type: 'text', text: 'Planning search across sandbox runtimes.' }],
      },
      {
        type: 'google_search_call',
        queries: ['persistent cloud disks for AI agents'],
      },
      {
        type: 'google_search_result',
        results: [{ title: 'Archil Docs', url: 'https://archil.com/docs' }],
      },
      {
        type: 'model_output',
        content: [{ type: 'text', text: '## Section 1\nUse isolated sandboxes.' }],
      },
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            text: '## Section 2\nSee [Sandbox Benchmarks](https://example.com/bench).',
          },
        ],
      },
    ],
  });

  assert.equal(parsed.id, 'int_123');
  assert.equal(parsed.status, 'completed');
  assert.match(parsed.fullOutput, /Section 1/);
  assert.match(parsed.fullOutput, /Section 2/);
  assert.deepEqual(parsed.thoughts, ['Planning search across sandbox runtimes.']);
  assert.deepEqual(parsed.searches, ['persistent cloud disks for AI agents']);
  assert.equal(parsed.sources.length, 2);
  assert.equal(parsed.sources[0].url, 'https://archil.com/docs');
  assert.equal(parsed.sources[1].url, 'https://example.com/bench');
});

test('extractUrlsFromMarkdown deduplicates links cleanly', () => {
  const links = extractUrlsFromMarkdown(
    'Read [One](https://a.com/x) and [Two](https://b.com/y) and [Again](https://a.com/x).'
  );
  assert.equal(links.length, 2);
  assert.equal(links[0].domain, 'a.com');
  assert.equal(links[1].domain, 'b.com');
});

test('classifyApiError maps 403 and 429 to actionable Secrets guidance', () => {
  const denied = classifyApiError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(denied.status, 403);
  assert.match(denied.message, /Settings > Secrets/);

  const quota = classifyApiError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(quota.status, 429);
  assert.match(quota.message, /billing-enabled API key/);
});
