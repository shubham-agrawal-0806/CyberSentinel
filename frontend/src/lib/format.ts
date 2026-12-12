import type { Investigation } from './types';

export function fmtDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export function ago(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(d)) return '-';
  const m = Math.floor(d / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export const durationOf = (i: Investigation): number | null =>
  i.completed_at ? new Date(i.completed_at).getTime() - new Date(i.created_at).getTime() : null;

export const trunc = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
