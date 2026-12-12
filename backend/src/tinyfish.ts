/**
 * TinyFish adapter. Implements the documented Agent REST API only:
 *   POST {base}/v1/automation/run-async   -> { run_id, error }
 *   GET  {base}/v1/runs/{id}              -> run object (status PENDING|RUNNING|COMPLETED|FAILED|CANCELLED)
 *   POST {base}/v1/runs/{id}/cancel
 * Auth: X-API-Key header. Docs: https://docs.tinyfish.ai/tinyagent/api/agent
 * The API key stays on the server and is never logged.
 */
import { config } from './config.js';

export class TinyFishError extends Error {
  constructor(
    message: string,
    public readonly status: number | null,
    public readonly code?: string,
    public readonly retryable = false,
    public readonly detail?: { help_message?: string; category?: string },
  ) {
    super(message);
    this.name = 'TinyFishError';
  }
}

export type TinyFishRunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface TinyFishRun {
  run_id: string;
  status: TinyFishRunStatus;
  goal?: string;
  created_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  num_of_steps?: number | null;
  result?: unknown;
  error?: { code?: string; message?: string; category?: string; retry_after?: number | null; help_url?: string; help_message?: string } | null;
  streaming_url?: string | null;
  steps?: unknown[];
}

export interface StartRunInput {
  url: string;
  goal: string;
  output_schema?: Record<string, unknown>;
}

export function tinyfishConfigured(): boolean {
  return config.tinyfish.apiKey.length > 0;
}

async function tfFetch(path: string, init: RequestInit & { json?: unknown } = {}): Promise<unknown> {
  if (!tinyfishConfigured()) {
    throw new TinyFishError('TINYFISH_API_KEY is not configured on the server.', null, 'NO_API_KEY');
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.tinyfish.requestTimeoutMs);
  try {
    const res = await fetch(`${config.tinyfish.baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        'X-API-Key': config.tinyfish.apiKey,
        ...(init.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        Accept: 'application/json',
      },
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let body: any = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { raw: text.slice(0, 500) };
    }
    if (!res.ok) {
      const err = body?.error ?? body ?? {};
      const message = typeof err === 'string' ? err : err.message ?? `TinyFish API returned HTTP ${res.status}`;
      throw new TinyFishError(message, res.status, err.code, res.status === 429 || res.status >= 500, {
        help_message: err.help_message,
        category: err.category,
      });
    }
    return body;
  } catch (e) {
    if (e instanceof TinyFishError) throw e;
    if ((e as Error).name === 'AbortError') throw new TinyFishError('TinyFish API request timed out.', null, 'TIMEOUT', true);
    throw new TinyFishError(`Network error contacting TinyFish: ${(e as Error).message}`, null, 'NETWORK', true);
  } finally {
    clearTimeout(timer);
  }
}

/** Start an asynchronous browser-agent run. Returns the TinyFish run_id. */
export async function startRun(input: StartRunInput): Promise<string> {
  const body = (await tfFetch('/v1/automation/run-async', {
    method: 'POST',
    json: {
      url: input.url,
      goal: input.goal,
      ...(input.output_schema ? { output_schema: input.output_schema } : {}),
      browser_profile: 'lite',
      agent_config: { max_duration_seconds: config.tinyfish.runMaxDurationSeconds },
    },
  })) as { run_id?: string | null; error?: { message?: string; code?: string } | null };
  if (body?.error || !body?.run_id) {
    throw new TinyFishError(body?.error?.message ?? 'TinyFish did not return a run_id.', null, body?.error?.code);
  }
  return body.run_id;
}

/** Fetch the current state of a run. Screenshots/HTML are skipped to keep payloads small. */
export async function getRun(runId: string): Promise<TinyFishRun> {
  return (await tfFetch(`/v1/runs/${encodeURIComponent(runId)}?screenshots=none&html=none`)) as TinyFishRun;
}

export async function cancelRun(runId: string): Promise<void> {
  try {
    await tfFetch(`/v1/runs/${encodeURIComponent(runId)}/cancel`, { method: 'POST', json: {} });
  } catch {
    /* best effort */
  }
}

/** Best-effort extraction of the latest human-readable action from run.steps (shape is loosely documented). */
export function lastActionFromSteps(steps: unknown[] | undefined): string | null {
  if (!Array.isArray(steps) || steps.length === 0) return null;
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') continue;
    for (const key of ['action', 'purpose', 'description', 'summary', 'message']) {
      const v = s[key];
      if (typeof v === 'string' && v.trim()) return v.trim().slice(0, 200);
    }
  }
  return null;
}

export async function tinyfishHealth(): Promise<{ configured: boolean; reachable: boolean; detail: string }> {
  if (!tinyfishConfigured()) return { configured: false, reachable: false, detail: 'TINYFISH_API_KEY is not set' };
  try {
    // Listing runs is a cheap authenticated read-only call.
    await tfFetch('/v1/runs?limit=1');
    return { configured: true, reachable: true, detail: 'Authenticated call to TinyFish succeeded' };
  } catch (e) {
    return { configured: true, reachable: false, detail: (e as Error).message };
  }
}
