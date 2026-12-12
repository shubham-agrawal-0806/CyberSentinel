/**
 * Replaceable LLM adapter. Providers: anthropic | openai (any OpenAI-compatible endpoint) | gemini | none.
 * Only this file knows provider specifics; analysis.ts just calls completeJson().
 */
import { config } from './config.js';

export function llmConfigured(): boolean {
  const { provider, apiKey } = config.llm;
  return provider !== 'none' && provider !== '' && apiKey.length > 0;
}

export function llmLabel(): { provider: string; model: string } | null {
  if (!llmConfigured()) return null;
  return { provider: config.llm.provider, model: modelName() };
}

function modelName(): string {
  if (config.llm.model) return config.llm.model;
  if (config.llm.provider === 'anthropic') return 'claude-sonnet-5-5';
  if (config.llm.provider === 'gemini') return 'gemini-2.5-flash';
  return 'gpt-4o-mini';
}

class LlmHttpError extends Error { constructor(message: string, public status: number) { super(message); } }

async function postJsonOnce(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.llm.timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) {
      let detail = text.slice(0, 200).replace(/\s+/g, ' ');
      try { detail = JSON.parse(text)?.error?.message ?? detail; } catch { /* keep raw text */ }
      throw new LlmHttpError(`LLM provider returned HTTP ${res.status}: ${detail}`, res.status);
    }
    return JSON.parse(text);
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('LLM request timed out');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Transient provider overload (429/5xx) is retried with backoff; anything else fails immediately. */
async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const waits = [2000, 5000, 9000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await postJsonOnce(url, headers, body);
    } catch (e) {
      const transient = e instanceof LlmHttpError && (e.status === 429 || e.status >= 500);
      if (!transient || attempt >= waits.length) throw e;
      await new Promise((r) => setTimeout(r, waits[attempt]));
    }
  }
}

/** Returns the model's raw text. Caller is responsible for parsing/validating JSON. */
export async function complete(system: string, user: string): Promise<string> {
  const { provider, apiKey, baseUrl } = config.llm;
  const model = modelName();
  if (provider === 'anthropic') {
    const j = await postJson(`${baseUrl || 'https://api.anthropic.com'}/v1/messages`, { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }, {
      model,
      max_tokens: 4000,
      system,
      messages: [{ role: 'user', content: user }],
    });
    return (j.content ?? []).map((b: any) => (b.type === 'text' ? b.text : '')).join('');
  }
  if (provider === 'gemini') {
    const j = await postJson(
      `${baseUrl || 'https://generativelanguage.googleapis.com'}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { 'x-goog-api-key': apiKey },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      },
    );
    return (j.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  }
  if (provider === 'openai') {
    const j = await postJson(`${baseUrl || 'https://api.openai.com/v1'}/chat/completions`, { Authorization: `Bearer ${apiKey}` }, {
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    });
    return j.choices?.[0]?.message?.content ?? '';
  }
  throw new Error(`Unsupported LLM_PROVIDER "${provider}"`);
}

export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('LLM did not return a JSON object');
  return JSON.parse(text.slice(start, end + 1));
}
