import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import {
  evaluateEligibility,
  NICE_LIST_ITEMS,
  validateEntrySubmission,
  type EntrySubmissionInput,
  type NiceListItem,
} from '../lib/hackathon';

const STORAGE_KEY_CHECKLIST = 'archil_holiday_nice_list_v1';
const STORAGE_KEY_ENTRY = 'archil_holiday_entry_draft_v1';

const DEFAULT_ENTRY: EntrySubmissionInput = {
  projectTitle: '',
  githubUrl: '',
  youtubeUrl: '',
  archilFeature: 'Archil Disks & Sandboxes',
};

export function NiceListSection() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CHECKLIST);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [entry, setEntry] = useState<EntrySubmissionInput>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ENTRY);
      if (saved) {
        return { ...DEFAULT_ENTRY, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_ENTRY;
  });

  const [showValidation, setShowValidation] = useState(false);
  const [entryVerified, setEntryVerified] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CHECKLIST, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ENTRY, JSON.stringify(entry));
    } catch {
      // ignore
    }
  }, [entry]);

  const eligibility = useMemo(() => evaluateEligibility(checkedIds), [checkedIds]);
  const validation = useMemo(() => validateEntrySubmission(entry), [entry]);

  const toggleItem = (id: NiceListItem['id']) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyPost = async () => {
    setShowValidation(true);
    try {
      await navigator.clipboard.writeText(validation.postText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable in non-https fallback
    }
  };

  const handleVerifyAndMarkReady = (e: React.FormEvent) => {
    e.preventDefault();
    setShowValidation(true);
    if (!validation.valid) {
      setEntryVerified(false);
      return;
    }

    setCheckedIds(['built-on-archil', 'public-github', 'public-youtube', 'post-on-x']);
    setEntryVerified(true);
  };

  return (
    <section id="nice-list" className="border-b border-stone-200/80 bg-[#FAFAF8]">
      <div className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#C83E2B]">Submission Requirements</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111816] sm:text-4xl text-balance">
            The Nice List
          </h2>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            Build whatever you like. To get on the list, your project needs all four of these before
            the deadline. Tick them off as you go.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Interactive 4-item checklist */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-stone-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-stone-500">
                    Checked twice, by the elves at Archil
                  </p>
                  <p
                    data-testid="eligibility-status"
                    className={`mt-1 flex items-center gap-2 font-display text-xl font-bold ${
                      eligibility.isEligible ? 'text-[#14532D]' : 'text-[#111816]'
                    }`}
                  >
                    <ShieldCheck
                      className={`h-5 w-5 ${
                        eligibility.isEligible ? 'text-[#15803D]' : 'text-stone-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{eligibility.isEligible ? 'Nice! ELIGIBLE' : 'Checklist progress'}</span>
                  </p>
                </div>

                <span className="font-mono text-sm font-semibold text-stone-700 tabular-nums">
                  {eligibility.completedCount} / {eligibility.totalCount}
                </span>
              </div>

              <div className="mt-4 divide-y divide-stone-100">
                {NICE_LIST_ITEMS.map((item) => {
                  const isChecked = checkedIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      aria-pressed={isChecked}
                      className="flex w-full items-start gap-4 py-4 text-left transition-colors hover:bg-stone-50/70 rounded-lg px-2 -mx-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isChecked
                            ? 'border-[#15803D] bg-[#15803D] text-white'
                            : 'border-stone-300 bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-display text-base font-semibold text-[#111816]">
                          {item.number}. {item.title}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-stone-600">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Entry Validator & X Post Composer */}
          <div className="lg:col-span-6">
            <form
              onSubmit={handleVerifyAndMarkReady}
              noValidate
              className="rounded-xl border border-stone-200 bg-white p-6"
            >
              <h3 className="font-display text-xl font-bold text-[#111816]">
                Prepare your entry post on X
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Validate your repo and demo links, then publish with{' '}
                <span className="font-mono text-stone-800">@archildata</span> and{' '}
                <span className="font-mono text-stone-800">#ArchilHolidayHack</span>.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="entry-title"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Agent project name
                  </label>
                  <input
                    id="entry-title"
                    type="text"
                    value={entry.projectTitle}
                    onChange={(e) => setEntry({ ...entry, projectTitle: e.target.value })}
                    placeholder="e.g. NightShift CI Triage Agent"
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                  />
                  {showValidation && validation.errors.projectTitle && (
                    <p className="mt-1 text-xs text-[#C83E2B]">{validation.errors.projectTitle}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="entry-archil"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Archil primitive used
                  </label>
                  <select
                    id="entry-archil"
                    value={entry.archilFeature}
                    onChange={(e) => setEntry({ ...entry, archilFeature: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] focus:border-[#111816] focus:outline-none"
                  >
                    <option value="Archil Disks & Sandboxes">Archil Disks &amp; Sandboxes</option>
                    <option value="Archil Persistent Disks">Archil Persistent Disks</option>
                    <option value="Archil Sandboxes">Archil Sandboxes</option>
                    <option value="Archil Tool Calls">Archil Tool Calls</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="entry-github"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Public GitHub repo URL
                  </label>
                  <input
                    id="entry-github"
                    type="url"
                    value={entry.githubUrl}
                    onChange={(e) => setEntry({ ...entry, githubUrl: e.target.value })}
                    placeholder="https://github.com/username/repo"
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                  />
                  {showValidation && validation.errors.githubUrl && (
                    <p className="mt-1 text-xs text-[#C83E2B]">{validation.errors.githubUrl}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="entry-youtube"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Public or unlisted YouTube demo URL
                  </label>
                  <input
                    id="entry-youtube"
                    type="url"
                    value={entry.youtubeUrl}
                    onChange={(e) => setEntry({ ...entry, youtubeUrl: e.target.value })}
                    placeholder="https://youtu.be/..."
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] placeholder:text-stone-400 focus:border-[#111816] focus:outline-none"
                  />
                  {showValidation && validation.errors.youtubeUrl && (
                    <p className="mt-1 text-xs text-[#C83E2B]">{validation.errors.youtubeUrl}</p>
                  )}
                </div>
              </div>

              <div className="mt-5 rounded-lg border border-stone-200 bg-[#FAFAF8] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-600">X post preview</span>
                  <button
                    type="button"
                    onClick={handleCopyPost}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-[#111816] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copied ? 'Copied' : 'Copy text'}</span>
                  </button>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-stone-700">
                  {validation.postText}
                </pre>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-[#111816] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111816]"
                >
                  Verify &amp; tick all 4
                </button>

                <a
                  href={validation.intentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowValidation(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#111816] transition-colors hover:bg-stone-50 whitespace-nowrap shrink-0"
                >
                  <span>Post your entry on X</span>
                  <ExternalLink className="h-4 w-4 text-stone-500" aria-hidden="true" />
                </a>
              </div>

              {entryVerified && validation.valid && (
                <p className="mt-3 text-xs font-medium text-[#15803D]">
                  All 4 Nice List checks verified. Click Post your entry on X to publish!
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
