import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { validateJoinForm, type JoinFormInput } from '../lib/hackathon';

export interface JoinedParticipant {
  name: string;
  email: string;
  agentIdea: string;
  confirmationCode: string;
}

interface JoinModalProps {
  open: boolean;
  onClose: () => void;
  joinedParticipant: JoinedParticipant | null;
  onJoined: (participant: JoinedParticipant) => void;
}

export function JoinModal({ open, onClose, joinedParticipant, onJoined }: JoinModalProps) {
  const [form, setForm] = useState<JoinFormInput>({
    name: '',
    email: '',
    agentIdea: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof JoinFormInput, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateJoinForm(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setServerError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || 'Could not complete registration.');
        setSubmitting(false);
        return;
      }

      onJoined({
        name: data.participant.name,
        email: data.participant.email,
        agentIdea: data.participant.agentIdea,
        confirmationCode: data.confirmationCode,
      });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-stone-200 bg-white p-6 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close registration dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-[#111816] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {joinedParticipant ? (
          <div>
            <div className="flex items-center gap-2.5 text-[#15803D]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-semibold">You’re in · $100 starter credits active</span>
            </div>

            <h2
              id="join-modal-title"
              className="mt-3 font-display text-2xl font-bold text-[#111816]"
            >
              Happy hacking, {joinedParticipant.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Your Archil Holiday Hackathon pass is registered for{' '}
              <span className="font-medium text-[#111816]">{joinedParticipant.email}</span>. Use
              the Nice List checklist to track your GitHub repo, YouTube demo, and X entry post.
            </p>

            <div className="mt-5 rounded-lg border border-stone-200 bg-[#FAFAF8] p-4">
              <p className="text-xs font-medium text-stone-500">Starter credit voucher</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#111816] tabular-nums">
                {joinedParticipant.confirmationCode}
              </p>
              <p className="mt-2 text-xs text-stone-600">
                Agent concept: {joinedParticipant.agentIdea}
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#111816] px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 cursor-pointer"
              >
                Start building
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="text-xs font-semibold text-[#C83E2B]">100% Virtual · Free to enter</p>
            <h2
              id="join-modal-title"
              className="mt-1.5 font-display text-2xl font-bold text-[#111816]"
            >
              Join &amp; claim $100 in Archil credits
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Get starter credits for Archil disks, sandboxes, and tool calls during the break.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="join-name" className="block text-xs font-semibold text-stone-700">
                  Full name
                </label>
                <input
                  id="join-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ada Lovelace"
                  className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] focus:border-[#111816] focus:outline-none"
                />
                {errors.name && <p className="mt-1 text-xs text-[#C83E2B]">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="join-email" className="block text-xs font-semibold text-stone-700">
                  Email address
                </label>
                <input
                  id="join-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#111816] focus:border-[#111816] focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-[#C83E2B]">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="join-idea" className="block text-xs font-semibold text-stone-700">
                  What agent do you plan to build?
                </label>
                <textarea
                  id="join-idea"
                  rows={3}
                  value={form.agentIdea}
                  onChange={(e) => setForm({ ...form, agentIdea: e.target.value })}
                  placeholder="Describe the real work your agent will automate on Archil..."
                  className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white p-3.5 text-sm text-[#111816] focus:border-[#111816] focus:outline-none"
                />
                {errors.agentIdea && (
                  <p className="mt-1 text-xs text-[#C83E2B]">{errors.agentIdea}</p>
                )}
              </div>
            </div>

            {serverError && <p className="mt-3 text-xs text-[#C83E2B]">{serverError}</p>}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C83E2B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221] disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Claim $100 credits</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
