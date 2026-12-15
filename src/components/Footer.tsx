interface FooterProps {
  onOpenJoin: () => void;
}

export function Footer({ onOpenJoin }: FooterProps) {
  return (
    <footer className="bg-[#FAFAF8]">
      <div className="mx-auto max-w-[1200px] px-6 py-14">
        <div className="flex flex-col justify-between gap-8 border-b border-stone-200 pb-10 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#111816]">
              Happy hacking. Go build something wonderful.
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Tag <span className="font-mono text-[#111816]">@archildata</span> and add{' '}
              <span className="font-mono text-[#111816]">#ArchilHolidayHack</span> before Dec 14,
              11:59pm PT.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenJoin}
            className="self-start rounded-lg bg-[#C83E2B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE3221] whitespace-nowrap shrink-0 cursor-pointer md:self-auto"
          >
            Join &amp; get $100
          </button>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 text-xs text-stone-500 sm:flex-row sm:items-center">
          <p>ProofPatch — Parallel Repair Lab · Built for the Archil Holiday Hackathon</p>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#dataset" className="hover:text-[#111816]">
              Repair Lab
            </a>
            <a href="#comparison" className="hover:text-[#111816]">
              Comparison
            </a>
            <a href="#nice-list" className="hover:text-[#111816]">
              The Nice List
            </a>
            <a href="#calendar" className="hover:text-[#111816]">
              Calendar
            </a>
            <a href="mailto:support@archil.com" className="hover:text-[#111816]">
              support@archil.com
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
