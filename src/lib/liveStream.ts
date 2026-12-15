export type LiveEventStatus = 'running' | 'ok' | 'warn' | 'error' | 'unconfigured';

export interface LiveStreamEvent {
  id: string;
  kind: 'stage' | 'strategy' | 'archil_event' | 'complete' | 'error';
  label: string;
  status: LiveEventStatus;
  detail: string;
  durationMs?: number;
  timestamp: string;
}

export interface LiveServerHealth {
  ok: boolean;
  latencyMs: number;
  archilConfigured: boolean;
  lastChecked: string;
}
