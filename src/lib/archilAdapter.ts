import { Archil, type Disk } from 'disk';
import { sha256Hex, type ProofPatchRunResult } from './proofpatch';

export const PINNED_ARCHIL_DISK_ID = 'dsk-00000000002bd87b';
export const PINNED_ARCHIL_DISK_NAME = 'proofpatch';
export const PINNED_ARCHIL_BRANCH = 'main';
export const PINNED_ARCHIL_REGION = 'aws-us-east-1';

export interface ArchilEvidenceEvent {
  step: string;
  status: 'OK' | 'WARN' | 'ERROR' | 'UNCONFIGURED';
  detail: string;
  timestamp: string;
}

export interface ArchilExecutionStepResult {
  key: string;
  byteLength: number;
  sha256: string;
  etag?: string;
  verified?: boolean;
  preview?: string;
  timestamp: string;
}

export interface ArchilExecutionReport {
  configured: boolean;
  connected: boolean;
  mode: 'live-archil' | 'local-only';
  region: string;
  diskId: string;
  diskName: string;
  branch: string;
  diskStatus?: string;
  capabilities?: string[];
  topLevelObjects?: string[];
  branchSupport: string;
  branchesCreated: Array<{
    strategyId: string;
    branchName: string;
    filesystemId: string;
    fromCheckpoint: string;
  }>;
  persistedKeys: string[];
  readBackVerified: boolean;
  writeExecution?: ArchilExecutionStepResult;
  readExecution?: ArchilExecutionStepResult;
  events: ArchilEvidenceEvent[];
}

export interface ArchilStatusSummary {
  configured: boolean;
  region: string;
  diskId: string;
  diskName: string;
  branch: string;
  sdkPackage: string;
  verifiedMethods: string[];
  branchingNote: string;
  securityBoundaryNote: string;
}

export function getArchilConfig(): {
  apiKey: string | null;
  region: string;
  diskId: string;
  branch: string;
} {
  const apiKey = process.env.ARCHIL_API_KEY?.trim() || null;
  const rawRegion = process.env.ARCHIL_REGION?.trim() || PINNED_ARCHIL_REGION;
  // Dashboard displays "us-east-1"; Archil API/SDK expects "aws-us-east-1".
  const region = rawRegion === 'us-east-1' ? 'aws-us-east-1' : rawRegion;
  const diskId = process.env.ARCHIL_DISK_ID?.trim() || PINNED_ARCHIL_DISK_ID;
  const branch = process.env.ARCHIL_BRANCH?.trim() || PINNED_ARCHIL_BRANCH;
  return { apiKey, region, diskId, branch };
}

