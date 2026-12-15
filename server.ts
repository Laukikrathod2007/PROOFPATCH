import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { validateJoinForm } from './src/lib/hackathon.ts';
import { classifyApiError, parseInteraction, type RawInteraction } from './src/lib/research.ts';
import { MESSY_CUSTOMER_ORDERS_CSV, runProofPatchStrategies } from './src/lib/proofpatch.ts';
import {
  getArchilStatusSummary,
  persistProofPatchRunToArchil,
  runArchilPersistenceTest,
} from './src/lib/archilAdapter.ts';

const app = express();
app.use(express.json({ limit: '1mb' }));

interface RegisteredBuilder {
  name: string;
  email: string;
  agentIdea: string;
  confirmationCode: string;
  createdAt: string;
}

const registeredBuilders: RegisteredBuilder[] = [];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

app.get('/api/health', (_req, res) => {
  const archilStatus = getArchilStatusSummary();
  res.json({
    ok: true,
    hasApiKey: Boolean(getGeminiClient()),
    archilConfigured: archilStatus.configured,
    archilRegion: archilStatus.region,
    archilDiskName: archilStatus.diskName,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/archil/status', (_req, res) => {
  res.json(getArchilStatusSummary());
});

app.post('/api/archil/persistence-test', async (req, res) => {
  const datasetCsv =
    typeof req.body?.datasetCsv === 'string' && req.body.datasetCsv.trim().length > 0
      ? req.body.datasetCsv
      : MESSY_CUSTOMER_ORDERS_CSV;
  const preferredDiskId =
    typeof req.body?.diskId === 'string' && req.body.diskId.trim().length > 0
      ? req.body.diskId.trim()
      : undefined;

  const report = await runArchilPersistenceTest(datasetCsv, preferredDiskId);
  res.json(report);
});

app.post('/api/proofpatch/run', async (req, res) => {
  const datasetCsv =
    typeof req.body?.datasetCsv === 'string' && req.body.datasetCsv.trim().length > 0
      ? req.body.datasetCsv
      : MESSY_CUSTOMER_ORDERS_CSV;
  const datasetName =
    typeof req.body?.datasetName === 'string' && req.body.datasetName.trim().length > 0
      ? req.body.datasetName.trim()
      : 'customer_orders.csv';
  const preferredDiskId =
    typeof req.body?.diskId === 'string' && req.body.diskId.trim().length > 0
      ? req.body.diskId.trim()
      : undefined;
  const fromCheckpoint =
    typeof req.body?.fromCheckpoint === 'string' && req.body.fromCheckpoint.trim().length > 0
      ? req.body.fromCheckpoint.trim()
      : undefined;

  try {
    const run = await runProofPatchStrategies(datasetCsv, datasetName);
    const archil = await persistProofPatchRunToArchil(run, preferredDiskId, fromCheckpoint);
    res.json({ run, archil });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to parse CSV dataset.';
    res.status(400).json({ error: msg });
  }
});

// Real-time Server-Sent Events (SSE) endpoint streaming every actual step as it completes
app.post('/api/proofpatch/stream', async (req, res) => {
  const datasetCsv =
    typeof req.body?.datasetCsv === 'string' && req.body.datasetCsv.trim().length > 0
      ? req.body.datasetCsv
      : MESSY_CUSTOMER_ORDERS_CSV;
  const datasetName =
    typeof req.body?.datasetName === 'string' && req.body.datasetName.trim().length > 0
      ? req.body.datasetName.trim()
      : 'customer_orders.csv';
  const preferredDiskId =
    typeof req.body?.diskId === 'string' && req.body.diskId.trim().length > 0
      ? req.body.diskId.trim()
      : undefined;
  const fromCheckpoint =
    typeof req.body?.fromCheckpoint === 'string' && req.body.fromCheckpoint.trim().length > 0
      ? req.body.fromCheckpoint.trim()
      : undefined;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (type: string, payload: Record<string, unknown>) => {
    if (res.writableEnded) return;
    res.write(`event: ${type}\n`);
    res.write(`data: ${JSON.stringify({ ...payload, timestamp: new Date().toISOString() })}\n\n`);
  };

  try {
    const t0 = performance.now();
    sendEvent('stage', {
      id: 'parse',
      label: 'Parsing & hashing immutable baseline CSV',
      status: 'running',
      detail: `Reading ${datasetName}...`,
    });

    const run = await runProofPatchStrategies(datasetCsv, datasetName);
    const engineMs = Math.round((performance.now() - t0) * 10) / 10;

    sendEvent('stage', {
      id: 'parse',
      label: 'Baseline SHA-256 verified',
      status: 'ok',
      durationMs: engineMs,
      detail: `${run.originalMetrics.totalRows} rows · SHA-256 ${run.originalMetrics.originalHash.slice(0, 16)}... · ${run.originalMetrics.validationIssues.length} baseline issue(s)`,
    });

    for (const s of run.strategies) {
      sendEvent('strategy', {
        id: s.id,
        name: s.name,
        status: 'ok',
        detail: `${s.metrics.rowsRetained}/${s.metrics.totalRows} rows retained · ${s.metrics.modificationCount} edit(s) · ${s.metrics.categoryConsistencyPct}% categories · ${s.flaggedRecords.length} flagged · SHA-256 ${s.metrics.outputHash.slice(0, 12)}...`,
        outputHash: s.metrics.outputHash,
        modificationCount: s.metrics.modificationCount,
        flaggedCount: s.flaggedRecords.length,
        categoryConsistencyPct: s.metrics.categoryConsistencyPct,
      });
    }

    sendEvent('stage', {
      id: 'archil',
      label: 'Running Archil persistence & read-back verification',
      status: 'running',
      detail: fromCheckpoint
        ? `Attempting checkpoint branch fork from "${fromCheckpoint}"...`
        : 'Checking Archil configuration and persisting artifacts...',
    });

    const tArchil = performance.now();
    const archil = await persistProofPatchRunToArchil(
      run,
      preferredDiskId,
      fromCheckpoint,
      (ev) => {
        sendEvent('archil_event', {
          step: ev.step,
          status: ev.status.toLowerCase(),
          detail: ev.detail,
        });
      }
    );
    const archilMs = Math.round((performance.now() - tArchil) * 10) / 10;

    sendEvent('stage', {
      id: 'archil',
      label: archil.connected ? 'Archil read-back verified' : 'Completed in local-only mode',
      status: archil.connected ? 'ok' : 'warn',
      durationMs: archilMs,
      detail: archil.connected
        ? `Verified on disk "${archil.diskName}" (${archil.diskId}) · ${archil.persistedKeys.length} object(s) persisted.`
        : 'Deterministic engine succeeded cleanly (set ARCHIL_API_KEY for live cloud disk persistence).',
    });

    sendEvent('complete', {
      run,
      archil,
      totalMs: Math.round((performance.now() - t0) * 10) / 10,
    });
    res.end();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to parse CSV dataset.';
    sendEvent('error', { error: msg });
    res.end();
  }
});

app.post('/api/join', (req, res) => {
  const { name = '', email = '', agentIdea = '' } = req.body ?? {};
  const validation = validateJoinForm({
    name: String(name),
    email: String(email),
    agentIdea: String(agentIdea),
  });

  if (!validation.valid) {
    res.status(400).json({ error: 'Please fix the highlighted fields.', errors: validation.errors });
    return;
  }

  const confirmationCode = `ARCHIL-${Math.random().toString(36).slice(2, 6).toUpperCase()}-100`;
  const entry: RegisteredBuilder = {
    name: String(name).trim(),
    email: String(email).trim(),
    agentIdea: String(agentIdea).trim(),
    confirmationCode,
    createdAt: new Date().toISOString(),
  };
  registeredBuilders.push(entry);

  res.status(201).json({
    ok: true,
    confirmationCode,
    creditsGranted: 100,
    participant: {
      name: entry.name,
      email: entry.email,
      agentIdea: entry.agentIdea,
    },
  });
});

app.post('/api/research', async (req, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const collaborativePlanning = Boolean(req.body?.collaborativePlanning);
  const previousInteractionId =
    typeof req.body?.previousInteractionId === 'string'
      ? req.body.previousInteractionId.trim()
      : '';

  if (prompt.length < 5) {
    res.status(400).json({
      error: 'Please enter a research question (at least 5 characters).',
      code: 'INVALID_PROMPT',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(400).json({
      error:
        'No Gemini API key is configured. Please select a billing-enabled API key in Settings > Secrets to run Deep Research.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      input: prompt,
      agent: 'deep-research-preview-04-2026',
      background: true,
      agent_config: {
        type: 'deep-research',
        thinking_summaries: 'auto',
        collaborative_planning: collaborativePlanning,
      },
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
    });

    res.status(201).json({
      interactionId: interaction.id,
      status: interaction.status,
      collaborativePlanning,
    });
  } catch (err) {
    const classified = classifyApiError(err);
    res.status(classified.status).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

app.post('/api/research/:id/followup', async (req, res) => {
  const previousInteractionId = req.params.id?.trim();
  const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  const mode = req.body?.mode === 'qa' ? 'qa' : 'deep-research';
  const collaborativePlanning = Boolean(req.body?.collaborativePlanning);

  if (!previousInteractionId || input.length < 2) {
    res.status(400).json({
      error: 'Provide a valid interaction ID and follow-up message.',
      code: 'INVALID_FOLLOWUP',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(400).json({
      error:
        'No Gemini API key is configured. Please select a billing-enabled API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    if (mode === 'qa') {
      const interaction = await ai.interactions.create({
        input,
        model: 'gemini-4-neon',
        previous_interaction_id: previousInteractionId,
      });
      res.status(201).json({
        interactionId: interaction.id,
        status: interaction.status,
        parsed: parseInteraction(interaction as unknown as RawInteraction),
      });
      return;
    }

    const interaction = await ai.interactions.create({
      input,
      agent: 'deep-research-preview-04-2026',
      background: true,
      previous_interaction_id: previousInteractionId,
      agent_config: {
        type: 'deep-research',
        thinking_summaries: 'auto',
        collaborative_planning: collaborativePlanning,
      },
    });

    res.status(201).json({
      interactionId: interaction.id,
      status: interaction.status,
      collaborativePlanning,
    });
  } catch (err) {
    const classified = classifyApiError(err);
    res.status(classified.status).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

app.get('/api/research/:id', async (req, res) => {
  const interactionId = req.params.id?.trim();
  if (!interactionId) {
    res.status(400).json({ error: 'Interaction ID is required.', code: 'MISSING_ID' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(400).json({
      error:
        'No Gemini API key is configured. Please select a billing-enabled API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.get(interactionId);
    const parsed = parseInteraction(interaction as unknown as RawInteraction);
    res.json(parsed);
  } catch (err) {
    const classified = classifyApiError(err);
    res.status(classified.status).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

function resolveRequestedPort(): { port: number; explicit: boolean } {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) return { port: parsed, explicit: true };
    } else if ((arg === '--port' || arg === '-p') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) return { port: parsed, explicit: true };
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0) {
    return { port: envPort, explicit: true };
  }
  return { port: 3000, explicit: false };
}

async function startServer() {
  const { port: initialPort, explicit } = resolveRequestedPort();
  const isAiStudioManaged = Boolean(process.env.CONTROL_PLANE_API_DIR);
  let viteServer: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const listenWithFallback = (candidatePort: number, remainingAttempts: number) => {
    const httpServer = app.listen(candidatePort, '0.0.0.0', () => {
      console.log(`ProofPatch server listening on http://localhost:${candidatePort}`);
    });

    httpServer.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        if (!isAiStudioManaged && !explicit && remainingAttempts > 0) {
          console.warn(
            `Port ${candidatePort} is already occupied; trying http://localhost:${candidatePort + 1}...`
          );
          listenWithFallback(candidatePort + 1, remainingAttempts - 1);
          return;
        }
        console.error(
          `Port ${candidatePort} is already occupied. Run \`npm run dev:alt\` or \`npx tsx server.ts --port 3001\` to launch ProofPatch on another port.`
        );
        process.exit(1);
      }
      throw err;
    });

    const shutdown = async () => {
      httpServer.closeAllConnections?.();
      httpServer.close(() => {
        void (viteServer ? viteServer.close() : Promise.resolve()).finally(() => {
          process.exit(0);
        });
      });
      setTimeout(() => process.exit(0), 1500).unref();
    };

    process.once('SIGTERM', () => void shutdown());
    process.once('SIGINT', () => void shutdown());
  };

  listenWithFallback(initialPort, 10);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
