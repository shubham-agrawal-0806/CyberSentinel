/**
 * Investigation engine: plans sources, drives real TinyFish browser runs (async + polling),
 * records actual status/progress, then hands the collected evidence to the analysis engine.
 */
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { analyze } from './analysis.js';
import { saveInvestigation } from './store.js';
import { blankEvidence, EXTRACTION_SCHEMA, normalizeResult, planSources, vendorAdvisoryTask } from './sources.js';
import { cancelRun, getRun, lastActionFromSteps, startRun, TinyFishError, tinyfishConfigured } from './tinyfish.js';
import type { Investigation, InvestigationStatus, InvestigationType, SourceEvidence } from './types.js';
import { cleanText, type ValidTarget } from './validation.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

const running = new Map<string, Promise<void>>();

export function isActive(id: string): boolean {
  return running.has(id);
}

export function createInvestigation(v: ValidTarget): Investigation {
  const ts = now();
  const id = `INV-${randomUUID().slice(0, 8).toUpperCase()}`;
  const inv: Investigation = {
    investigation_id: id,
    target: v.target,
    investigation_type: v.type as InvestigationType,
    context: v.context,
    status: 'initializing',
    error: null,
    created_at: ts,
    updated_at: ts,
    completed_at: null,
    sources: [],
    events: [],
    analysis: null,
    severity: 'Unknown',
    cvss_score: null,
    exploitation_status: 'Unknown',
    affected_products: [],
    confidence: null,
    attempt: 1,
  };
  event(inv, 'initializing', 'Investigation created');
  saveInvestigation(inv);
  return inv;
}

function event(inv: Investigation, status: InvestigationStatus, message: string, source_id?: string) {
  inv.status = status;
  inv.updated_at = now();
  inv.events.push({ ts: inv.updated_at, status, message, source_id });
  if (inv.events.length > 200) inv.events.splice(0, inv.events.length - 200);
}

const persist = (inv: Investigation) => {
  inv.updated_at = now();
  saveInvestigation(inv);
};

/** Kick off (or resume) an investigation in the background. */
export function launch(inv: Investigation): void {
  if (running.has(inv.investigation_id)) return;
  const p = execute(inv)
    .catch((e) => {
      event(inv, 'failed', `Unexpected error: ${(e as Error).message}`);
      inv.error = (e as Error).message;
      inv.completed_at = now();
      persist(inv);
    })
    .finally(() => running.delete(inv.investigation_id));
  running.set(inv.investigation_id, p);
}

/** Prepare a retry: keep successful evidence, re-run only failed/cancelled sources. */
export function prepareRetry(inv: Investigation): void {
  inv.attempt += 1;
  inv.error = null;
  inv.completed_at = null;
  inv.analysis = null;
  for (const s of inv.sources) {
    if (s.state === 'failed' || s.state === 'cancelled' || s.state === 'queued' || s.state === 'running') {
      Object.assign(s, blankEvidence(s));
    }
  }
  event(inv, 'initializing', `Retry #${inv.attempt - 1}: re-running ${inv.sources.filter((s) => s.state === 'queued').length} unsuccessful source(s); successful evidence is preserved`);
  persist(inv);
}

