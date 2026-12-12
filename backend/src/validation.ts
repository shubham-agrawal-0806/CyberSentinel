import { z } from 'zod';
import type { InvestigationType } from './types.js';

const CVE_RE = /^CVE-\d{4}-\d{4,7}$/i;
const DOMAIN_RE = /^(?=.{1,253}$)(?!-)([a-z0-9-]{1,63}(?<!-)\.)+[a-z]{2,63}$/i;

/** Strip control chars and collapse whitespace so the value is safe to embed in prompts/URLs/logs. */
export function cleanText(v: string, max = 500): string {
  return v
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export const createInvestigationSchema = z.object({
  type: z.enum(['cve', 'domain', 'url', 'emerging', 'custom']),
  target: z.string().min(1, 'Target is required').max(500),
  context: z.string().max(1000).optional().nullable(),
});

export interface ValidTarget {
  type: InvestigationType;
  target: string;
  context: string | null;
}

export type ValidationResult = { ok: true; value: ValidTarget } | { ok: false; error: string };

export function validateInvestigation(input: unknown): ValidationResult {
  const parsed = createInvestigationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join('; ') };
  }
  const { type } = parsed.data;
  let target = cleanText(parsed.data.target);
  const context = parsed.data.context ? cleanText(parsed.data.context, 1000) || null : null;

  switch (type) {
    case 'cve': {
      if (!CVE_RE.test(target)) return { ok: false, error: 'Enter a valid CVE identifier, e.g. CVE-2024-3400.' };
      target = target.toUpperCase();
      break;
    }
    case 'domain': {
      target = target.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
      if (!DOMAIN_RE.test(target)) return { ok: false, error: 'Enter a valid domain name, e.g. example.com.' };
      break;
    }
    case 'url': {
      let u: URL;
      try {
        u = new URL(target);
      } catch {
        return { ok: false, error: 'Enter a full URL including http:// or https://.' };
      }
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'Only http(s) URLs can be investigated.' };
      // The URL is only ever used as a search term at public intel sites - never fetched directly by this server.
      target = u.toString().slice(0, 500);
      break;
    }
    case 'emerging':
    case 'custom': {
      if (target.length < 4) return { ok: false, error: 'Describe the threat in at least a few words.' };
      break;
    }
  }
  return { ok: true, value: { type, target, context } };
}

export function isSafeHttpUrl(u: string): boolean {
  try {
    const p = new URL(u);
    return p.protocol === 'http:' || p.protocol === 'https:';
  } catch {
    return false;
  }
}
