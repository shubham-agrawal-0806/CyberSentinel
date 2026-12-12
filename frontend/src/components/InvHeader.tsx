import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Investigation } from '../lib/types';
import { InvestigationTabs } from './nav';
import { SeverityBadge, StatusPill, TYPE_LABEL, fmtDate } from './ui';

/** Shared header + view tabs for every per-investigation screen. */
export default function InvHeader({ inv, title, sub, actions }: { inv: Investigation; title?: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode }) {
  const a = inv.analysis;
  return (
    <div className="no-print">
      <div className="mb-1 flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted">
        <Link to="/history" className="inline-flex items-center gap-1 text-muted hover:text-fg"><ArrowLeft className="h-3.5 w-3.5" aria-hidden />Investigations</Link><span className="text-dim">/</span><span className="text-accent">{inv.investigation_id}</span>
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="wrap-anywhere font-display text-2xl font-bold tracking-tight sm:text-3xl">{title ?? inv.target}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            {inv.status === 'completed' ? <SeverityBadge severity={inv.severity} /> : <StatusPill status={inv.status} />}
            <span>{TYPE_LABEL[inv.investigation_type]}</span><span aria-hidden>·</span><span>{fmtDate(inv.created_at)}</span>{inv.attempt > 1 && <span>· attempt {inv.attempt}</span>}
            {sub}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <InvestigationTabs id={inv.investigation_id} hasAnalysis={!!a} />
    </div>
  );
}
