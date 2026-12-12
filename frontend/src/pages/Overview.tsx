import { Activity, AlertTriangle, ArrowRight, BadgeCheck, ChevronDown, ChevronUp, Radar, ShieldAlert, Timer, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Area, Bar, CartesianGrid, Cell, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState, ErrorBanner, Kpi, SEV_COLOR, SeverityBadge, Spinner, StatusPill, TYPE_LABEL, cx } from '../components/ui';
import { api } from '../lib/api';
import { ago, durationOf, fmtDuration, trunc } from '../lib/format';
import { useAsync, useInvestigations } from '../lib/hooks';
import type { Investigation, InvestigationType, Severity } from '../lib/types';

type Range = '24H' | '7D' | '30D' | '90D';
const RANGES: Record<Range, { ms: number; bucket: number; label: (d: Date) => string }> = {
  '24H': { ms: 864e5, bucket: 36e5, label: (d) => `${String(d.getHours()).padStart(2, '0')}:00` },
  '7D': { ms: 7 * 864e5, bucket: 864e5, label: (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) },
  '30D': { ms: 30 * 864e5, bucket: 864e5, label: (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) },
  '90D': { ms: 90 * 864e5, bucket: 7 * 864e5, label: (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) },
};

/** Bucket real investigations (created_at) into the chosen window. */
function series(list: Investigation[], range: Range) {
  const { ms, bucket, label } = RANGES[range];
  const end = Date.now();
  const start = end - ms;
  const n = Math.ceil(ms / bucket);
  const rows = Array.from({ length: n }, (_, i) => ({ t: start + i * bucket, name: label(new Date(start + i * bucket)), total: 0, severe: 0 }));
  for (const i of list) {
    const t = new Date(i.created_at).getTime();
    if (t < start || t > end) continue;
    const idx = Math.min(n - 1, Math.floor((t - start) / bucket));
    rows[idx].total += 1;
    if (i.status === 'completed' && (i.severity === 'Critical' || i.severity === 'High')) rows[idx].severe += 1;
  }
  return rows;
}

const tip = { contentStyle: { background: '#0a1120', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc', fontSize: 12 }, cursor: { fill: '#ffffff0d' } };

const TRIAGE: { id: InvestigationType; label: string; placeholder: string }[] = [
  { id: 'cve', label: 'CVE', placeholder: 'e.g. CVE-2024-3400' },
  { id: 'domain', label: 'Domain', placeholder: 'e.g. example.com' },
  { id: 'url', label: 'URL', placeholder: 'https://example.com/path' },
  { id: 'emerging', label: 'Threat', placeholder: 'e.g. Citrix exploitation campaign' },
];

/** Mobile quick-launch triage (Stitch screen 02). Submits via the same validated flow on /investigate. */
function QuickTriage() {
  const nav = useNavigate();
  const [type, setType] = useState<InvestigationType>('cve');
  const [v, setV] = useState('');
  const cur = TRIAGE.find((t) => t.id === type)!;
  return (
    <form className="rounded-lg border border-line bg-card p-4 lg:hidden" onSubmit={(e) => { e.preventDefault(); nav(`/investigate?type=${type}&target=${encodeURIComponent(v.trim())}`); }}>
      <div className="mb-3 flex items-center justify-between"><span className="micro">Autonomous triage</span><span className="rounded-full border border-cyan/40 bg-cyan/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-accent">Engine ready</span></div>
      <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Investigation type">
        {TRIAGE.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={type === t.id} onClick={() => setType(t.id)} className={cx('min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium', type === t.id ? 'border-accent bg-cyan/15 text-accent' : 'border-line2 bg-bg2 text-muted')}>{t.label}</button>
        ))}
      </div>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={cur.placeholder} aria-label="Investigation target" autoCapitalize="off" spellCheck={false} className="mb-3 h-12 w-full rounded-md border border-line2 bg-lowest px-4 font-mono text-sm text-fg placeholder:text-dim focus:border-accent" />
      <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-blue text-base font-semibold text-white"><Zap className="h-5 w-5" aria-hidden /> Investigate Threat</button>
    </form>
  );
}

