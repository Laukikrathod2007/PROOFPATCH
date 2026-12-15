import { useState, type ReactNode } from 'react';
import {
  CheckSquare,
  Database,
  FileSpreadsheet,
  GitCompare,
  Menu,
  X,
} from 'lucide-react';
import type { ArchilExecutionReport, ArchilStatusSummary } from '../../lib/archilAdapter';
import type { LiveServerHealth } from '../../lib/liveStream';
import type { ProofPatchRunResult } from '../../lib/proofpatch';
import { shortHash } from './utils';

export type WorkspaceViewId = 'repair-lab' | 'comparison' | 'archil' | 'review';

interface NavItem {
  id: WorkspaceViewId;
  label: string;
  shortDesc: string;
  icon: typeof FileSpreadsheet;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'repair-lab',
    label: 'Repair Lab',
    shortDesc: 'Ingest & baseline',
    icon: FileSpreadsheet,
  },
  {
    id: 'comparison',
    label: 'Strategy Comparison',
    shortDesc: '3 pipelines side by side',
    icon: GitCompare,
  },
  {
    id: 'archil',
    label: 'Archil Evidence',
    shortDesc: 'Disk write & read proof',
    icon: Database,
  },
  {
    id: 'review',
    label: 'Review & Export',
    shortDesc: 'Approve diffs & audit',
    icon: CheckSquare,
  },
];

interface AppShellProps {
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  datasetName: string;
  runResult: ProofPatchRunResult | null;
  archilStatus: ArchilStatusSummary | null;
  archilReport: ArchilExecutionReport | null;
  isRunningStrategies: boolean;
  serverHealth?: LiveServerHealth | null;
  children: ReactNode;
}

export function AppShell({
  activeView,
  onSelectView,
  datasetName,
  runResult,
  archilStatus,
  archilReport,
  isRunningStrategies,
  serverHealth,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const archilConnected = Boolean(archilReport?.connected);
  const archilConfigured = Boolean(archilReport?.configured ?? archilStatus?.configured);

  const connectionLabel = archilConnected
    ? `Connected · ${archilReport?.diskName || 'proofpatch'}`
    : archilConfigured
      ? isRunningStrategies
        ? 'Connecting to Archil...'
        : 'Configured · Ready'
      : 'Local only (unconfigured)';

  const connectionToneClass = archilConnected
    ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]'
    : archilConfigured
      ? 'border-[#DFE1DC] bg-[#EFEEE9] text-[#515966]'
      : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]';

  const activeNav = NAV_ITEMS.find((item) => item.id === activeView) || NAV_ITEMS[0];

  const handleNavClick = (id: WorkspaceViewId) => {
    onSelectView(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#F7F7F4]">
      <div>
        <div className="border-b border-[#DFE1DC] px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[13px] font-semibold tracking-[0.14em] text-[#171B22]">
                PROOFPATCH
              </p>
              <p className="mt-0.5 text-[13px] text-[#515966]">
                Parallel Repair Lab
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="rounded border border-[#DFE1DC] bg-white p-1.5 text-[#171B22] lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav aria-label="Primary workspace navigation" className="px-3 py-4">
          <p className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#515966]">
            Workspace
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-start gap-2.5 rounded-md px-2.5 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#171B22] ring-1 ring-[#DFE1DC]'
                        : 'text-[#515966] hover:bg-[#EFEEE9] hover:text-[#171B22]'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#3159C9]' : 'text-[#515966]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span
                        className={`block text-[14px] leading-snug ${
                          isActive ? 'font-semibold text-[#171B22]' : 'font-medium'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="block text-[12px] text-[#515966]">
                        {item.shortDesc}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-t border-[#DFE1DC] px-4 py-4 space-y-3">
        <div className={`rounded-md border px-3 py-2 text-[12px] ${connectionToneClass}`}>
          <p className="font-semibold leading-tight">{connectionLabel}</p>
          <p className="mt-1 font-mono text-[11px] opacity-90">
            {archilReport?.diskId || archilStatus?.diskId || 'dsk-00000000002bd87b'}
          </p>
        </div>

        <div className="text-[12px] leading-relaxed text-[#515966]">
          <p className="font-medium text-[#171B22]">Team Midnight Ciphers</p>
          <p>Builder: Laukik Rathod</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#171B22]">
      {/* Mobile / tablet sticky top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#DFE1DC] bg-[#F7F7F4]/95 px-4 py-3 backdrop-blur-xs lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#DFE1DC] bg-white text-[#171B22] cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[#171B22]">
              PROOFPATCH
            </p>
            <p className="truncate text-[13px] text-[#515966]">{activeNav.label}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline font-mono text-[12px] text-[#515966]">
            {datasetName}
          </span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${connectionToneClass}`}
          >
            {archilConnected ? 'Archil Live' : archilConfigured ? 'Archil Ready' : 'Local'}
          </span>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#171B22]/35"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] border-r border-[#DFE1DC] bg-[#F7F7F4] shadow-lg">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Desktop persistent left rail */}
        <aside className="hidden lg:block lg:w-[232px] lg:shrink-0 lg:border-r lg:border-[#DFE1DC]">
          <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Desktop top product bar */}
          <div className="hidden lg:flex items-center justify-between border-b border-[#DFE1DC] bg-white px-8 py-3.5">
            <div className="flex items-center gap-4 min-w-0">
              <span className="text-[14px] font-semibold text-[#171B22]">
                {activeNav.label}
              </span>
              <span className="h-3.5 w-px bg-[#DFE1DC]" aria-hidden="true" />
              <span className="truncate font-mono text-[13px] text-[#515966]">
                {datasetName}
              </span>
              {runResult && (
                <span className="font-mono text-[12px] tabular-nums text-[#515966]">
                  {runResult.originalMetrics.totalRows} rows · SHA-256{' '}
                  {shortHash(runResult.originalMetrics.originalHash, 8, 6)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {serverHealth && (
                <span
                  title={`Last heartbeat: ${serverHealth.lastChecked}`}
                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11px] tabular-nums ${
                    serverHealth.ok
                      ? 'border-[#DFE1DC] bg-[#F7F7F4] text-[#515966]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      serverHealth.ok ? 'bg-[#327B68] animate-pulse' : 'bg-[#991B1B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{serverHealth.ok ? `API ${serverHealth.latencyMs}ms` : 'API offline'}</span>
                </span>
              )}
              {isRunningStrategies && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#3159C9]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3159C9] animate-pulse" />
                  Streaming pipelines...
                </span>
              )}
              <button
                type="button"
                onClick={() => onSelectView('archil')}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[12px] transition-colors cursor-pointer ${connectionToneClass}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    archilConnected
                      ? 'bg-[#166534]'
                      : archilConfigured
                        ? 'bg-[#515966]'
                        : 'bg-[#92400E]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {archilConnected
                    ? `Archil ${archilReport?.diskName || 'proofpatch'} (${archilReport?.branch || 'main'})`
                    : archilConfigured
                      ? `Archil (${archilStatus?.diskId || 'dsk-00000000002bd87b'})`
                      : 'Local Engine'}
                </span>
              </button>
            </div>
          </div>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
