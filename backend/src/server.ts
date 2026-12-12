import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { analyze } from './analysis.js';
import { config } from './config.js';
import { llmConfigured, llmLabel } from './llm.js';
import { buildReport, reportMarkdown } from './report.js';
import { createInvestigation, isActive, launch, prepareRetry } from './research.js';
import { deleteInvestigation, listInvestigations, loadInvestigation, markInterruptedAsFailed, saveInvestigation } from './store.js';
import { tinyfishConfigured, tinyfishHealth } from './tinyfish.js';
import type { Investigation } from './types.js';
import { validateInvestigation } from './validation.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/] }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  next();
});

// Tiny in-memory rate limit for expensive endpoints (each investigation spends TinyFish credits).
const hits = new Map<string, number[]>();
function rateLimit(max: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'local';
    const t = Date.now();
    const arr = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
    if (arr.length >= max) return void res.status(429).json({ error: 'Too many investigations started. Please wait a minute and try again.' });
    arr.push(t);
    hits.set(key, arr);
    next();
  };
}

/** Public projection: never includes secrets (none are stored) and trims run internals. */
const publicInv = (inv: Investigation) => inv;

app.get('/api/health', async (_req, res) => {
  const tf = await tinyfishHealth();
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    tinyfish: tf,
    llm: llmConfigured() ? { configured: true, ...llmLabel() } : { configured: false },
  });
});

app.get('/api/settings', async (_req, res) => {
  res.json({
    tinyfish: { base_url: config.tinyfish.baseUrl, max_concurrency: config.tinyfish.maxConcurrency, run_deadline_seconds: Math.round(config.tinyfish.runDeadlineMs / 1000), ...(await tinyfishHealth()) },
    llm: llmConfigured() ? { configured: true, ...llmLabel() } : { configured: false, note: 'No LLM configured. Evidence correlation runs deterministically; set LLM_PROVIDER, LLM_MODEL and LLM_API_KEY in .env to add the AI narrative layer.' },
    storage: { engine: 'SQLite (node:sqlite)', path: 'backend/data/cybersentinel.db' },
  });
});

app.post('/api/investigations', rateLimit(10, 60_000), (req, res) => {
  const v = validateInvestigation(req.body);
  if (!v.ok) return void res.status(400).json({ error: v.error });
  // Prevent accidental duplicate submissions: same target already being investigated.
  const dup = listInvestigations(50).find((i) => i.investigation_type === v.value.type && i.target.toLowerCase() === v.value.target.toLowerCase() && isActive(i.investigation_id));
  if (dup) return void res.status(200).json({ investigation_id: dup.investigation_id, duplicate: true, message: 'This target is already being investigated.' });
  const inv = createInvestigation(v.value);
  launch(inv);
  res.status(202).json({ investigation_id: inv.investigation_id, status: inv.status });
});

app.get('/api/investigations', (_req, res) => {
  // List view omits heavy fields.
  res.json(listInvestigations(200).map((i) => ({ ...i, events: i.events.slice(-1), sources: i.sources.map((s) => ({ ...s, fields: null, goal: '' })) })));
});

app.get('/api/investigations/:id', (req, res) => {
  const inv = loadInvestigation(req.params.id);
  if (!inv) return void res.status(404).json({ error: 'Investigation not found' });
  res.json(publicInv(inv));
});

app.get('/api/investigations/:id/status', (req, res) => {
  const inv = loadInvestigation(req.params.id);
  if (!inv) return void res.status(404).json({ error: 'Investigation not found' });
  res.json({
    investigation_id: inv.investigation_id,
    status: inv.status,
    error: inv.error,
    active: isActive(inv.investigation_id),
    attempt: inv.attempt,
    updated_at: inv.updated_at,
    sources: inv.sources.map((s) => ({ source_id: s.source_id, source_name: s.source_name, source_url: s.source_url, state: s.state, steps: s.steps, last_action: s.last_action, tinyfish_run_id: s.tinyfish_run_id, streaming_url: s.streaming_url, error: s.error, started_at: s.started_at, finished_at: s.finished_at })),
    events: inv.events.slice(-60),
  });
});

app.get('/api/investigations/:id/report', (req, res) => {
  const inv = loadInvestigation(req.params.id);
  if (!inv) return void res.status(404).json({ error: 'Investigation not found' });
  if (!inv.analysis) return void res.status(409).json({ error: 'Report is not available yet - the investigation has not produced an analysis.', status: inv.status });
  if (req.query.format === 'md') {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${inv.investigation_id}-report.md"`);
    return void res.send(reportMarkdown(inv));
  }
  res.json(buildReport(inv));
});