async function execute(inv: Investigation): Promise<void> {
  if (!tinyfishConfigured()) {
    inv.error = 'TINYFISH_API_KEY is not configured on the server. Add it to .env and retry - no research can be performed without it.';
    event(inv, 'failed', inv.error);
    inv.completed_at = now();
    persist(inv);
    return;
  }

  if (inv.sources.length === 0) {
    event(inv, 'initializing', 'Planning research sources for this investigation');
    inv.sources = planSources(inv.investigation_type, inv.target, inv.context).map(blankEvidence);
  }
  persist(inv);

  // ---- Stage 1: primary sources
  await runPending(inv);

  // ---- Stage 2 (CVE only): follow a vendor advisory discovered in stage 1
  if (inv.investigation_type === 'cve' && !inv.sources.some((s) => s.source_kind === 'vendor-advisory')) {
    const url = pickVendorAdvisory(inv);
    if (url) {
      event(inv, 'navigating_sources', `Following vendor advisory reference discovered in primary sources: ${url}`);
      inv.sources.push(blankEvidence(vendorAdvisoryTask(inv.target, url, 1)));
      persist(inv);
      await runPending(inv);
    }
  }

  const usable = inv.sources.filter((s) => s.state === 'completed' && s.fields);
  if (usable.length === 0) {
    const firstErr = inv.sources.find((s) => s.error)?.error?.message;
    inv.error = `No source could be researched successfully.${firstErr ? ` TinyFish reported: ${firstErr}` : ''}`;
    event(inv, 'failed', inv.error);
    inv.completed_at = now();
    persist(inv);
    return;
  }

  // ---- Analysis
  event(inv, 'processing_findings', `Processing evidence from ${usable.length} source(s)`);
  persist(inv);
  await sleep(0);
  event(inv, 'correlating_evidence', 'Correlating evidence across sources and checking for conflicts');
  persist(inv);
  const analysis = await analyze(inv);
  event(inv, 'generating_report', analysis.generated_by.llm ? 'Generating report (AI narrative layer applied)' : 'Generating report');
  inv.analysis = analysis;
  inv.severity = analysis.risk.reported_severity;
  inv.cvss_score = analysis.risk.cvss_score;
  inv.exploitation_status = analysis.risk.exploitation_status;
  inv.affected_products = analysis.risk.affected_products;
  inv.confidence = analysis.risk.confidence;
  persist(inv);

  const failed = inv.sources.filter((s) => s.state === 'failed' || s.state === 'cancelled').length;
  event(inv, 'completed', failed ? `Completed with ${failed} unavailable source(s) - see Investigation Limitations` : 'Investigation completed');
  inv.completed_at = now();
  persist(inv);
}

function pickVendorAdvisory(inv: Investigation): string | null {
  const skipHosts = /(^|\.)(nvd\.nist\.gov|cve\.org|cisa\.gov|mitre\.org|github\.com|exploit-db\.com|packetstormsecurity\.com|seclists\.org|openwall\.com|securityfocus\.com|twitter\.com|x\.com|youtube\.com|vuldb\.com)$/i;
  const hint = /(advisor|security|psirt|bulletin|support|cve-|vulnerab|trust|alert)/i;
  const urls = inv.sources.flatMap((s) => s.fields?.reference_urls ?? []);
  const seen = new Set<string>();
  for (const u of urls) {
    if (seen.has(u)) continue;
    seen.add(u);
    try {
      const p = new URL(u);
      if (p.protocol !== 'https:' || skipHosts.test(p.hostname)) continue;
      if (hint.test(p.hostname + p.pathname)) return u;
    } catch {
      /* ignore */
    }
  }
  return null;
}

async function runPending(inv: Investigation): Promise<void> {
  const queue = inv.sources.filter((s) => s.state === 'queued');
  if (queue.length === 0) return;
  event(inv, 'navigating_sources', `Starting live TinyFish browser research on ${queue.length} source(s)`);
  persist(inv);
  const worker = async () => {
    for (;;) {
      const ev = queue.shift();
      if (!ev) return;
      await runSource(inv, ev);
    }
  };
  const n = Math.min(config.tinyfish.maxConcurrency, queue.length);
  await Promise.all(Array.from({ length: n }, worker));
}

function refreshOverallStatus(inv: Investigation) {
  const anyRunning = inv.sources.some((s) => s.state === 'running');
  const anyDone = inv.sources.some((s) => s.state === 'completed');
  const next: InvestigationStatus = anyRunning ? (anyDone ? 'extracting_intelligence' : 'navigating_sources') : inv.status;
  if (next !== inv.status && (inv.status === 'navigating_sources' || inv.status === 'extracting_intelligence' || inv.status === 'initializing')) {
    event(inv, next, next === 'extracting_intelligence' ? 'Extracting intelligence from completed sources' : 'Navigating sources');
  }
}

