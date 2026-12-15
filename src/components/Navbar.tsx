import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  onOpenJoin: () => void;
  hasJoined: boolean;
}

const NAV_LINKS = [
  { href: '#dataset', label: 'Repair Lab' },
  { href: '#comparison', label: 'Comparison' },
  { href: '#archil-evidence', label: 'Archil Evidence' },
  { href: '#deep-research', label: 'Deep Research' },
  { href: '#nice-list', label: 'Nice List' },
];

export function Navbar({ onOpenJoin, hasJoined }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAFAF8]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-[#111816] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C83E2B]"
        >
          ProofPatch
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-stone-600 transition-colors hover:text-[#111816] hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C83E2B]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenJoin}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#C83E2B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#AE3221] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
          >
            {hasJoined ? 'Credits claimed' : 'Join & get $100'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-[#111816] md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-[#FAFAF8] px-6 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm font-medium text-stone-700 hover:text-[#111816]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenJoin();
              }}
              className="mt-2 w-full rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221] cursor-pointer"
            >
              {hasJoined ? 'View $100 Credits' : 'Join & get $100'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
