import { useState } from 'react';
import { ArrowDownRight, Terminal } from 'lucide-react';

interface HeroSectionProps {
  onOpenJoin: () => void;
  hasJoined: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_archil_workshop_1797274425095.jpg';

const SUMMARY_STATS = [
  { value: '9', label: 'Winners selected' },
  { value: '1', label: 'Mac mini grand prize' },
  { value: '3', label: 'Pairs of studio headphones' },
  { value: '$10,000', label: 'In Archil platform credits' },
];

export function HeroSection({ onOpenJoin, hasJoined }: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section id="top" className="border-b border-stone-200/80 bg-[#FAFAF8]">
      <div className="mx-auto max-w-[1200px] px-6 pt-12 pb-14 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-stone-600 sm:text-sm">
                <span>Dec 3 – Dec 14</span>
                <span aria-hidden="true" className="mx-2 text-stone-400">·</span>
                <span>12 days of hacking</span>
                <span aria-hidden="true" className="mx-2 text-stone-400">·</span>
                <span>100% virtual</span>
                <span aria-hidden="true" className="mx-2 text-stone-400">·</span>
                <span>Free to enter</span>
              </p>

              <h1
                className="mt-5 font-display font-bold tracking-tight text-[#111816] text-balance"
                style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.85rem)', lineHeight: 1.05 }}
              >
                Build an agent that does real work.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
                Spend the break building it on Archil. Everyone who joins gets{' '}
                <strong className="font-semibold text-[#111816]">$100 in credits</strong>, and
                we’re giving away 9 prizes: 1 Mac mini to run your agents locally, 3 pairs of
                headphones, and $10,000 in credits.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onOpenJoin}
                className="inline-flex items-center justify-center rounded-lg bg-[#C83E2B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#AE3221] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
              >
                {hasJoined ? 'View $100 starter credits' : 'Join & get $100'}
              </button>

              <a
                href="#nice-list"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111816] underline-offset-4 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C83E2B]"
              >
                <span>How to enter</span>
                <ArrowDownRight className="h-4 w-4 text-stone-500" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-stone-200 bg-[#1B2420]">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Software engineer building an autonomous agent at a winter twilight desk with a Mac mini and studio headphones"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover aspect-[16/10] lg:aspect-auto"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#1B2420] to-[#2C3A33] p-8 text-stone-200">
                  <Terminal className="h-10 w-10 text-stone-300" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold">Archil Holiday Hackathon</p>
                </div>
              )}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <p className="text-xs font-medium text-stone-200/95">
                  <span>$100 in credits to start</span>
                  <span aria-hidden="true" className="mx-2 text-stone-400">·</span>
                  <span>Archil disks, sandboxes & tool calls</span>
                  <span aria-hidden="true" className="mx-2 text-stone-400">·</span>
                  <span>Ship it in public</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-stone-200 pt-8 sm:grid-cols-4">
          {SUMMARY_STATS.map((stat) => (
            <div key={stat.label} className="flex flex-col">
              <span className="font-display text-2xl font-bold tracking-tight text-[#111816] tabular-nums sm:text-3xl">
                {stat.value}
              </span>
              <span className="mt-1 text-sm text-stone-600">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