async function runSource(inv: Investigation, ev: SourceEvidence): Promise<void> {
  const fail = (message: string, extra: Partial<NonNullable<SourceEvidence['error']>> = {}) => {
    ev.state = 'failed';
    ev.finished_at = now();
    ev.error = { message, ...extra };
    event(inv, inv.status, `${ev.source_name}: failed - ${message}`, ev.source_id);
    persist(inv);
  };

  // --- start (retry transient start errors with backoff)
  let runId: string | null = null;
  for (let attempt = 0; attempt < 4 && !runId; attempt++) {
    try {
      runId = await startRun({ url: ev.source_url, goal: ev.goal, output_schema: EXTRACTION_SCHEMA });
    } catch (e) {
      const te = e as TinyFishError;
      if (te.retryable && attempt < 3) {
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      // If structured-output was rejected, retry once without a schema rather than lose the source.
      if (te.status === 400 || te.status === 422) {
        try {
          runId = await startRun({ url: ev.source_url, goal: ev.goal });
          break;
        } catch (e2) {
          return fail((e2 as Error).message, { code: (e2 as TinyFishError).code });
        }
      }
      return fail(te.message, { code: te.code, help_message: te.detail?.help_message });
    }
  }
  if (!runId) return fail('Could not start a TinyFish run.');

  ev.tinyfish_run_id = runId;
  ev.state = 'running';
  ev.started_at = now();
  event(inv, inv.status, `${ev.source_name}: TinyFish run ${runId.slice(0, 8)} started`, ev.source_id);
  refreshOverallStatus(inv);
  persist(inv);

  // --- poll
  const deadline = Date.now() + config.tinyfish.runDeadlineMs;
  let pollErrors = 0;
  let lastAction: string | null = null;
  for (;;) {
    await sleep(config.tinyfish.pollIntervalMs);
    if (Date.now() > deadline) {
      await cancelRun(runId);
      return fail(`Timed out after ${Math.round(config.tinyfish.runDeadlineMs / 1000)}s waiting for TinyFish to finish this source.`, { code: 'TIMEOUT' });
    }
    let run;
    try {
      run = await getRun(runId);
      pollErrors = 0;
    } catch (e) {
      if (++pollErrors >= 6) return fail(`Lost contact with TinyFish while polling: ${(e as Error).message}`, { code: 'POLL_FAILED' });
      continue;
    }
    ev.steps = run.num_of_steps ?? ev.steps;
    ev.streaming_url = run.streaming_url ?? ev.streaming_url;
    const action = lastActionFromSteps(run.steps);
    if (action && action !== lastAction) {
      lastAction = action;
      ev.last_action = action;
      event(inv, inv.status, `${ev.source_name}: ${action}`, ev.source_id);
      persist(inv);
    }

    if (run.status === 'COMPLETED') {
      const fields = normalizeResult(run.result, ev.source_id);
      ev.finished_at = run.finished_at ?? now();
      if (!fields) return fail('TinyFish completed the run but returned no structured result.', { code: 'EMPTY_RESULT' });
      // An agent that "completes" without reading real content (unreachable site, blocked page) must not be
      // reported as "no record found". Require meaningful text before accepting a found=false result.
      const meaningful = (t: string | null) => !!t && t.replace(/[^a-z]/gi, '').length >= 20;
      const blob = `${fields.description ?? ''} ${fields.title ?? ''}`;
      if (fields.found === false && /(unreachable|connection error|could not be reached|failed to load|no page content|chrome-error|err_[a-z_]+|dns|timed out|access denied|blocked)/i.test(blob)) {
        return fail(`The site could not be read: ${cleanText(fields.description ?? 'page did not load', 220)}`, { code: 'SITE_UNAVAILABLE' });
      }
      if (fields.found === false && !fields.evidence_quotes.some(meaningful) && !meaningful(fields.description)) {
        return fail('TinyFish completed but extracted no readable content from this page (the site may be unreachable, blocked, or empty). Not treated as "no record found".', { code: 'UNREADABLE_PAGE' });
      }
      ev.fields = fields;
      ev.state = 'completed';
      event(inv, inv.status, `${ev.source_name}: completed - ${fields.found === false ? 'no record found at this source' : 'intelligence extracted'}`, ev.source_id);
      refreshOverallStatus(inv);
      persist(inv);
      return;
    }
    if (run.status === 'FAILED' || run.status === 'CANCELLED') {
      ev.state = run.status === 'CANCELLED' ? 'cancelled' : 'failed';
      ev.finished_at = run.finished_at ?? now();
      ev.error = {
        code: run.error?.code,
        message: run.error?.message ?? `TinyFish run ${run.status.toLowerCase()}`,
        category: run.error?.category,
        help_message: run.error?.help_message,
      };
      event(inv, inv.status, `${ev.source_name}: ${ev.error.message}`, ev.source_id);
      persist(inv);
      return;
    }
    persist(inv);
  }
}
