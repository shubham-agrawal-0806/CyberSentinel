// Re-analyse STORED TinyFish evidence (no new TinyFish cost): rule-based vs rule-based + Gemini.
import fs from 'node:fs';
import { analyze } from '../src/analysis.js';
import { llmConfigured } from '../src/llm.js';
import { loadInvestigation } from '../src/store.js';
const id = process.argv[2];
const inv = loadInvestigation(id)!;
const real = llmConfigured();
const det = JSON.parse(JSON.stringify(inv)); // deterministic-only pass: temporarily blank the llm key
const { config } = await import('../src/config.js');
const saved = config.llm.provider; config.llm.provider = 'none';
const base = await analyze(det); config.llm.provider = saved;
const ai = await analyze(inv);
fs.mkdirSync('../verification-logs', { recursive: true });
fs.writeFileSync(`../verification-logs/gemini-${inv.target}.json`, JSON.stringify({ target: inv.target, run_ids: inv.sources.map((s) => [s.source_id, s.tinyfish_run_id]), rule_based: base, gemini: ai }, null, 1));
console.log('=====', inv.target, '| LLM configured:', real, '| generated_by:', JSON.stringify(ai.generated_by));
console.log('RULE conflicts:', base.conflicts.map((c) => c.field), '| GEMINI-run conflicts:', ai.conflicts.map((c) => c.field));
console.log('RULE summary  :', base.summary);
console.log('GEMINI summary:', ai.summary);
console.log('RULE impact   :', base.risk.business_impact);
console.log('GEMINI impact :', ai.risk.business_impact);
console.log('GEMINI exposure:', ai.risk.exposure_considerations);
console.log('HYPOTHESES:', JSON.stringify(ai.findings.filter((f) => f.verification === 'HYPOTHESIS').map((f) => [f.title, f.description])));
console.log('AI RECS:', JSON.stringify(ai.recommendations.filter((r) => r.origin === 'ai').map((r) => [r.priority, r.action, r.supporting_source?.url ?? null])));
console.log('confidence (computed):', ai.risk.confidence_label, ai.risk.confidence.toFixed(2), '| counts rule/gemini findings:', base.findings.length, ai.findings.length, 'recs:', base.recommendations.length, ai.recommendations.length);
