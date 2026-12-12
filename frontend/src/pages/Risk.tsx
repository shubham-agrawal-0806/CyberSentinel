import { Crosshair, Flame, ShieldCheck, Target } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import InvHeader from '../components/InvHeader';
import { Card, ErrorBanner, Kpi, Pill, SafeLink, SeverityBadge, Spinner, cx } from '../components/ui';
import { trunc } from '../lib/format';
import { useChecked, useInvestigation } from '../lib/hooks';

const IMPACT = ['Negligible', 'Minor', 'Moderate', 'Major', 'Critical'];
const LIKE = ['Very high', 'High', 'Possible', 'Unlikely', 'Remote']; // rows, top = 5
const PRIO_C = { Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#10b981' } as const;

const tier = (score: number) => (score >= 20 ? { l: 'CRIT', c: '#ef4444' } : score >= 12 ? { l: 'HIGH', c: '#f97316' } : score >= 6 ? { l: 'MED', c: '#f59e0b' } : score >= 3 ? { l: 'LOW', c: '#06b6d4' } : { l: 'INFO', c: '#64748b' });

export default function Risk() {
  const { id = '' } = useParams();
  const { data: inv, error, loading } = useInvestigation(id);
  const { done, toggle } = useChecked(id);
  if (loading && !inv) return <Spinner label="Loading risk assessment..." />;
  if (error && !inv) return <ErrorBanner message={error} />;
  if (!inv) return null;
  const a = inv.analysis;
  if (!a) return <div className="space-y-4"><InvHeader inv={inv} /><ErrorBanner message="The risk assessment is available once the investigation has produced an analysis." action={<Link to={`/investigations/${id}`} className="text-sm">Open investigation</Link>} /></div>;
  const r = a.risk;

  // Transparent derivation of the matrix position from source evidence only.
  const likelihood = r.exploitation_status === 'Confirmed exploited' ? 5 : r.exploitation_status === 'Unknown' ? 3 : 2;
  const cvss = r.cvss_score ?? 0;
  const impact = cvss >= 9 ? 5 : cvss >= 7 ? 4 : cvss >= 4 ? 3 : cvss > 0 ? 2 : r.reported_severity === 'Critical' ? 5 : r.reported_severity === 'High' ? 4 : r.reported_severity === 'Medium' ? 3 : 1;
  const cell = tier(likelihood * impact);
  const total = a.recommendations.length;
  const doneN = a.recommendations.filter((x) => done.has(x.id)).length;
  const exploited = r.exploitation_status === 'Confirmed exploited';

  return (
    <div className="space-y-4">
      <InvHeader inv={inv} title="Threat risk assessment" sub={<><span className="wrap-anywhere font-mono">· {inv.target}</span><Pill color={cell.c}>{r.priority.split(/\s|:|-/)[0]} · {cell.l}</Pill></>} />
      <p className="max-w-3xl text-sm text-muted">Risk is shown separately from the raw CVSS severity. Everything below is derived from the evidence the sources published, not from your environment. Contextual risk depends on whether the affected product is deployed and exposed.</p>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="Recommended priority" value={r.priority.split(/\s|:|-/)[0]} tone={cell.c} icon={<Flame className="h-5 w-5" />} note={r.threat_category} />
        <Kpi label="Reported severity" value={<SeverityBadge severity={r.reported_severity} size="lg" />} icon={<ShieldCheck className="h-5 w-5" />} note={r.cvss_score ? `CVSS ${r.cvss_score.toFixed(1)}` : 'CVSS n/a'} tone="#f8fafc" />
        <Kpi label="Exploitation" value={<span className="text-xl sm:text-2xl">{exploited ? 'Confirmed' : r.exploitation_status === 'Unknown' ? 'Unknown' : 'None found'}</span>} tone={exploited ? '#ffb4ab' : '#94a3b8'} icon={<Crosshair className="h-5 w-5" />} note="per sources" />
        <Kpi label="Evidence confidence" value={`${Math.round(r.confidence * 100)}%`} icon={<Target className="h-5 w-5" />} note={`${r.confidence_label} · ${r.evidence_quality}`} />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-4 sm:p-5 lg:col-span-3">
          <h3 className="font-display text-lg font-semibold">Likelihood vs impact matrix</h3>
          <p className="mb-4 text-sm text-muted">Likelihood is taken from exploitation evidence; impact from the published CVSS score.</p>
          <div className="flex gap-2">
            <p className="micro hidden w-4 shrink-0 self-center [writing-mode:vertical-rl] rotate-180 sm:block">Likelihood</p>
            <div className="min-w-0 flex-1">
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5" role="grid" aria-label="Risk matrix">
                {[5, 4, 3, 2, 1].flatMap((l) => [1, 2, 3, 4, 5].map((i) => {
                  const t = tier(l * i);
                  const here = l === likelihood && i === impact;
                  return (
                    <div key={`${l}-${i}`} role="gridcell" aria-label={`${LIKE[5 - l]} likelihood, ${IMPACT[i - 1]} impact: ${t.l}${here ? ' (this threat)' : ''}`}
                      className={cx('flex h-11 items-center justify-center rounded-md border font-mono text-[10px] font-semibold sm:h-14 sm:text-[11px]', here && 'ring-2 ring-fg ring-offset-2 ring-offset-card')} style={{ color: t.c, borderColor: t.c + '66', background: t.c + (here ? '55' : '1f') }}>
                      {here ? <span className="h-3 w-3 rounded-full bg-fg" /> : t.l}
                    </div>
                  );
                }))}
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1 text-center font-label text-[10px] uppercase tracking-wide text-muted sm:gap-1.5">{IMPACT.map((x) => <span key={x} className={x === IMPACT[impact - 1] ? 'font-bold text-accent' : ''}>{x}</span>)}</div>
              <p className="micro mt-1 text-center">Impact</p>
            </div>
          </div>
          <p className="mt-4 rounded-lg bg-bg2 p-3 text-xs text-muted">This threat sits at <span className="font-semibold text-fg">{LIKE[5 - likelihood]} likelihood / {IMPACT[impact - 1]} impact</span>. {r.priority_basis}</p>
        </Card>

        <Card className="p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold">Remediation progress</h3><span className="font-mono text-xs text-muted">{doneN}/{total}</span></div>
          <div className="my-3 h-2 overflow-hidden rounded-full bg-lowest"><div className="h-full rounded-full bg-cyan transition-all" style={{ width: total ? `${(doneN / total) * 100}%` : '0%' }} /></div>
          {total === 0 ? <p className="text-sm text-muted">No recommendations were derived from the evidence.</p> : (
            <ul className="space-y-2">
              {a.recommendations.map((x) => (
                <li key={x.id}><label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line2 bg-lowest p-3">
                  <input type="checkbox" checked={done.has(x.id)} onChange={() => toggle(x.id)} className="mt-1 h-4 w-4 shrink-0 accent-cyan" />
                  <span className="min-w-0 flex-1"><span className={cx('wrap-anywhere block text-sm font-semibold', done.has(x.id) && 'text-muted line-through')} title={x.action}>{trunc(x.action, 170)}</span><span className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted"><span style={{ color: PRIO_C[x.priority] }}>{x.priority}</span><span>{x.team}</span><span>{x.origin === 'ai' ? 'AI suggested' : x.origin === 'source' ? 'From source' : 'Rule-based'}</span></span></span>
                </label></li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-dim">Tracking is stored in this browser only; it does not change the assessed risk.</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 sm:p-5"><h3 className="micro mb-2">Potential business impact</h3><p className="wrap-anywhere text-sm leading-relaxed">{r.business_impact}</p></Card>
        <Card className="p-4 sm:p-5"><h3 className="micro mb-2">Exposure considerations</h3><p className="wrap-anywhere text-sm leading-relaxed">{r.exposure_considerations}</p>{inv.context && <p className="wrap-anywhere mt-3 rounded-lg border border-line2 bg-lowest p-3 text-xs text-muted"><span className="font-semibold text-fg">Your context: </span>{inv.context}</p>}</Card>
        <Card className="p-4 sm:p-5"><h3 className="micro mb-2">Exploitation basis</h3><p className="wrap-anywhere text-sm leading-relaxed">{r.exploitation_basis}</p>{r.affected_products.length > 0 && <p className="wrap-anywhere mt-3 text-xs text-muted"><span className="font-semibold text-fg">Affected: </span>{r.affected_products.slice(0, 6).join('; ')}</p>}</Card>
      </div>

      {a.limitations.length > 0 && <Card className="p-4"><h3 className="micro mb-2">What this assessment cannot tell you</h3><ul className="list-disc space-y-1.5 pl-4 text-xs text-muted">{a.limitations.map((l, i) => <li key={i} className="wrap-anywhere">{l}</li>)}</ul><p className="mt-2 text-xs"><SafeLink href={inv.sources[0]?.source_url ?? ''}>Primary source</SafeLink></p></Card>}
    </div>
  );
}