export function getArchilStatusSummary(): ArchilStatusSummary {
  const { apiKey, region, diskId, branch } = getArchilConfig();
  return {
    configured: Boolean(apiKey),
    region,
    diskId,
    diskName: PINNED_ARCHIL_DISK_NAME,
    branch,
    sdkPackage: 'disk@1.21.1',
    verifiedMethods: [
      'new Archil({ apiKey, region })',
      'client.disks.get(diskId) — pinned to existing disk, never creates a new disk',
      'disk.listObjects / disk.putObject / disk.getObject',
      'disk.listBranches / disk.getBranch / disk.createBranch',
    ],
    branchingNote:
      'Pinned strictly to existing disk "proofpatch" (dsk-00000000002bd87b, branch "main"). New branch forks via disk.createBranch({ name, fromCheckpoint }) require an existing committed checkpoint name.',
    securityBoundaryNote:
      'Separate Archil branches isolate writes between repair strategies for experiment comparison, and do not constitute a security boundary.',
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

async function getExistingPinnedDisk(
  client: Archil,
  preferredDiskId?: string
): Promise<Disk> {
  const { diskId } = getArchilConfig();
  const targetId = preferredDiskId?.trim() || diskId;
  // Important: never create another disk. Always retrieve the user's existing disk by ID.
  return client.disks.get(targetId);
}

export async function runArchilPersistenceTest(
  datasetCsv: string,
  preferredDiskId?: string
): Promise<ArchilExecutionReport> {
  const { apiKey, region, diskId, branch } = getArchilConfig();
  const targetDiskId = preferredDiskId?.trim() || diskId;
  const events: ArchilEvidenceEvent[] = [];

  if (!apiKey) {
    events.push({
      step: 'Check ARCHIL_API_KEY',
      status: 'UNCONFIGURED',
      detail:
        `ARCHIL_API_KEY is not set in server Secrets or .env. Add ARCHIL_API_KEY and ARCHIL_REGION="${region}" in Secrets to connect ProofPatch to existing disk "${PINNED_ARCHIL_DISK_NAME}" (${targetDiskId}).`,
      timestamp: nowIso(),
    });
    return {
      configured: false,
      connected: false,
      mode: 'local-only',
      region,
      diskId: targetDiskId,
      diskName: PINNED_ARCHIL_DISK_NAME,
      branch,
      branchSupport:
        `Not connected yet: waiting for ARCHIL_API_KEY in server Secrets for disk "${PINNED_ARCHIL_DISK_NAME}" (${targetDiskId}).`,
      branchesCreated: [],
      persistedKeys: [],
      readBackVerified: false,
      events,
    };
  }

  const persistedKeys: string[] = [];

  try {
    // Execution 1 (Write): authenticate with client #1, retrieve existing disk, inspect top-level keys, write artifact.
    const writeClient = new Archil({ apiKey, region });
    const writeDisk = await getExistingPinnedDisk(writeClient, targetDiskId);

    events.push({
      step: 'archil.disks.get (existing disk)',
      status: 'OK',
      detail: `Connected to existing disk "${writeDisk.name}" (${writeDisk.id}) in ${writeDisk.region} [status: ${writeDisk.status}].`,
      timestamp: nowIso(),
    });

    const topListing = await writeDisk.listObjects('', { singlePage: true, limit: 50 });
    const topLevelObjects = [
      ...topListing.commonPrefixes,
      ...topListing.objects.map((o) => o.key),
    ];

    events.push({
      step: 'disk.listObjects (top-level inspection)',
      status: 'OK',
      detail:
        topLevelObjects.length > 0
          ? `Found ${topLevelObjects.length} existing entry/entries: ${topLevelObjects.slice(0, 10).join(', ')}`
          : 'Disk is currently empty at top level.',
      timestamp: nowIso(),
    });

    let branchDetail = branch;
    try {
      const branchInfo = await writeDisk.getBranch(branch);
      branchDetail = `${branchInfo.branch_name} (${branchInfo.filesystem_id})`;
      events.push({
        step: `disk.getBranch ("${branch}")`,
        status: 'OK',
        detail: `Verified branch "${branchInfo.branch_name}" on filesystem ${branchInfo.filesystem_id}.`,
        timestamp: nowIso(),
      });
    } catch {
      const branches = await writeDisk.listBranches();
      events.push({
        step: 'disk.listBranches',
        status: 'OK',
        detail: `Listed ${branches.length} additional branch(es) on root disk "${writeDisk.name}" (${branch} is active root).`,
        timestamp: nowIso(),
      });
    }

    const runId = nowIso().replace(/[:.]/g, '-');
    const writeKey = `workspace/proofpatch/verify-${runId}.csv`;
    const putRes = await writeDisk.putObject(writeKey, datasetCsv, 'text/csv');
    const writtenSha = await sha256Hex(datasetCsv);
    const writtenBytes = Buffer.byteLength(datasetCsv, 'utf8');
    persistedKeys.push(writeKey);

    const writeExecution: ArchilExecutionStepResult = {
      key: writeKey,
      byteLength: writtenBytes,
      sha256: writtenSha,
      etag: putRes.etag,
      timestamp: nowIso(),
    };

    events.push({
      step: 'Execution 1 · disk.putObject (genuine write)',
      status: 'OK',
      detail: `Wrote ${writeKey} (${writtenBytes} bytes, SHA-256 ${writtenSha.slice(0, 16)}..., etag: ${putRes.etag || 'none'}).`,
      timestamp: writeExecution.timestamp,
    });

    // Execution 2 (Separate Read): brand-new Archil client instance and fresh disks.get() call.
    const readClient = new Archil({ apiKey, region });
    const readDisk = await readClient.disks.get(writeDisk.id);
    const readBytes = await readDisk.getObject(writeKey);
    const readText = new TextDecoder().decode(readBytes);
    const readSha = await sha256Hex(readText);
    const readBackVerified = readSha === writtenSha && readText === datasetCsv;

    const readExecution: ArchilExecutionStepResult = {
      key: writeKey,
      byteLength: readBytes.byteLength,
      sha256: readSha,
      verified: readBackVerified,
      preview: readText.split('\n').slice(0, 2).join(' | '),
      timestamp: nowIso(),
    };

    events.push({
      step: 'Execution 2 · separate client disks.get + getObject (read verification)',
      status: readBackVerified ? 'OK' : 'ERROR',
      detail: readBackVerified
        ? `Separate Archil client opened ${readDisk.id}, read ${writeKey} (${readBytes.byteLength} bytes), and verified exact SHA-256 match (${readSha.slice(0, 16)}...).`
        : `Read-back SHA-256 mismatch: expected ${writtenSha}, got ${readSha}.`,
      timestamp: readExecution.timestamp,
    });

    const capabilities = writeDisk.capabilities ? [...writeDisk.capabilities] : [];
    return {
      configured: true,
      connected: true,
      mode: 'live-archil',
      region: writeDisk.region,
      diskId: writeDisk.id,
      diskName: writeDisk.name,
      branch: branchDetail,
      diskStatus: writeDisk.status,
      capabilities,
      topLevelObjects,
      branchSupport: capabilities.includes('checkpoints')
        ? `Connected to "${writeDisk.name}" (${writeDisk.id}) on branch "${branch}". Disk supports checkpoints & disk.createBranch({ name, fromCheckpoint }).`
        : `Connected to "${writeDisk.name}" (${writeDisk.id}) on branch "${branch}". Parallel strategy writes are persisted cleanly in isolated paths under workspace/proofpatch/.`,
      branchesCreated: [],
      persistedKeys,
      readBackVerified,
      writeExecution,
      readExecution,
      events,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    events.push({
      step: 'Archil SDK connection failed',
      status: 'ERROR',
      detail: msg,
      timestamp: nowIso(),
    });
    return {
      configured: true,
      connected: false,
      mode: 'local-only',
      region,
      diskId: targetDiskId,
      diskName: PINNED_ARCHIL_DISK_NAME,
      branch,
      branchSupport: `Archil connection error: ${msg}`,
      branchesCreated: [],
      persistedKeys,
      readBackVerified: false,
      events,
    };
  }
}

export async function persistProofPatchRunToArchil(
  run: ProofPatchRunResult,
  preferredDiskId?: string,
  fromCheckpoint?: string,
  onEvent?: (event: ArchilEvidenceEvent) => void
): Promise<ArchilExecutionReport> {
  const { apiKey, region, diskId, branch } = getArchilConfig();
  const targetDiskId = preferredDiskId?.trim() || diskId;

  if (!apiKey) {
    const report = await runArchilPersistenceTest(run.originalCsv, targetDiskId);
    report.events.forEach((ev) => onEvent?.(ev));
    return report;
  }

  const writeClient = new Archil({ apiKey, region });
  const events: ArchilEvidenceEvent[] = [];
  const pushEvent = (event: ArchilEvidenceEvent) => {
    events.push(event);
    onEvent?.(event);
  };
  const persistedKeys: string[] = [];
  const branchesCreated: ArchilExecutionReport['branchesCreated'] = [];

  try {
    const disk = await getExistingPinnedDisk(writeClient, targetDiskId);
    pushEvent({
      step: 'archil.disks.get (existing disk)',
      status: 'OK',
      detail: `Opened existing disk "${disk.name}" (${disk.id}) in ${disk.region}.`,
      timestamp: nowIso(),
    });

    const runPrefix = `workspace/proofpatch/runs/${run.originalMetrics.originalHash.slice(0, 12)}`;
    const origKey = `${runPrefix}/original.csv`;
    const putOrig = await disk.putObject(origKey, run.originalCsv, 'text/csv');
    persistedKeys.push(origKey);

    const writeExecution: ArchilExecutionStepResult = {
      key: origKey,
      byteLength: Buffer.byteLength(run.originalCsv, 'utf8'),
      sha256: run.originalMetrics.originalHash,
      etag: putOrig.etag,
      timestamp: nowIso(),
    };

    pushEvent({
      step: 'Execution 1 · disk.putObject (original seed)',
      status: 'OK',
      detail: `Wrote ${origKey} (${writeExecution.byteLength} bytes, SHA-256 ${run.originalMetrics.originalHash.slice(0, 16)}...).`,
      timestamp: writeExecution.timestamp,
    });

    // Separate client read verification
    const readClient = new Archil({ apiKey, region });
    const reopenedDisk = await readClient.disks.get(disk.id);
    const readBytes = await reopenedDisk.getObject(origKey);
    const readBack = new TextDecoder().decode(readBytes);
    const readSha = await sha256Hex(readBack);
    const readBackVerified = readSha === run.originalMetrics.originalHash;

    const readExecution: ArchilExecutionStepResult = {
      key: origKey,
      byteLength: readBytes.byteLength,
      sha256: readSha,
      verified: readBackVerified,
      preview: readBack.split('\n').slice(0, 2).join(' | '),
      timestamp: nowIso(),
    };

    pushEvent({
      step: 'Execution 2 · separate client disks.get + getObject (seed verify)',
      status: readBackVerified ? 'OK' : 'ERROR',
      detail: readBackVerified
        ? `Separate client verified ${origKey} on ${reopenedDisk.id} (${readBytes.byteLength} bytes, SHA-256 matched).`
        : `Hash mismatch reading back ${origKey}: got ${readSha}.`,
      timestamp: readExecution.timestamp,
    });

    const checkpointName = fromCheckpoint?.trim();
    if (checkpointName) {
      for (const strategy of run.strategies) {
        const branchName = `proofpatch-${strategy.id}-${run.originalMetrics.originalHash.slice(0, 6)}`;
        try {
          const createdBranch = await disk.createBranch({
            name: branchName,
            fromCheckpoint: checkpointName,
          });
          const branchDisk = await readClient.disks.get(createdBranch.filesystem_id);
          const branchKey = `${runPrefix}/repaired.csv`;
          await branchDisk.putObject(branchKey, strategy.csvOutput, 'text/csv');
          const branchReadText = new TextDecoder().decode(await branchDisk.getObject(branchKey));
          const branchReadHash = await sha256Hex(branchReadText);
          const branchVerified = branchReadHash === strategy.metrics.outputHash;
          persistedKeys.push(`${createdBranch.branch_name}:${branchKey}`);
          branchesCreated.push({
            strategyId: strategy.id,
            branchName: createdBranch.branch_name,
            filesystemId: createdBranch.filesystem_id,
            fromCheckpoint: createdBranch.from_checkpoint_name,
          });
          pushEvent({
            step: `disk.createBranch + getObject (${strategy.id})`,
            status: branchVerified ? 'OK' : 'ERROR',
            detail: `Created branch "${createdBranch.branch_name}" (${createdBranch.filesystem_id}) from checkpoint "${checkpointName}" and verified SHA-256.`,
            timestamp: nowIso(),
          });
        } catch (branchErr) {
          const msg = branchErr instanceof Error ? branchErr.message : String(branchErr);
          pushEvent({
            step: `disk.createBranch (${strategy.id})`,
            status: 'WARN',
            detail: `Could not branch from checkpoint "${checkpointName}": ${msg}. Persisting to isolated strategy path on disk "${disk.name}" instead.`,
            timestamp: nowIso(),
          });
          const fallbackKey = `${runPrefix}/strategies/${strategy.id}.csv`;
          await disk.putObject(fallbackKey, strategy.csvOutput, 'text/csv');
          persistedKeys.push(fallbackKey);
        }
      }
    } else {
      for (const strategy of run.strategies) {
        const strategyKey = `${runPrefix}/strategies/${strategy.id}.csv`;
        await disk.putObject(strategyKey, strategy.csvOutput, 'text/csv');
        const strategyReadText = new TextDecoder().decode(await reopenedDisk.getObject(strategyKey));
        const strategyReadHash = await sha256Hex(strategyReadText);
        const strategyVerified = strategyReadHash === strategy.metrics.outputHash;
        persistedKeys.push(strategyKey);
        pushEvent({
          step: `disk.putObject + separate getObject (${strategy.id})`,
          status: strategyVerified ? 'OK' : 'ERROR',
          detail: `Wrote ${strategyKey} and verified separate read-back SHA-256 ${strategyReadHash.slice(0, 16)}...`,
          timestamp: nowIso(),
        });
      }
    }

    return {
      configured: true,
      connected: true,
      mode: 'live-archil',
      region: disk.region,
      diskId: disk.id,
      diskName: disk.name,
      branch,
      diskStatus: disk.status,
      capabilities: disk.capabilities ? [...disk.capabilities] : [],
      branchSupport:
        branchesCreated.length > 0
          ? `Created ${branchesCreated.length} isolated Archil branches on "${disk.name}" (${disk.id}) from checkpoint "${checkpointName}".`
          : `Connected to existing disk "${disk.name}" (${disk.id}, branch "${branch}"); parallel strategy paths written under ${runPrefix}/strategies/.`,
      branchesCreated,
      persistedKeys,
      readBackVerified,
      writeExecution,
      readExecution,
      events,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    pushEvent({
      step: 'Archil persistence error',
      status: 'ERROR',
      detail: msg,
      timestamp: nowIso(),
    });
    return {
      configured: true,
      connected: false,
      mode: 'local-only',
      region,
      diskId: targetDiskId,
      diskName: PINNED_ARCHIL_DISK_NAME,
      branch,
      branchSupport: `Archil error: ${msg}`,
      branchesCreated,
      persistedKeys,
      readBackVerified: false,
      events,
    };
  }
}