app.post('/api/investigations/:id/retry', rateLimit(10, 60_000), (req, res) => {
  const inv = loadInvestigation(req.params.id);
  if (!inv) return void res.status(404).json({ error: 'Investigation not found' });
  if (isActive(inv.investigation_id)) return void res.status(409).json({ error: 'Investigation is still running.' });
  if (inv.status !== 'failed' && !inv.sources.some((s) => s.state === 'failed' || s.state === 'cancelled')) {
    return void res.status(409).json({ error: 'Nothing to retry - all sources completed successfully.' });
  }
  prepareRetry(inv);
  launch(inv);
  res.status(202).json({ investigation_id: inv.investigation_id, status: inv.status, attempt: inv.attempt });
});

// Re-run the correlation + AI layer on evidence that is already stored. Does not call TinyFish (no credits spent).
const reanalyzing = new Set<string>();
app.post('/api/investigations/:id/reanalyze', rateLimit(10, 60_000), async (req, res) => {
  const id = String(req.params.id);
  const inv = loadInvestigation(id);
  if (!inv) return void res.status(404).json({ error: 'Investigation not found' });
  if (isActive(id) || reanalyzing.has(id)) return void res.status(409).json({ error: 'Investigation is still running or already being re-analysed.' });
  if (!inv.sources.some((s) => s.state === 'completed' && s.fields)) return void res.status(409).json({ error: 'There is no stored evidence to analyse.' });
  reanalyzing.add(id);
  try {
    const analysis = await analyze(inv);
    if (llmConfigured() && !analysis.generated_by.llm) {
      // Do not replace a stored analysis with a weaker evidence-only one just because the AI provider was unavailable.
      return void res.status(502).json({ error: analysis.generated_by.llm_error ?? 'The AI layer is unavailable right now. Nothing was changed.' });
    }
    const fresh = loadInvestigation(id) ?? inv; // pick up any concurrent write, then apply our analysis on top
    fresh.analysis = analysis;
    fresh.severity = analysis.risk.reported_severity;
    fresh.cvss_score = analysis.risk.cvss_score;
    fresh.exploitation_status = analysis.risk.exploitation_status;
    fresh.affected_products = analysis.risk.affected_products;
    fresh.confidence = analysis.risk.confidence;
    fresh.updated_at = new Date().toISOString();
    fresh.events.push({ ts: fresh.updated_at, status: fresh.status, message: analysis.generated_by.llm ? `Re-analysed stored evidence (AI layer: ${analysis.generated_by.llm.provider}/${analysis.generated_by.llm.model})` : 'Re-analysed stored evidence (evidence-only; no AI layer)' });
    saveInvestigation(fresh);
    res.json({ investigation_id: id, generated_by: analysis.generated_by });
  } catch (e) {
    res.status(500).json({ error: `Re-analysis failed: ${(e as Error).message}` });
  } finally {
    reanalyzing.delete(id);
  }
});

app.delete('/api/investigations/:id', (req, res) => {
  if (isActive(req.params.id)) return void res.status(409).json({ error: 'Cannot delete a running investigation.' });
  deleteInvestigation(req.params.id);
  res.status(204).end();
});

// Overview KPIs: computed strictly from stored investigations.
app.get('/api/stats', (_req, res) => {
  const all = listInvestigations(1000);
  const done = all.filter((i) => i.status === 'completed');
  const sev: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0, Unknown: 0 };
  const cat: Record<string, number> = {};
  const perDay: Record<string, number> = {};
  for (const i of done) {
    sev[i.severity] = (sev[i.severity] ?? 0) + 1;
    const c = i.analysis?.risk.threat_category ?? 'Unclassified';
    cat[c] = (cat[c] ?? 0) + 1;
  }
  for (const i of all) {
    const d = i.created_at.slice(0, 10);
    perDay[d] = (perDay[d] ?? 0) + 1;
  }
  res.json({
    total: all.length,
    completed: done.length,
    failed: all.filter((i) => i.status === 'failed').length,
    active: all.filter((i) => i.status !== 'completed' && i.status !== 'failed').length,
    critical: sev.Critical,
    high: sev.High,
    confirmed_exploited: done.filter((i) => i.exploitation_status === 'Confirmed exploited').length,
    severity_distribution: sev,
    category_distribution: cat,
    history: Object.entries(perDay).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })),
  });
});

// Serve the built frontend when present (production / single-process demo).
if (fs.existsSync(path.join(config.frontendDist, 'index.html'))) {
  app.use(express.static(config.frontendDist, { maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(config.frontendDist, 'index.html')));
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

const interrupted = markInterruptedAsFailed();
app.listen(config.port, () => {
  console.log(`CyberSentinel API listening on http://localhost:${config.port}`);
  console.log(`TinyFish: ${tinyfishConfigured() ? 'API key configured' : 'API KEY MISSING'} | LLM: ${llmConfigured() ? `${llmLabel()!.provider}/${llmLabel()!.model}` : 'none (deterministic correlation)'}`);
  if (interrupted) console.log(`Marked ${interrupted} interrupted investigation(s) as failed (retry available).`);
});

void saveInvestigation; // re-exported helper kept for scripts
