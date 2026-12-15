import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  Send,
  Square,
} from 'lucide-react';
import { RESEARCH_PRESETS, type ParsedInteraction } from '../lib/research';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(raw);
      if (linkMatch) {
        tokens.push(
          <a
            key={`lnk-${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#C83E2B] underline underline-offset-2 hover:text-[#8E2416]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(raw);
      }
    } else if (raw.startsWith('**')) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#111816]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-800"
        >
          {raw.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function FormattedReport({ markdown }: { markdown: string }) {
  const lines = markdown.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyPrefix}`} className="my-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone-700">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(String(idx));
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushList(String(idx));
      blocks.push(
        <h4 key={`h4-${idx}`} className="mt-5 font-display text-base font-bold text-[#111816]">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(String(idx));
      blocks.push(
        <h3 key={`h3-${idx}`} className="mt-6 font-display text-xl font-bold text-[#111816]">
          {renderInlineMarkdown(trimmed.slice(3))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      flushList(String(idx));
      blocks.push(
        <h2 key={`h2-${idx}`} className="mt-6 font-display text-2xl font-bold text-[#111816]">
          {renderInlineMarkdown(trimmed.slice(2))}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || /^\d+\.\s/.test(trimmed)) {
      const content = trimmed.replace(/^(-|\*|\d+\.)\s+/, '');
      listItems.push(content);
      return;
    }

    flushList(String(idx));
    blocks.push(
      <p key={`p-${idx}`} className="mt-3 text-sm leading-relaxed text-stone-700">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  flushList('end');
  return <div className="space-y-1">{blocks}</div>;
}

export function DeepResearchSection() {
  const [prompt, setPrompt] = useState(RESEARCH_PRESETS[0].prompt);
  const [collaborativePlanning, setCollaborativePlanning] = useState(false);
  const [isAwaitingPlanApproval, setIsAwaitingPlanApproval] = useState(false);

  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [result, setResult] = useState<ParsedInteraction | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [planFeedback, setPlanFeedback] = useState('');
  const [followUpQuestion, setFollowUpQuestion] = useState('');
  const [followUpAnswers, setFollowUpAnswers] = useState<Array<{ q: string; a: string }>>([]);
  const [isAskingFollowUp, setIsAskingFollowUp] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const clockTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (clockTimerRef.current !== null) {
      window.clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
    setIsPolling(false);
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const startPolling = (targetId: string, awaitingPlan: boolean) => {
    stopPolling();
    setInteractionId(targetId);
    setIsPolling(true);
    setElapsedSeconds(0);
    setIsAwaitingPlanApproval(awaitingPlan);

    clockTimerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    const fetchStatus = async () => {
      try {
        const res = await fetch(`/api/research/${encodeURIComponent(targetId)}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Failed to poll research status.');
          stopPolling();
          return;
        }
        const parsed = data as ParsedInteraction;
        setResult(parsed);

        if (parsed.status === 'completed' || parsed.status === 'failed') {
          if (parsed.status === 'failed' && parsed.error) {
            setErrorMsg(parsed.error);
          }
          stopPolling();
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Network error polling research.');
        stopPolling();
      }
    };

    void fetchStatus();
    pollTimerRef.current = window.setInterval(() => {
      void fetchStatus();
    }, 3000);
  };

  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Enter a research prompt of at least 5 characters.');
      return;
    }

    setErrorMsg(null);
    setResult(null);
    setFollowUpAnswers([]);
    setIsSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          collaborativePlanning,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to start Deep Research.');
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      startPolling(data.interactionId, collaborativePlanning);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorMsg('Request timed out while contacting the Gemini Deep Research service.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Network error starting Deep Research.');
      }
      setIsSubmitting(false);
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handlePlanTransition = async (approve: boolean) => {
    if (!interactionId) return;
    const input = approve
      ? 'Plan looks good, proceed with the full research.'
      : planFeedback.trim();

    if (!approve && input.length < 3) {
      setErrorMsg('Enter feedback to refine the research plan.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/research/${encodeURIComponent(interactionId)}/followup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input,
          mode: 'deep-research',
          collaborativePlanning: !approve,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to continue research plan.');
        setIsSubmitting(false);
        return;
      }

      setPlanFeedback('');
      setIsSubmitting(false);
      startPolling(data.interactionId, !approve);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error continuing plan.');
      setIsSubmitting(false);
    }
  };

  const handleFollowUpQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interactionId) return;
    const question = followUpQuestion.trim();
    if (question.length < 3) return;

    setErrorMsg(null);
    setIsAskingFollowUp(true);
    try {
      const res = await fetch(`/api/research/${encodeURIComponent(interactionId)}/followup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: question,
          mode: 'qa',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to answer follow-up question.');
        setIsAskingFollowUp(false);
        return;
      }

      const answerText = data.parsed?.fullOutput || 'No response returned.';
      setFollowUpAnswers((prev) => [...prev, { q: question, a: answerText }]);
      setFollowUpQuestion('');
      setInteractionId(data.interactionId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error asking follow-up.');
    } finally {
      setIsAskingFollowUp(false);
    }
  };

  const showPlanControls =
    isAwaitingPlanApproval && result?.status === 'completed' && !isPolling;

  const isBusy = isSubmitting || isPolling;

  return (
    <section id="deep-research" className="border-b border-stone-200/80 bg-[#FAFAF8]">
      <div className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#C83E2B]">Autonomous Web Research</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111816] sm:text-4xl text-balance">
            Research your hackathon agent idea
          </h2>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            Run autonomous multi-step web research to investigate agent architectures, benchmark
            gaps, and Archil deployment workflows with live step tracking and cited sources.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Prompt & Controls */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleStartResearch}
              className="rounded-xl border border-stone-200 bg-white p-6"
            >
              <div className="flex flex-wrap gap-2">
                {RESEARCH_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPrompt(preset.prompt)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      prompt === preset.prompt
                        ? 'border-[#111816] bg-[#111816] text-white'
                        : 'border-stone-200 bg-[#FAFAF8] text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                <label
                  htmlFor="research-prompt"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Research objective
                </label>
                <textarea
                  id="research-prompt"
                  rows={5}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="What do you want to research before building your agent?"
                  className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white p-3.5 text-sm leading-relaxed text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                />
              </div>

              <label className="mt-4 flex items-start gap-2.5 text-sm text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={collaborativePlanning}
                  onChange={(e) => setCollaborativePlanning(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#C83E2B] focus:ring-[#C83E2B]"
                />
                <span>
                  <span className="font-medium text-[#111816]">Review research plan first</span>
                  <span className="block text-xs text-stone-500">
                    Pause after drafting the investigation plan so you can refine or approve it.
                  </span>
                </span>
              </label>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE3221] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Researching...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" aria-hidden="true" />
                      <span>Run Deep Research</span>
                    </>
                  )}
                </button>

                {isPolling && (
                  <button
                    type="button"
                    onClick={stopPolling}
                    aria-label="Stop polling research status"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#C83E2B]/30 bg-[#C83E2B]/5 p-3.5 text-xs leading-relaxed text-[#8E2416]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C83E2B]" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>
          </div>

          {/* Right: Live Proof-of-Work & Findings */}
          <div className="lg:col-span-7">
            <div className="flex h-full flex-col rounded-xl border border-stone-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-stone-600" aria-hidden="true" />
                  <h3 className="font-display text-lg font-bold text-[#111816]">
                    Live Research Feed &amp; Findings
                  </h3>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono text-stone-500 tabular-nums">
                  {isPolling && <span>Elapsed: {elapsedSeconds}s</span>}
                  <span>
                    Status:{' '}
                    <strong className="font-semibold text-[#111816]">
                      {result?.status || (isSubmitting ? 'starting' : isPolling ? 'in_progress' : 'ready')}
                    </strong>
                  </span>
                </div>
              </div>

              {!result && !isBusy && (
                <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
                  <Search className="h-8 w-8 text-stone-300" aria-hidden="true" />
                  <p className="mt-3 font-display text-base font-semibold text-[#111816]">
                    Ready to investigate
                  </p>
                  <p className="mt-1 max-w-md text-sm text-stone-500">
                    Pick a preset topic or enter your own question and click Run Deep Research to
                    watch the agent search, reason, and synthesize cited findings.
                  </p>
                </div>
              )}

              {(isBusy || result) && (
                <div className="mt-5 space-y-6">
                  {/* Live reasoning & search steps */}
                  {result && result.timeline.length > 0 && (
                    <div className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4">
                      <p className="text-xs font-semibold text-stone-600">
                        Agent progress ({result.timeline.length} steps
                        {result.searches.length > 0 ? ` · ${result.searches.length} searches` : ''})
                      </p>
                      <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
                        {result.timeline.map((step) => (
                          <div
                            key={step.id}
                            className="flex items-start gap-2.5 text-xs text-stone-700"
                          >
                            <ArrowRight
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C83E2B]"
                              aria-hidden="true"
                            />
                            <div>
                              <span className="font-semibold text-[#111816]">{step.label}: </span>
                              <span className="text-stone-600">{step.detail}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isBusy && (!result || result.timeline.length === 0) && (
                    <div className="flex items-center gap-3 rounded-lg border border-stone-200 bg-[#FAFAF8] p-4 text-sm text-stone-700">
                      <Loader2 className="h-4 w-4 animate-spin text-[#C83E2B]" aria-hidden="true" />
                      <span>
                        {isSubmitting
                          ? 'Starting autonomous research session...'
                          : 'Planning research steps and querying web sources...'}
                      </span>
                    </div>
                  )}

                  {/* Synthesized report */}
                  {result?.fullOutput && (
                    <div className="border-t border-stone-200 pt-5">
                      <FormattedReport markdown={result.fullOutput} />
                    </div>
                  )}

                  {/* Collaborative planning controls */}
                  {showPlanControls && (
                    <div className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4">
                      <p className="font-display text-sm font-bold text-[#111816]">
                        Review proposed research plan
                      </p>
                      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                        <input
                          type="text"
                          value={planFeedback}
                          onChange={(e) => setPlanFeedback(e.target.value)}
                          placeholder="Optional refinement (e.g. focus more on benchmarks)"
                          aria-label="Plan refinement feedback"
                          className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-[#111816] focus:border-[#111816] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handlePlanTransition(false)}
                          disabled={isSubmitting}
                          className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#111816] hover:bg-stone-50 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Refine plan
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePlanTransition(true)}
                          disabled={isSubmitting}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve &amp; execute</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Cited sources */}
                  {result && result.sources.length > 0 && (
                    <div className="border-t border-stone-200 pt-5">
                      <h4 className="text-xs font-semibold text-stone-600">
                        Cited sources ({result.sources.length})
                      </h4>
                      <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {result.sources.map((src) => (
                          <li key={src.url}>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-[#FAFAF8] px-3 py-2 text-xs text-stone-700 transition-colors hover:border-stone-300 hover:text-[#111816]"
                            >
                              <span className="truncate font-medium">{src.title}</span>
                              <span className="inline-flex items-center gap-1 shrink-0 text-stone-400">
                                <span>{src.domain}</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Follow-up answers */}
                  {followUpAnswers.length > 0 && (
                    <div className="space-y-3 border-t border-stone-200 pt-5">
                      {followUpAnswers.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-stone-200 bg-[#FAFAF8] p-4"
                        >
                          <p className="text-xs font-semibold text-[#111816]">{item.q}</p>
                          <div className="mt-2">
                            <FormattedReport markdown={item.a} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Follow-up question form once completed */}
                  {result?.status === 'completed' && !showPlanControls && interactionId && (
                    <form
                      onSubmit={handleFollowUpQuestion}
                      className="flex gap-2 border-t border-stone-200 pt-5"
                    >
                      <input
                        type="text"
                        value={followUpQuestion}
                        onChange={(e) => setFollowUpQuestion(e.target.value)}
                        placeholder="Ask a follow-up question about this research..."
                        aria-label="Follow-up question"
                        className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isAskingFollowUp || followUpQuestion.trim().length < 3}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#111816] px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isAskingFollowUp ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Ask</span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
