import { useState } from 'react';
import { ChevronDown, ChevronUp, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import type { ArchilExecutionReport, ArchilStatusSummary } from '../../lib/archilAdapter';
import { formatUtcTimestamp, shortHash } from './utils';

interface ArchilEvidenceScreenProps {
  archilStatus: ArchilStatusSummary | null;
  archilReport: ArchilExecutionReport | null;
  checkpointInput: string;
  onChangeCheckpointInput: (value: string) => void;
  isTestingArchil: boolean;
  isRunningStrategies: boolean;
  onVerifyWriteAndRead: () => Promise<void>;
  onRerunStrategiesToArchil: () => Promise<void>;
}

export function ArchilEvidenceScreen({
  archilStatus,
  archilReport,
  checkpointInput,
  onChangeCheckpointInput,
  isTestingArchil,
  isRunningStrategies,
  onVerifyWriteAndRead,
  onRerunStrategiesToArchil,
}: ArchilEvidenceScreenProps) {
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const isConnected = Boolean(archilReport?.connected);
  const isConfigured = Boolean(archilReport?.configured ?? archilStatus?.configured);

  const statusBadge = isConnected
    ? {
        label: 'CONNECTED · VERIFIED',
        cls: 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]',
      }
    : isConfigured
      ? {
          label: 'CONFIGURED · AWAITING RUN',
          cls: 'border-[#DFE1DC] bg-[#EFEEE9] text-[#515966]',
        }
      : {
          label: 'LOCAL MODE (UNCONFIGURED)',
          cls: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
        };

  const diskName = archilReport?.diskName || archilStatus?.diskName || 'proofpatch';
  const diskId = archilReport?.diskId || archilStatus?.diskId || 'dsk-00000000002bd87b';
  const region = archilReport?.region || archilStatus?.region || 'aws-us-east-1';
  const branch = archilReport?.branch || archilStatus?.branch || 'main';
  const sdkPackage = archilStatus?.sdkPackage || 'disk@1.21.1';
  const capabilities = archilReport?.capabilities ?? [];

  const statusStyle = (status: 'OK' | 'WARN' | 'ERROR' | 'UNCONFIGURED') => {
    switch (status) {
      case 'OK':
        return 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]';
      case 'ERROR':
        return 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';
      case 'WARN':
      case 'UNCONFIGURED':
        return 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]';
    }
  };

  return (
    <div className="space-y-8">
      <section className="border-b border-[#DFE1DC] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-[#515966]">
              Infrastructure & Persistence Verification
            </p>
            <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.02em] text-[#171B22] sm:text-[30px]">
              Archil Evidence
            </h1>
            <p className="mt-2 max-w-[70ch] text-[15px] leading-[1.6] text-[#515966]">
              Live verification against the pinned Archil disk. Every write operation is followed
              by a separate client instantiation and SHA-256 read-back check.
            </p>
          </div>
          <span
            className={`shrink-0 rounded border px-3 py-1.5 font-mono text-[12px] font-semibold ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
        </div>
      </section>

      {/* Infrastructure Metadata Grid */}
      <section className="rounded-md border border-[#DFE1DC] bg-white">
        <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#327B68]" aria-hidden="true" />
            <h2 className="text-[17px] font-semibold text-[#171B22]">
              Pinned Disk Identity & Capabilities
            </h2>
          </div>
          <span className="font-mono text-[12px] text-[#515966]">SDK: {sdkPackage}</span>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#DFE1DC] sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div className="px-5 py-4">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
              Disk Name
            </p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-[#171B22]">{diskName}</p>
            <p className="mt-0.5 font-mono text-[12px] text-[#515966]">{diskId}</p>
          </div>

          <div className="px-5 py-4">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
              Active Branch
            </p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-[#171B22]">{branch}</p>
            <p className="mt-0.5 text-[12px] text-[#515966]">
              {archilReport?.branchesCreated && archilReport.branchesCreated.length > 0
                ? `${archilReport.branchesCreated.length} branch(es) forked`
                : 'Isolated file paths on main'}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
              Region & Status
            </p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-[#171B22]">{region}</p>
            <p className="mt-0.5 font-mono text-[12px] text-[#515966]">
              Disk status: {archilReport?.diskStatus || (isConnected ? 'active' : 'not queried')}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#515966]">
              Capabilities
            </p>
            <p className="mt-1 font-mono text-[14px] font-semibold text-[#171B22]">
              {capabilities.length > 0 ? capabilities.join(', ') : 'checkpoints (when live)'}
            </p>
            <p className="mt-0.5 text-[12px] text-[#515966]">
              {archilReport?.readBackVerified ? 'SHA-256 read-back verified' : 'Awaiting read check'}
            </p>
          </div>
        </div>

        {/* Live Action Bar */}
        <div className="border-t border-[#DFE1DC] bg-[#F7F7F4] px-5 py-4 sm:px-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 max-w-md">
            <label
              htmlFor="archil-checkpoint-input"
              className="block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#515966]"
            >
              Optional Checkpoint Name (for branch forks)
            </label>
            <input
              id="archil-checkpoint-input"
              type="text"
              value={checkpointInput}
              onChange={(e) => onChangeCheckpointInput(e.target.value)}
              placeholder="Optional checkpoint (blank = paths on main)"
              className="mt-1.5 w-full rounded-md border border-[#DFE1DC] bg-white px-3 py-2 font-mono text-[13px] text-[#171B22] placeholder:text-[#515966]/70 focus:border-[#3159C9] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void onVerifyWriteAndRead()}
              disabled={isTestingArchil || isRunningStrategies}
              className="inline-flex items-center gap-2 rounded-md border border-[#DFE1DC] bg-white px-4 py-2 text-[14px] font-medium text-[#171B22] hover:bg-[#EFEEE9] disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-[#327B68]" aria-hidden="true" />
              <span>{isTestingArchil ? 'Verifying...' : 'Verify Write + Separate Read'}</span>
            </button>

            <button
              type="button"
              onClick={() => void onRerunStrategiesToArchil()}
              disabled={isRunningStrategies || isTestingArchil}
              className="inline-flex items-center gap-2 rounded-md bg-[#3159C9] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#2647A8] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRunningStrategies ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isRunningStrategies ? 'Persisting...' : 'Re-run Strategies to Archil'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Genuine Write & Separate Read Verification Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFE1DC] pb-3">
            <h2 className="text-[16px] font-semibold text-[#171B22]">
              Execution 1 · Genuine Disk Write
            </h2>
            <span className="font-mono text-[12px] text-[#515966]">disk.putObject</span>
          </div>

          {archilReport?.writeExecution ? (
            <dl className="mt-4 space-y-3 text-[13px]">
              <div>
                <dt className="text-[12px] font-medium text-[#515966]">Written Object Key</dt>
                <dd className="mt-0.5 break-all font-mono text-[#171B22]">
                  {archilReport.writeExecution.key}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[12px] font-medium text-[#515966]">Payload Size</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#171B22]">
                    {archilReport.writeExecution.byteLength} bytes
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-[#515966]">ETag</dt>
                  <dd className="mt-0.5 truncate font-mono text-[#171B22]">
                    {archilReport.writeExecution.etag || '—'}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-[12px] font-medium text-[#515966]">Write SHA-256</dt>
                <dd className="mt-0.5 break-all font-mono text-[12px] leading-relaxed text-[#171B22]">
                  {archilReport.writeExecution.sha256}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-medium text-[#515966]">Recorded At</dt>
                <dd className="mt-0.5 font-mono text-[#515966]">
                  {formatUtcTimestamp(archilReport.writeExecution.timestamp)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-[14px] text-[#515966]">
              Run &ldquo;Verify Write + Separate Read&rdquo; or execute strategies to record a live
              write artifact.
            </p>
          )}
        </section>

        <section className="rounded-md border border-[#DFE1DC] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFE1DC] pb-3">
            <h2 className="text-[16px] font-semibold text-[#171B22]">
              Execution 2 · Separate Client Read
            </h2>
            <span className="font-mono text-[12px] text-[#515966]">
              new Archil() + getObject
            </span>
          </div>

          {archilReport?.readExecution ? (
            <dl className="mt-4 space-y-3 text-[13px]">
              <div>
                <dt className="text-[12px] font-medium text-[#515966]">Read Object Key</dt>
                <dd className="mt-0.5 break-all font-mono text-[#171B22]">
                  {archilReport.readExecution.key}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[12px] font-medium text-[#515966]">Read Size</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#171B22]">
                    {archilReport.readExecution.byteLength} bytes
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-[#515966]">SHA-256 Match</dt>
                  <dd
                    className={`mt-0.5 font-mono font-semibold ${
                      archilReport.readExecution.verified ? 'text-[#166534]' : 'text-[#991B1B]'
                    }`}
                  >
                    {archilReport.readExecution.verified ? 'EXACT MATCH' : 'MISMATCH'}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-[12px] font-medium text-[#515966]">Read-Back SHA-256</dt>
                <dd className="mt-0.5 break-all font-mono text-[12px] leading-relaxed text-[#171B22]">
                  {archilReport.readExecution.sha256}
                </dd>
              </div>
              {archilReport.readExecution.preview && (
                <div>
                  <dt className="text-[12px] font-medium text-[#515966]">Read Preview</dt>
                  <dd className="mt-0.5 truncate rounded bg-[#F7F7F4] px-2.5 py-1.5 font-mono text-[12px] text-[#515966]">
                    {archilReport.readExecution.preview}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="mt-4 text-[14px] text-[#515966]">
              No separate read verification recorded yet.
            </p>
          )}
        </section>
      </div>

      {/* Chronological Engineering Activity Stream */}
      <section className="rounded-md border border-[#DFE1DC] bg-white">
        <div className="border-b border-[#DFE1DC] px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#171B22]">
              Chronological Execution Log
            </h2>
            <p className="mt-0.5 text-[13px] text-[#515966]">
              {archilReport?.branchSupport ||
                archilStatus?.branchingNote ||
                'Actual SDK operations executed during persistence'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDetailsExpanded((prev) => !prev)}
            aria-expanded={detailsExpanded}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DFE1DC] bg-white px-3 py-1.5 text-[13px] font-medium text-[#171B22] hover:bg-[#EFEEE9] cursor-pointer"
          >
            {detailsExpanded ? (
              <>
                <ChevronUp className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                <span>Hide Details</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 text-[#515966]" aria-hidden="true" />
                <span>Expand Details</span>
              </>
            )}
          </button>
        </div>

        <ul className="divide-y divide-[#DFE1DC]">
          {(archilReport?.events ?? []).map((ev, idx) => (
            <li
              key={`${ev.step}-${idx}`}
              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-6"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`mt-0.5 shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusStyle(
                    ev.status
                  )}`}
                >
                  {ev.status}
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-semibold text-[#171B22]">{ev.step}</p>
                  <p className="mt-0.5 text-[14px] text-[#515966] break-words">{ev.detail}</p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[12px] text-[#515966]">
                {formatUtcTimestamp(ev.timestamp)}
              </span>
            </li>
          ))}
          {(!archilReport || archilReport.events.length === 0) && (
            <li className="px-5 py-4 text-[14px] text-[#515966] sm:px-6">
              No Archil SDK events recorded yet.
            </li>
          )}
        </ul>

        {detailsExpanded && (
          <div className="border-t border-[#DFE1DC] bg-[#F7F7F4] px-5 py-5 sm:px-6 space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div>
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                  Persisted Object Keys ({archilReport?.persistedKeys.length ?? 0})
                </h3>
                <ul className="mt-2 space-y-1.5 rounded border border-[#DFE1DC] bg-white p-3 font-mono text-[12px] text-[#171B22]">
                  {archilReport && archilReport.persistedKeys.length > 0 ? (
                    archilReport.persistedKeys.map((k) => (
                      <li key={k} className="break-all">
                        {k}
                      </li>
                    ))
                  ) : (
                    <li className="text-[#515966]">None recorded yet.</li>
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#515966]">
                  Branch Fork Records ({archilReport?.branchesCreated.length ?? 0})
                </h3>
                <div className="mt-2 rounded border border-[#DFE1DC] bg-white p-3 text-[13px] text-[#515966]">
                  {archilReport && archilReport.branchesCreated.length > 0 ? (
                    <ul className="space-y-1.5 font-mono text-[12px] text-[#171B22]">
                      {archilReport.branchesCreated.map((b) => (
                        <li key={b.branchName}>
                          {b.strategyId}: {b.branchName} ({shortHash(b.filesystemId, 8, 4)}) from{' '}
                          {b.fromCheckpoint}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>
                      No separate branch forks were created in this run (no committed checkpoint
                      specified). Strategy artifacts are stored under isolated paths on branch{' '}
                      <code className="font-mono text-[#171B22]">{branch}</code>.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {archilStatus?.securityBoundaryNote && (
              <p className="text-[13px] text-[#515966]">
                <strong className="font-semibold text-[#171B22]">Security note:</strong>{' '}
                {archilStatus.securityBoundaryNote}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
