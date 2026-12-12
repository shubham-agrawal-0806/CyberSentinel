// Direct, documented run-sse calls (Tests 2 & 3). Key is read from backend env and never printed.
import fs from 'node:fs';
import { config } from '../src/config.js';
const [,, name, url, goal] = process.argv;
const t0 = Date.now();
const res = await fetch(`${config.tinyfish.baseUrl}/v1/automation/run-sse`, {
  method: 'POST',
  headers: { 'X-API-Key': config.tinyfish.apiKey, 'Content-Type': 'application/json' },
  body: JSON.stringify({ url, goal, browser_profile: 'lite' }),
});
console.log('HTTP', res.status, res.headers.get('content-type'));
const events: any[] = [];
const dec = new TextDecoder(); let buf = '';
for await (const chunk of res.body as any) {
  buf += dec.decode(chunk, { stream: true });
  let i;
  while ((i = buf.indexOf('\n\n')) >= 0) {
    const block = buf.slice(0, i); buf = buf.slice(i + 2);
    const line = block.split('\n').find((l) => l.startsWith('data:'));
    if (!line) continue;
    const ev = JSON.parse(line.slice(5).trim()); events.push(ev);
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    if (ev.type !== 'HEARTBEAT') console.log(`${secs}s ${ev.type}`, ev.run_id ?? '', ev.purpose ?? ev.status ?? '');
  }
}
fs.mkdirSync('../verification-logs', { recursive: true });
fs.writeFileSync(`../verification-logs/${name}.json`, JSON.stringify(events.filter(e => e.type !== 'HEARTBEAT' && e.type !== 'STREAMING_URL'), null, 1));
const c = events.find((e) => e.type === 'COMPLETE');
console.log('FINAL', c?.status, JSON.stringify(c?.result, null, 1), JSON.stringify(c?.error));
