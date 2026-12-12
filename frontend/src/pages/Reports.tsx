import { Download, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState, ErrorBanner, SeverityBadge, Spinner, TYPE_LABEL, fmtDate } from '../components/ui';
import { useInvestigations } from '../lib/hooks';

export default function Reports() {
  const { data, loading, error } = useInvestigations(5000);
  const reports = (data ?? []).filter((i) => i.status === 'completed');
  if (loading && !data) return <Spinner />;
  return (
    <div className="space-y-5">
      <div><h2 className="text-2xl font-bold">Intelligence reports</h2><p className="mt-1 text-sm text-muted">Source-linked threat intelligence reports generated from completed investigations.</p></div>
      {error && <ErrorBanner message={error} />}
      {reports.length === 0 ? (
        <EmptyState icon={<FileText className="h-10 w-10" />} title="No reports yet" text="A report is generated automatically when an investigation completes." action={<Link to="/investigate" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-bg">Start an investigation</Link>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((i) => (
            <Card key={i.investigation_id} className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs text-muted">{i.investigation_id}</span><SeverityBadge severity={i.severity} /></div>
              <div className="min-w-0 flex-1">
                <p className="wrap-anywhere text-base font-semibold">{i.target}</p>
                <p className="mt-0.5 text-xs text-muted">{TYPE_LABEL[i.investigation_type]} · {fmtDate(i.completed_at ?? i.created_at)}</p>
                <p className="mt-2 text-xs text-muted">{i.sources.filter((s) => s.state === 'completed').length}/{i.sources.length} sources researched · exploitation: {i.exploitation_status}</p>
              </div>
              <div className="flex gap-2">
                <Link to={`/reports/${i.investigation_id}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-bg hover:bg-accent/90"><FileText className="h-4 w-4" /> View report</Link>
                <a href={`/api/investigations/${i.investigation_id}/report?format=md`} className="inline-flex min-h-11 w-11 items-center justify-center rounded-lg border border-line text-muted hover:text-fg" aria-label="Download Markdown report" title="Download Markdown"><Download className="h-4 w-4" /></a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
