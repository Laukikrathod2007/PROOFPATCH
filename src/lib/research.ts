export interface ResearchSource {
  title: string;
  url: string;
  domain: string;
}

export interface ResearchTimelineStep {
  id: string;
  type: string;
  label: string;
  detail: string;
}

export interface ParsedInteraction {
  id: string;
  status: 'in_progress' | 'completed' | 'failed' | 'unknown';
  error: string | null;
  fullOutput: string;
  thoughts: string[];
  searches: string[];
  sources: ResearchSource[];
  timeline: ResearchTimelineStep[];
  rawStepCount: number;
}

export interface ClassifiedApiError {
  status: number;
  code: string;
  message: string;
}

export interface RawInteractionStep {
  type?: string;
  content?: Array<{ type?: string; text?: string }>;
  summary?: Array<{ type?: string; text?: string }>;
  queries?: string[];
  query?: string;
  urls?: string[];
  url?: string;
  arguments?: Record<string, unknown>;
  result?: unknown;
  results?: Array<{ title?: string; url?: string; uri?: string }>;
}

export interface RawInteraction {
  id?: string;
  status?: string;
  error?: string | { message?: string } | null;
  steps?: RawInteractionStep[];
  output_text?: string | null;
}

export const RESEARCH_PRESETS = [
  {
    id: 'archil-sandboxes',
    label: 'Archil Sandbox & Disk Patterns',
    prompt:
      'Research practical production architectures for autonomous coding and DevOps agents that rely on persistent cloud disks, ephemeral isolated sandboxes, and structured tool calls. Highlight patterns that make a compelling 2-minute live demo.',
  },
  {
    id: 'real-work-gaps',
    label: 'High-Value Agent Use Cases (2026)',
    prompt:
      'Identify high-value, under-served "real work" software engineering or operations tasks where autonomous agents with filesystem access and shell sandboxes consistently outperform chat-only assistants in 2026.',
  },
  {
    id: 'local-mac-mini',
    label: 'Local Mac mini Agent Workflows',
    prompt:
      'Compare local AI agent orchestration setups on Apple silicon Mac mini hardware versus cloud sandboxes: memory footprints, local model + tool-calling benchmarks, and hybrid cloud-disk sync patterns.',
  },
];

function safeDomain(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

export function extractUrlsFromMarkdown(text: string): ResearchSource[] {
  const sources: ResearchSource[] = [];
  const seen = new Set<string>();
  const mdLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

  let match: RegExpExecArray | null;
  while ((match = mdLinkRegex.exec(text)) !== null) {
    const title = match[1].trim();
    const url = match[2].trim();
    if (!seen.has(url)) {
      seen.add(url);
      sources.push({
        title: title || safeDomain(url),
        url,
        domain: safeDomain(url),
      });
    }
  }
  return sources;
}

function collectSourcesFromUnknown(node: unknown, out: ResearchSource[], seen: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectSourcesFromUnknown(item, out, seen);
    }
    return;
  }
  if (typeof node === 'object') {
    const rec = node as Record<string, unknown>;
    const candidateUrl =
      typeof rec.url === 'string'
        ? rec.url
        : typeof rec.uri === 'string'
          ? rec.uri
          : null;
    if (candidateUrl && /^https?:\/\//i.test(candidateUrl) && !seen.has(candidateUrl)) {
      seen.add(candidateUrl);
      const title =
        typeof rec.title === 'string' && rec.title.trim().length > 0
          ? rec.title.trim()
          : safeDomain(candidateUrl);
      out.push({
        title,
        url: candidateUrl,
        domain: safeDomain(candidateUrl),
      });
    }
    for (const val of Object.values(rec)) {
      if (typeof val === 'object' && val !== null) {
        collectSourcesFromUnknown(val, out, seen);
      }
    }
  }
}

