import type { Investigation, InvestigationType, Settings, Stats, StatusPayload } from './types';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError('Cannot reach the CyberSentinel server. Is the backend running?', 0);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}

export const api = {
  start: (type: InvestigationType, target: string, context?: string) =>
    req<{ investigation_id: string; duplicate?: boolean; message?: string }>('/api/investigations', { method: 'POST', body: JSON.stringify({ type, target, context: context || null }) }),
  list: () => req<Investigation[]>('/api/investigations'),
  get: (id: string) => req<Investigation>(`/api/investigations/${id}`),
  status: (id: string) => req<StatusPayload>(`/api/investigations/${id}/status`),
  retry: (id: string) => req<{ investigation_id: string }>(`/api/investigations/${id}/retry`, { method: 'POST' }),
  reanalyze: (id: string) => req<{ investigation_id: string; generated_by: { llm: { provider: string; model: string } | null; llm_error: string | null } }>(`/api/investigations/${id}/reanalyze`, { method: 'POST' }),
  remove: (id: string) => req<void>(`/api/investigations/${id}`, { method: 'DELETE' }),
  stats: () => req<Stats>('/api/stats'),
  settings: () => req<Settings>('/api/settings'),
};
