import { config } from '../src/config.js';
import { startRun, getRun, lastActionFromSteps } from '../src/tinyfish.js';
import { planSources, normalizeResult, EXTRACTION_SCHEMA } from '../src/sources.js';

const cve = process.argv[2] ?? 'CVE-2024-3400';
const which = process.argv[3] ?? 'cisa-kev';
const task = planSources('cve', cve, null).find((t) => t.source_id === which)!;
console.log('starting', task.source_id, task.source_url);
const id = await startRun({ url: task.source_url, goal: task.goal, output_schema: EXTRACTION_SCHEMA });
console.log('run_id', id);
const t0 = Date.now();
for (;;) {
  await new Promise((r) => setTimeout(r, config.tinyfish.pollIntervalMs));
  const run = await getRun(id);
  console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', run.status, 'steps=', run.num_of_steps, 'last=', lastActionFromSteps(run.steps));
  if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(run.status)) {
    console.log('keys:', Object.keys(run));
    console.log('step sample:', JSON.stringify((run.steps ?? []).slice(-2)).slice(0, 600));
    console.log('error:', JSON.stringify(run.error));
    console.log('raw result:', JSON.stringify(run.result, null, 1));
    console.log('normalized:', JSON.stringify(normalizeResult(run.result), null, 1));
    break;
  }
}