export function parseInteraction(interaction: RawInteraction | null | undefined): ParsedInteraction {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  let fullOutput = '';
  const thoughts: string[] = [];
  const searches: string[] = [];
  const sources: ResearchSource[] = [];
  const seenUrls = new Set<string>();
  const timeline: ResearchTimelineStep[] = [];

  steps.forEach((step, idx) => {
    const stepType = step.type || 'unknown';

    if (stepType === 'model_output') {
      const textParts = Array.isArray(step.content)
        ? step.content
            .filter((part) => part?.type === 'text' && typeof part.text === 'string')
            .map((part) => part.text as string)
        : [];
      const combined = textParts.join('');
      if (combined) {
        fullOutput += (fullOutput && !fullOutput.endsWith('\n') ? '\n' : '') + combined;
        timeline.push({
          id: `step-${idx}`,
          type: 'model_output',
          label: 'Synthesizing findings',
          detail: combined.slice(0, 140).trim() + (combined.length > 140 ? '...' : ''),
        });
      }
    } else if (stepType === 'thought') {
      const thoughtText = Array.isArray(step.summary)
        ? step.summary
            .map((part) => (typeof part?.text === 'string' ? part.text : ''))
            .join('')
            .trim()
        : '';
      if (thoughtText) {
        thoughts.push(thoughtText);
        timeline.push({
          id: `step-${idx}`,
          type: 'thought',
          label: 'Reasoning step',
          detail: thoughtText,
        });
      }
    } else if (stepType === 'google_search_call') {
      const queries = Array.isArray(step.queries)
        ? step.queries
        : typeof step.query === 'string'
          ? [step.query]
          : Array.isArray(step.arguments?.queries)
            ? (step.arguments.queries as string[])
            : typeof step.arguments?.query === 'string'
              ? [step.arguments.query as string]
              : [];
      for (const q of queries) {
        if (typeof q === 'string' && q.trim()) {
          searches.push(q.trim());
          timeline.push({
            id: `step-${idx}-${searches.length}`,
            type: 'google_search_call',
            label: 'Web search',
            detail: q.trim(),
          });
        }
      }
    } else if (stepType === 'url_context_call') {
      const urls = Array.isArray(step.urls)
        ? step.urls
        : typeof step.url === 'string'
          ? [step.url]
          : [];
      for (const u of urls) {
        if (typeof u === 'string' && u.trim()) {
          searches.push(u.trim());
          timeline.push({
            id: `step-${idx}-${searches.length}`,
            type: 'url_context_call',
            label: 'Reading source',
            detail: u.trim(),
          });
        }
      }
    } else if (stepType === 'google_search_result' || stepType === 'url_context_result') {
      collectSourcesFromUnknown(step.results ?? step.result ?? step, sources, seenUrls);
    } else if (stepType === 'code_execution_call') {
      timeline.push({
        id: `step-${idx}`,
        type: 'code_execution_call',
        label: 'Running analysis code',
        detail: 'Executing Python/data verification step',
      });
    }
  });

  if (!fullOutput && typeof interaction?.output_text === 'string') {
    fullOutput = interaction.output_text;
  }

  for (const mdSource of extractUrlsFromMarkdown(fullOutput)) {
    if (!seenUrls.has(mdSource.url)) {
      seenUrls.add(mdSource.url);
      sources.push(mdSource);
    }
  }

  const rawStatus = interaction?.status;
  const status: ParsedInteraction['status'] =
    rawStatus === 'in_progress' || rawStatus === 'completed' || rawStatus === 'failed'
      ? rawStatus
      : 'unknown';

  const rawError = interaction?.error;
  const error =
    typeof rawError === 'string'
      ? rawError
      : rawError && typeof rawError === 'object' && typeof rawError.message === 'string'
        ? rawError.message
        : null;

  return {
    id: interaction?.id || '',
    status,
    error,
    fullOutput,
    thoughts,
    searches,
    sources,
    timeline,
    rawStepCount: steps.length,
  };
}

export function classifyApiError(err: unknown): ClassifiedApiError {
  const anyErr = err as { status?: number; code?: string | number; message?: string } | undefined;
  const rawMessage = anyErr?.message || String(err || 'Unknown Gemini API error');
  const lower = rawMessage.toLowerCase();
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 500;

  if (
    status === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthenticated')
  ) {
    return {
      status: status === 403 ? 403 : 400,
      code: 'API_KEY_INVALID_OR_DENIED',
      message:
        'Gemini Deep Research requires a valid billing-enabled API key. Check your key in Settings > Secrets and retry.',
    };
  }

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED_OR_PAID_REQUIRED',
      message:
        'Quota exceeded or paid tier required for deep-research-preview-04-2026. Select a billing-enabled API key in Settings > Secrets to run Deep Research.',
    };
  }

  if (status === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'AGENT_NOT_FOUND',
      message: `Deep Research agent unavailable for this key or endpoint: ${rawMessage}`,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: 'INTERACTION_FAILED',
    message: rawMessage,
  };
}
