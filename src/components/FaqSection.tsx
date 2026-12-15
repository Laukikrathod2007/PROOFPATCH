import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ELF_FAQ_ITEMS } from '../lib/hackathon';

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(ELF_FAQ_ITEMS[0].id);

  return (
    <section id="faq" className="border-b border-stone-200/80 bg-[#F3F5F3]">
      <div className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#C83E2B]">Rules &amp; Details</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111816] sm:text-4xl text-balance">
              Questions for the elves
            </h2>
            <p className="mt-3 text-base leading-relaxed text-stone-600">
              Something else? Ask in our Discord or write to{' '}
              <a
                href="mailto:support@archil.com"
                className="font-semibold text-[#111816] underline underline-offset-4 hover:text-[#C83E2B]"
              >
                support@archil.com
              </a>
              , and an elf will write back.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-6">
              {ELF_FAQ_ITEMS.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <div key={item.id} className="py-1">
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
                    >
                      <span className="font-display text-base font-semibold text-[#111816] sm:text-lg">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-stone-500 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#111816]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-stone-600">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
