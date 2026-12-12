import { Activity, FileText, Network, ShieldAlert, Target } from 'lucide-react';
import { Link, Navigate, NavLink } from 'react-router-dom';
import { useInvestigations } from '../lib/hooks';
import { Button, EmptyState, Spinner, cx } from './ui';

export type LatestKind = 'pipeline' | 'results' | 'correlation' | 'risk';

/** Sidebar entries such as "Evidence Correlation" act on an investigation: open the most relevant real one. */
export function LatestRedirect({ kind }: { kind: LatestKind }) {
  const { data, loading, error } = useInvestigations(0);
  if (loading && !data) return <Spinner label="Finding your latest investigation..." />;
  const list = data ?? [];
  const pick =
    kind === 'pipeline'
      ? list.find((i) => i.status !== 'completed' && i.status !== 'failed') ?? list[0]
      : list.find((i) => i.status === 'completed' && i.analysis);
  if (pick) {
    const base = `/investigations/${pick.investigation_id}`;
    return <Navigate replace to={kind === 'correlation' ? `${base}/correlation` : kind === 'risk' ? `${base}/risk` : base} />;
  }
  return (
    <EmptyState
      icon={<ShieldAlert className="h-10 w-10" />}
      title={error ? 'Could not load investigations' : kind === 'pipeline' ? 'No investigations yet' : 'No completed investigation yet'}
      text={error ?? 'Run a live investigation first. Correlation, risk assessment and reports are built from the evidence TinyFish collects.'}
      action={<Link to="/investigate"><Button>Start an investigation</Button></Link>}
    />
  );
}

/** Per-investigation view switcher (Results / Correlation / Risk / Report). */
export function InvestigationTabs({ id, hasAnalysis }: { id: string; hasAnalysis: boolean }) {
  const tabs = [
    { to: `/investigations/${id}`, label: 'Results', icon: Activity, end: true, needs: false },
    { to: `/investigations/${id}/correlation`, label: 'Correlation', icon: Network, end: false, needs: true },
    { to: `/investigations/${id}/risk`, label: 'Risk', icon: Target, end: false, needs: true },
    { to: `/reports/${id}`, label: 'Report', icon: FileText, end: false, needs: true },
  ];
  return (
    <nav aria-label="Investigation views" className="no-print -mx-4 mb-5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {tabs.map(({ to, label, icon: Icon, end, needs }) =>
          needs && !hasAnalysis ? (
            <li key={to}><span className="flex min-h-11 cursor-not-allowed items-center gap-2 px-4 text-sm text-dim" title="Available once the analysis is complete"><Icon className="h-4 w-4" aria-hidden />{label}</span></li>
          ) : (
            <li key={to}>
              <NavLink to={to} end={end} className={({ isActive }) => cx('-mb-px flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-medium transition', isActive ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-fg')}>
                <Icon className="h-4 w-4" aria-hidden />{label}
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
