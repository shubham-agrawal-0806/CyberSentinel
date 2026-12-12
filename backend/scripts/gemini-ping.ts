import { config } from '../src/config.js';
import { complete, extractJson, llmConfigured, llmLabel } from '../src/llm.js';
console.log('configured:', llmConfigured(), JSON.stringify(llmLabel()), 'key length:', config.llm.apiKey.length);
const t = await complete('Reply with one JSON object only.', 'Return {"ok": true, "word": "pong"}');
console.log('raw reply:', t.slice(0, 200));
console.log('parsed:', JSON.stringify(extractJson(t)));
