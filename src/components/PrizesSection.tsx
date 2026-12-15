import { useState } from 'react';
import { Award, Cpu, Headphones, Layers } from 'lucide-react';
import { PRIZE_TIERS } from '../lib/hackathon';

type PrizeFilter = 'all' | 'hardware' | 'credits';

export function PrizesSection() {
  const [filter, setFilter] = useState<PrizeFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visibleTiers =
    filter === 'all'
      ? PRIZE_TIERS
      : PRIZE_TIERS.filter((tier) => tier.category === filter);

  return (
    <section id="prizes" className="border-b border-stone-200/80 bg-[#F3F5F3]">
      <div className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-[#C83E2B]">Holiday Hackathon Prizes</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111816] sm:text-4xl text-balance">
              9 winners across hardware &amp; credits
            </h2>
            <p className="mt-2 text-base text-stone-600">
              psst — the presents under the tree are for you.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter prizes by category"
            className="inline-flex items-center gap-1 self-start rounded-lg border border-stone-200 bg-white p-1"
          >
            {(
              [
                { id: 'all', label: 'All 9 winners' },
                { id: 'hardware', label: 'Hardware (4)' },
                { id: 'credits', label: 'Credits (5)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B] ${
                  filter === tab.id
                    ? 'bg-[#111816] text-white'
                    : 'text-stone-600 hover:text-[#111816]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {visibleTiers.map((tier) => {
            const isGrand = tier.id === 'grand-winner';
            const colSpan =
              visibleTiers.length === 1
                ? 'lg:col-span-12'
                : isGrand
                  ? 'lg:col-span-5'
                  : visibleTiers.length === 2
                    ? 'lg:col-span-7'
                    : tier.id === 'next-three'
                      ? 'lg:col-span-4'
                      : 'lg:col-span-3';

            return (
              <article
                key={tier.id}
                className={`${colSpan} flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white`}
              >
                {tier.imagePath ? (
                  <div className="relative h-60 w-full overflow-hidden border-b border-stone-200 bg-stone-100">
                    {!failedImages[tier.id] ? (
                      <img
                        src={tier.imagePath}
                        alt={tier.imageAlt || tier.prizeTitle}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [tier.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-500">
                        {isGrand ? (
                          <Cpu className="h-8 w-8" aria-hidden="true" />
                        ) : (
                          <Headphones className="h-8 w-8" aria-hidden="true" />
                        )}
                        <span className="text-xs font-medium">{tier.prizeTitle}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex h-60 w-full flex-col justify-between border-b border-stone-200 bg-[#141D19] p-6 text-stone-100">
                    <div className="flex items-center justify-between text-xs font-mono text-stone-400">
                      <span>ARCHIL CREDIT GRANT</span>
                      <Layers className="h-4 w-4 text-[#E66754]" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
                        $10,000
                      </p>
                      <p className="mt-1 text-xs text-stone-300 tabular-nums">
                        5 winners · $2,000 compute &amp; storage each
                      </p>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 pt-2">
                      {[1, 2, 3, 4, 5].map((slot) => (
                        <div
                          key={slot}
                          className="rounded border border-stone-700 bg-stone-800/70 py-1.5 text-center font-mono text-[11px] text-stone-200 tabular-nums"
                        >
                          $2k
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                      <span className="font-mono">{tier.recipientLabel}</span>
                      <span className="tabular-nums">
                        {tier.winnerCount} {tier.winnerCount === 1 ? 'winner' : 'winners'}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111816]">
                      {tier.prizeTitle}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone-600">{tier.summary}</p>
                  </div>

                  <p className="mt-5 border-t border-stone-100 pt-4 text-xs leading-relaxed text-stone-500 flex items-start gap-2">
                    <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C83E2B]" aria-hidden="true" />
                    <span>{tier.detail}</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
