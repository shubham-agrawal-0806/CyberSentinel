import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Investigation } from './types';

/** Load async data, with manual reload and optional polling while `poll` returns true. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], poll?: (d: T | null) => number | false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const pollRef = useRef(poll);
  pollRef.current = poll;

  const load = useCallback(async () => {
    try {
      const d = await fnRef.current();
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setLoading(true);
    const tick = async () => {
      const d = await load();
      if (!alive) return;
      const next = pollRef.current?.(d);
      if (next) timer = setTimeout(tick, next);
    };
    void tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, deps);

  return { data, error, loading, reload: load };
}

export const isTerminal = (i: Investigation | null) => !!i && (i.status === 'completed' || i.status === 'failed');

export function useInvestigations(pollMs = 0) {
  return useAsync(() => api.list(), [], (list) => (pollMs && list?.some((i) => i.status !== 'completed' && i.status !== 'failed') ? pollMs : false));
}

/** Load one investigation and poll it every 2s while it is still running. */
export function useInvestigation(id: string, nonce = 0) {
  return useAsync(() => api.get(id), [id, nonce], (d) => (d && !isTerminal(d) ? 2000 : false));
}

/** Backend/engine health (TinyFish reachability + AI layer), refreshed every 30s. */
export function useEngine() {
  return useAsync(() => api.settings(), [], () => 30000);
}

/** Checklist progress for recommendations, kept in this browser only (nothing is sent to the server). */
export function useChecked(id: string) {
  const key = `cs-done-${id}`;
  const read = () => {
    try { return new Set<string>(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { return new Set<string>(); }
  };
  const [done, setDone] = useState<Set<string>>(read);
  const toggle = (rid: string) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(rid)) next.delete(rid); else next.add(rid);
      try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* storage unavailable: keep in memory */ }
      return next;
    });
  };
  return { done, toggle };
}
