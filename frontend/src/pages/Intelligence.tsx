import { Telescope } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, ConfidenceBar, EmptyState, ErrorBanner, SafeLink, SeverityBadge, Spinner, VerificationBadge, cx } from '../components/ui';
import { useInvestigations } from '../lib/hooks';
import type { Verification } from '../lib/types';

const FILTERS: (Verification | 'ALL')[] = ['ALL', 'CORROBORATED', 'VERIFIED', 'CONFLICTING', 'HYPOTHESIS', 'UNKNOWN'];

export default function Intelligence() {
  const { data, loading, error } = useInvestigations();
  const [filter, setFilter] = useState<Verification | 'ALL'>('ALL');
  const [q, setQ] = useState('');
  // The list endpoint omits analysis payloads for size; fetch full records for completed investigations lazily.
  const done = (data ?? []).filter((i) => i.status === 'completed');
  const [full, setFull] = useState<Record<string, import('../lib/types').Investigation>>({});
  useMemo(() => {
    for (const i of done) {
      if (!full[i.investigation_id]) {
        fetch(`/api/investigations/${i.investigation_id}`).then((r) => r.json()).then((d) => setFull((f) => ({ ...f, [i.investigation_id]: d }))).catch(() => undefined);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done.map((d) => d.investigation_id).join(',')]);

  const items = Object.values(full).flatMap((inv) => (inv.analysis?.findings ?? []).map((f) => ({ f, inv })));
  const shown = items
    .filter((x) => (filter === 'ALL' || x.f.verification === filter) && (!q || (x.f.title + x.f.description + x.inv.target).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.inv.created_at.localeCompare(a.inv.created_at));

  if (loading && !data) return <Spinner />;
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Threat intelligence</h2>
        <p className="mt-1 text-sm text-muted">Every finding collected across your investigations, with its verification status and source link.</p>
      </div>
      {error && <ErrorBanner message={error} />}
      {done.length === 0 ? (
        <EmptyState icon={<Telescope className="h-10 w-10" />} title="No intelligence collected yet" text="Findings appear here after an investigation completes." action={<Link to="/investigate" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-bg">Start an investigation</Link>} />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search findings, targets..." aria-label="Search findings" className="min-h-11 w-full rounded-lg border border-line bg-bg2 px-4 text-sm focus:border-accent sm:max-w-sm" />
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Verification filter">
              {FILTERS.map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cx('min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold', filter === f ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:text-fg')}>{f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}</button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted">{shown.length} finding{shown.length === 1 ? '' : 's'}</p>
          <div className="grid gap-3 lg:grid-cols-2">
            {shown.map(({ f, inv }) => (
              <Card key={inv.investigation_id + f.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2"><VerificationBadge v={f.verification} /><SeverityBadge severity={inv.severity} /><ConfidenceBar value={f.confidence} /></div>
                <p className="wrap-anywhere text-sm font-semibold">{f.title}</p>
                <p className="wrap-anywhere line-clamp-4 text-sm text-muted">{f.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
                  <Link to={`/investigations/${inv.investigation_id}`} className="wrap-anywhere">{inv.target}</Link>
                  {f.source_urls[0] ? <SafeLink href={f.source_urls[0]}>{f.source_names[0] ?? 'Source'}</SafeLink> : <span>No direct source</span>}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
