import { History as HistoryIcon, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import InvestigationList from '../components/InvestigationList';
import { Button, EmptyState, ErrorBanner, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useInvestigations } from '../lib/hooks';

export default function HistoryPage() {
  const { data, loading, error, reload } = useInvestigations(4000);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const items = (data ?? []).filter((i) => !q || (i.target + i.investigation_id + i.investigation_type).toLowerCase().includes(q.toLowerCase()));

  async function clearFinished() {
    const finished = (data ?? []).filter((i) => i.status === 'completed' || i.status === 'failed');
    if (!finished.length || !window.confirm(`Permanently delete ${finished.length} finished investigation record(s) from this server? This cannot be undone.`)) return;
    try {
      await Promise.all(finished.map((i) => api.remove(i.investigation_id)));
      setMsg(null);
      await reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  if (loading && !data) return <Spinner />;
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 className="text-2xl font-bold">Investigation history</h2><p className="mt-1 text-sm text-muted">All investigations stored on this server.</p></div>
        {(data?.length ?? 0) > 0 && <Button variant="danger" onClick={clearFinished}><Trash2 className="h-4 w-4" /> Delete finished</Button>}
      </div>
      {(error || msg) && <ErrorBanner message={(error ?? msg)!} />}
      {(data?.length ?? 0) === 0 ? (
        <EmptyState icon={<HistoryIcon className="h-10 w-10" />} title="No history yet" text="Investigations you run are saved here so you can reopen their reports." action={<Link to="/investigate" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-bg">Start an investigation</Link>} />
      ) : (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by target, ID or type..." aria-label="Filter investigations" className="min-h-11 w-full rounded-lg border border-line bg-bg2 px-4 text-sm focus:border-accent sm:max-w-sm" />
          <InvestigationList items={items} />
        </>
      )}
    </div>
  );
}
