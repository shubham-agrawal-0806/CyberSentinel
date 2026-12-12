import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '..', '..');

// Load <repo>/.env if present (Node built-in; no dependency).
try {
  process.loadEnvFile(path.join(ROOT_DIR, '.env'));
} catch {
  /* .env is optional - environment may be provided by the host */
}

const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export const config = {
  port: int(process.env.PORT, 8787),
  tinyfish: {
    apiKey: (process.env.TINYFISH_API_KEY ?? '').trim(),
    baseUrl: (process.env.TINYFISH_BASE_URL ?? 'https://agent.tinyfish.ai').replace(/\/$/, ''),
    maxConcurrency: int(process.env.TINYFISH_MAX_CONCURRENCY, 2),
    /** Wall-clock budget handed to TinyFish per source run (docs: use 300+ if set). */
    runMaxDurationSeconds: int(process.env.TINYFISH_RUN_MAX_SECONDS, 300),
    /** Our own hard ceiling per source before we cancel it. */
    runDeadlineMs: int(process.env.TINYFISH_RUN_DEADLINE_MS, 6 * 60_000),
    pollIntervalMs: int(process.env.TINYFISH_POLL_MS, 2500),
    requestTimeoutMs: 30_000,
  },
  llm: {
    provider: (process.env.LLM_PROVIDER ?? 'none').trim().toLowerCase(),
    model: (process.env.LLM_MODEL ?? '').trim(),
    apiKey: (process.env.LLM_API_KEY ?? '').trim(),
    baseUrl: (process.env.LLM_BASE_URL ?? '').trim().replace(/\/$/, ''),
    timeoutMs: 90_000,
  },
  dbPath: process.env.CYBERSENTINEL_DB ? path.resolve(process.env.CYBERSENTINEL_DB) : path.join(ROOT_DIR, 'backend', 'data', 'cybersentinel.db'),
  frontendDist: path.join(ROOT_DIR, 'frontend', 'dist'),
};