function MobileCard({ i }: { i: Investigation }) {
  const [open, setOpen] = useState(false);
  const a = i.analysis;
  return (
    <li className="rounded-lg border border-line bg-card">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 p-3 text-left">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {i.status === 'completed' ? <SeverityBadge severity={i.severity} /> : <StatusPill status={i.status} />}
            {i.cvss_score ? <span className="font-mono text-xs text-muted">CVSS {i.cvss_score.toFixed(1)}</span> : null}
            <span className="font-mono text-[11px] text-dim">{ago(i.created_at)}</span>
          </div>
          <p className="wrap-anywhere font-display text-base font-semibold">{i.target}</p>
        </div>
        {open ? <ChevronUp className="h-5 w-5 shrink-0 text-muted" /> : <ChevronDown className="h-5 w-5 shrink-0 text-muted" />}
      </button>
      {open && (
        <div className="space-y-3 border-t border-line p-3 text-sm">
          {i.exploitation_status === 'Confirmed exploited' && <p className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 font-mono text-xs font-semibold text-[#ffb4ab]">ACTIVELY EXPLOITED (per source)</p>}
          <p className="text-muted">{i.sources.filter((s) => s.state === 'completed').length} of {i.sources.length} sources completed</p>
          {i.confidence != null && (
            <div><div className="mb-1 flex justify-between text-xs text-muted"><span>Evidence confidence</span><span className="font-mono text-accent">{Math.round(i.confidence * 100)}%</span></div><div className="h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-cyan" style={{ width: `${Math.round(i.confidence * 100)}%` }} /></div></div>
          )}
          {a && <p className="wrap-anywhere text-xs text-muted">{trunc(a.summary, 180)}</p>}
          <Link to={`/investigations/${i.investigation_id}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold">Open investigation <ArrowRight className="h-4 w-4" /></Link>
        </div>
      )}
    </li>
  );
}

export default function Overview() {
  const stats = useAsync(() => api.stats(), [], () => 8000);
  const inv = useInvestigations(4000);
  const [range, setRange] = useState<Range>('30D');
  const s = stats.data;
  const list = inv.data ?? [];
  const completed = list.filter((i) => i.status === 'completed');

  const chart = useMemo(() => series(list, range), [list, range]);
  const durations = completed.map(durationOf).filter((d): d is number => d != null);
  const mttc = durations.length ? fmtDuration(durations.reduce((a, b) => a + b, 0) / durations.length) : '-';
  const confs = completed.map((i) => i.confidence).filter((c): c is number => c != null);
  const avgConf = confs.length ? `${((confs.reduce((a, b) => a + b, 0) / confs.length) * 100).toFixed(1)}%` : '-';
  const sevData = (['Critical', 'High', 'Medium', 'Low', 'Unknown'] as Severity[]).map((k) => ({ name: k, value: s?.severity_distribution[k] ?? 0 })).filter((d) => d.value > 0);
  const sevTotal = sevData.reduce((a, d) => a + d.value, 0);
  const kev = completed.find((i) => i.exploitation_status === 'Confirmed exploited');
  const conflicted = completed.find((i) => (i.analysis?.conflicts.length ?? 0) > 0);

  if (stats.loading && !s) return <Spinner />;

  return (
    <div className="space-y-5">
      {(stats.error || inv.error) && <ErrorBanner message={stats.error ?? inv.error ?? ''} />}
      <QuickTriage />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Key metrics">
        <Kpi label="Active investigations" value={s?.active ?? 0} icon={<Activity className="h-5 w-5" />} note={`${s?.completed ?? 0} completed`} />
        <Kpi label="Critical threats" value={s?.critical ?? 0} tone="#ffb4ab" icon={<AlertTriangle className="h-5 w-5" />} note={s?.confirmed_exploited ? `${s.confirmed_exploited} actively exploited` : undefined} />
        <Kpi label="Mean time to correlate" value={mttc} icon={<Timer className="h-5 w-5" />} note={durations.length ? `${durations.length} runs` : 'no runs yet'} />
        <Kpi label="Avg confidence" value={avgConf} icon={<BadgeCheck className="h-5 w-5" />} note={confs.length ? `${confs.length} reports` : 'no reports yet'} />
      </section>
      <p className="-mt-2 text-xs text-dim">Every figure is computed from investigations stored on this server. No demo data is shown.</p>

      {s && s.total === 0 ? (
        <EmptyState icon={<ShieldAlert className="h-10 w-10" />} title="No investigations yet" text="Run your first live investigation. TinyFish will browse NVD, CISA KEV, CVE.org and vendor advisories, then CyberSentinel correlates the evidence." action={<Link to="/investigate" className="inline-flex min-h-11 items-center rounded-md bg-blue px-5 text-sm font-semibold text-white no-underline">Investigate a threat</Link>} />
      ) : (
        <>
          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="p-4 sm:p-5 lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="font-display text-lg font-semibold">Investigation volume ({range})</h3><p className="text-sm text-muted">Started investigations, with critical/high outcomes</p></div>
                <div className="flex rounded-md border border-line2 bg-lowest p-0.5 font-mono text-xs" role="tablist" aria-label="Timeframe">
                  {(Object.keys(RANGES) as Range[]).map((r) => (
                    <button key={r} type="button" role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={cx('min-h-9 rounded px-3', range === r ? 'bg-cyan/20 text-accent' : 'text-muted hover:text-fg')}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="h-56 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chart} margin={{ left: -24, right: 4, top: 4 }}>
                    <defs><linearGradient id="vol" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4cd7f6" stopOpacity={0.35} /><stop offset="100%" stopColor="#4cd7f6" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono Variable' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
                    <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip {...tip} />
                    <Area type="monotone" dataKey="total" name="Started" stroke="#4cd7f6" strokeWidth={2} fill="url(#vol)" />
                    <Bar dataKey="severe" name="Critical / High" fill="#ef4444" fillOpacity={0.75} radius={[3, 3, 0, 0]} barSize={14} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-4 sm:p-5">
              <h3 className="font-display text-lg font-semibold">Severity distribution</h3>
              <p className="mb-2 text-sm text-muted">Completed investigations by reported severity</p>
              {sevData.length === 0 ? <p className="py-12 text-center text-sm text-muted">No completed investigations yet.</p> : (
                <>
                  <div className="relative mx-auto h-44 w-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart><Pie data={sevData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none">{sevData.map((d) => <Cell key={d.name} fill={SEV_COLOR[d.name as Severity]} />)}</Pie><Tooltip {...tip} /></PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-bold tnum">{sevTotal}</span><span className="micro">Investigations</span></div>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {sevData.map((d) => (
                      <li key={d.name} className="flex items-center justify-between"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SEV_COLOR[d.name as Severity] }} />{d.name}</span><span className="font-mono text-muted">{Math.round((d.value / sevTotal) * 100)}% ({d.value})</span></li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between gap-3 p-4 sm:p-5"><div><h3 className="font-display text-lg font-semibold">Recent investigations</h3><p className="text-sm text-muted">Latest autonomous research runs</p></div><Link to="/history" className="inline-flex items-center gap-1 text-sm font-medium">View all <ArrowRight className="h-4 w-4" /></Link></div>
              {inv.loading && !inv.data ? <Spinner /> : (
                <>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-y border-line bg-bg2"><tr className="micro"><th className="px-4 py-3 font-semibold">Case ID</th><th className="px-4 py-3 font-semibold">Target</th><th className="px-4 py-3 font-semibold">Severity</th><th className="px-4 py-3 font-semibold">CVSS</th><th className="hidden px-4 py-3 font-semibold 2xl:table-cell">Confidence</th><th className="px-4 py-3 font-semibold">Status</th></tr></thead>
                      <tbody className="divide-y divide-line">
                        {list.slice(0, 7).map((i) => (
                          <tr key={i.investigation_id} className="hover:bg-elevated">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs"><Link to={`/investigations/${i.investigation_id}`}>{i.investigation_id}</Link></td>
                            <td className="px-4 py-3"><span className="wrap-anywhere block max-w-[230px] font-mono text-[13px] font-medium">{i.target}</span><span className="text-[11px] text-dim">{TYPE_LABEL[i.investigation_type]}</span></td>
                            <td className="px-4 py-3">{i.status === 'completed' ? <SeverityBadge severity={i.severity} /> : <span className="text-dim">-</span>}</td>
                            <td className="px-4 py-3 font-mono" style={{ color: i.cvss_score && i.cvss_score >= 9 ? '#ffb4ab' : undefined }}>{i.cvss_score ? i.cvss_score.toFixed(1) : '-'}</td>
                            <td className="hidden px-4 py-3 font-mono 2xl:table-cell">{i.confidence != null ? `${Math.round(i.confidence * 100)}%` : '-'}</td>
                            <td className="px-4 py-3"><StatusPill status={i.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="space-y-2.5 p-3 pt-0 md:hidden">{list.slice(0, 6).map((i) => <MobileCard key={i.investigation_id} i={i} />)}</ul>
                </>
              )}
            </Card>

            <Card className="p-4 sm:p-5">
              <h3 className="font-display text-lg font-semibold">Priority intelligence</h3>
              <p className="mb-4 text-sm text-muted">Exploitation alerts and conflicting findings</p>
              <div className="space-y-3">
                {kev ? (
                  <Link to={`/investigations/${kev.investigation_id}`} className="block rounded-lg border border-critical/40 bg-critical/10 p-4 text-fg no-underline">
                    <div className="mb-2 flex items-center justify-between gap-2"><span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-[#ffb4ab]"><span className="cs-pulse h-1.5 w-1.5 rounded-full bg-critical" />Exploitation confirmed</span>{kev.cvss_score ? <span className="font-mono text-[11px] text-muted">CVSS {kev.cvss_score.toFixed(1)}</span> : null}</div>
                    <p className="wrap-anywhere font-mono text-sm font-semibold">{kev.target}</p>
                    <p className="wrap-anywhere mt-1.5 text-xs text-muted">{trunc(kev.analysis?.risk.exploitation_basis ?? 'A source reports exploitation in the wild.', 170)}</p>
                  </Link>
                ) : <p className="rounded-lg border border-line p-4 text-sm text-muted">No investigated threat has a source-confirmed exploitation report.</p>}
                {conflicted ? (
                  <Link to={`/investigations/${conflicted.investigation_id}/correlation`} className="block rounded-lg border border-line2 bg-lowest p-4 text-fg no-underline">
                    <div className="mb-2 flex items-center justify-between gap-2"><span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-medium"><AlertTriangle className="h-3.5 w-3.5" />Conflicting findings</span><span className="font-mono text-[11px] text-muted">{conflicted.analysis!.conflicts.length} conflict{conflicted.analysis!.conflicts.length === 1 ? '' : 's'}</span></div>
                    <p className="wrap-anywhere font-mono text-sm font-semibold">{conflicted.target}</p>
                    <p className="wrap-anywhere mt-1.5 text-xs text-muted">{trunc(conflicted.analysis!.conflicts[0].summary, 170)}</p>
                  </Link>
                ) : <p className="rounded-lg border border-line p-4 text-sm text-muted">No conflicting source assertions detected so far.</p>}
                <Link to="/investigate" className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-line2 text-sm font-medium text-fg no-underline hover:border-accent/50"><Radar className="h-4 w-4" aria-hidden /> Start a new investigation</Link>
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
