import { Maximize2, Minus, Network, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import InvHeader from '../components/InvHeader';
import { SourceComparison } from '../components/ResultSections';
import { Card, ErrorBanner, Pill, SafeLink, Spinner, VerificationBadge, cx } from '../components/ui';
import { trunc } from '../lib/format';
import { useInvestigation } from '../lib/hooks';
import type { Investigation, SourceEvidence } from '../lib/types';

type Cat = 'root' | 'source' | 'product' | 'conflict' | 'hypothesis' | 'exploit' | 'mitigation';
type Status = 'corroborated' | 'conflicting' | 'hypothesis' | 'neutral';
interface GNode { id: string; cat: Cat; label: string; sub: string; status: Status; edge: string; source?: SourceEvidence; detail?: React.ReactNode }

const COLOR: Record<Cat, string> = { root: '#4cd7f6', source: '#06b6d4', product: '#ffb4ab', conflict: '#f97316', hypothesis: '#a78bfa', exploit: '#ef4444', mitigation: '#10b981' };
const FILTERS = [['all', 'All artifacts'], ['corroborated', 'Corroborated'], ['conflicting', 'Conflicting'], ['hypothesis', 'AI hypotheses']] as const;

function summarize(s: SourceEvidence): string {
  const f = s.fields;
  if (!f) return s.state === 'completed' ? 'No data extracted' : `Source ${s.state}`;
  if (f.found === false) return 'No record found at this source';
  return [f.identifier, f.cvss_score ? `CVSS ${f.cvss_score}` : null, f.severity, f.exploitation_status && f.exploitation_status.length < 80 ? f.exploitation_status : null].filter(Boolean).join(' · ') || 'Page read; no scoring published';
}

/** Build the artifact graph strictly from stored evidence and analysis. */
function buildGraph(inv: Investigation): GNode[] {
  const a = inv.analysis!;
  const nodes: GNode[] = [];
  const conflictSources = new Set(a.conflicts.flatMap((c) => c.values.map((v) => v.source_name)));
  const matched = new Set(a.source_comparison.filter((r) => r.agreement === 'match').flatMap((r) => r.values.filter((v) => v.value).map((v) => v.source_name)));
  for (const s of inv.sources.filter((x) => x.state === 'completed')) {
    const st: Status = conflictSources.has(s.source_name) ? 'conflicting' : matched.has(s.source_name) ? 'corroborated' : 'neutral';
    nodes.push({ id: `src-${s.source_id}`, cat: 'source', label: s.source_name.replace(/^(NIST |Vendor advisory \()/, (m) => m), sub: s.source_kind.replace(/-/g, ' '), status: st, edge: st === 'conflicting' ? 'CONFLICTS' : st === 'corroborated' ? 'CORROBORATES' : 'REPORTS', source: s });
  }
  if (a.risk.exploitation_status === 'Confirmed exploited') nodes.push({ id: 'exploit', cat: 'exploit', label: 'Exploitation reported', sub: 'source-confirmed', status: 'corroborated', edge: 'EXPLOITED', detail: a.risk.exploitation_basis });
  a.risk.affected_products.slice(0, 3).forEach((p, i) => nodes.push({ id: `prod-${i}`, cat: 'product', label: trunc(p, 30), sub: 'affected product', status: 'neutral', edge: 'AFFECTS', detail: p }));
  a.conflicts.slice(0, 3).forEach((c) => nodes.push({ id: `cf-${c.id}`, cat: 'conflict', label: trunc(`Conflict: ${c.field}`, 30), sub: `${c.values.length} sources disagree`, status: 'conflicting', edge: 'CONFLICT' }));
  a.findings.filter((f) => f.verification === 'HYPOTHESIS').slice(0, 3).forEach((f) => nodes.push({ id: `hy-${f.id}`, cat: 'hypothesis', label: trunc(f.title, 30), sub: 'AI hypothesis', status: 'hypothesis', edge: 'AI HYPOTHESIS', detail: f.description }));
  const mit = inv.sources.find((s) => s.fields?.mitigation)?.fields?.mitigation;
  if (mit) nodes.push({ id: 'mit', cat: 'mitigation', label: 'Vendor mitigation', sub: 'from source', status: 'corroborated', edge: 'REMEDIATES', detail: mit });
  return nodes;
}

export default function Correlation() {
  const { id = '' } = useParams();
  const { data: inv, error, loading } = useInvestigation(id);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [sel, setSel] = useState<string>('root');
  const [zoom, setZoom] = useState(1);
  const nodes = useMemo(() => (inv?.analysis ? buildGraph(inv) : []), [inv]);

  if (loading && !inv) return <Spinner label="Loading correlation..." />;
  if (error && !inv) return <ErrorBanner message={error} />;
  if (!inv) return null;
  const a = inv.analysis;
  if (!a) return <div className="space-y-4"><InvHeader inv={inv} /><ErrorBanner message="Correlation is available once the investigation has produced an analysis." action={<Link to={`/investigations/${id}`} className="text-sm">Open investigation</Link>} /></div>;

  const W = 900, H = 560, cx0 = W / 2, cy0 = H / 2, rx = 340, ry = 205;
  const pos = new Map(nodes.map((n, i) => { const ang = -Math.PI / 2 + (i / Math.max(nodes.length, 1)) * Math.PI * 2; return [n.id, { x: cx0 + rx * Math.cos(ang), y: cy0 + ry * Math.sin(ang) }]; }));
  const visible = (n: GNode) => filter === 'all' || n.status === filter;
  const compared = a.source_comparison.filter((r) => r.agreement === 'match' || r.agreement === 'conflict');
  const agreement = compared.length ? Math.round((compared.filter((r) => r.agreement === 'match').length / compared.length) * 100) : null;
  const selected = sel === 'root' ? null : nodes.find((n) => n.id === sel) ?? null;
  const conflictFor = selected?.cat === 'conflict' ? a.conflicts.find((c) => `cf-${c.id}` === selected.id) : null;
  const sourceRows = inv.sources.filter((s) => s.state === 'completed').map((s) => {
    const inConflict = a.conflicts.filter((c) => c.values.some((v) => v.source_name === s.source_name));
    const hasMatch = a.source_comparison.some((r) => r.agreement === 'match' && r.values.some((v) => v.source_name === s.source_name && v.value));
    return { s, status: inConflict.length ? 'Conflicting' : hasMatch ? 'Corroborated' : 'Single source', inConflict };
  });

  return (
    <div className="space-y-4">
      <InvHeader inv={inv} title="Evidence correlation" sub={<span className="wrap-anywhere font-mono">· {inv.target}</span>} />
      <div className="no-print flex flex-wrap gap-2" role="tablist" aria-label="Artifact filter">
        {FILTERS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={cx('min-h-10 rounded-full border px-4 text-sm font-medium', filter === k ? 'border-accent bg-cyan/15 text-accent' : 'border-line2 bg-bg2 text-muted hover:text-fg')}>{label}</button>)}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Network className="h-5 w-5 text-accent" aria-hidden />Threat correlation graph</h3>
            <Pill color="#4cd7f6">{nodes.length + 1} nodes · {nodes.length} edges</Pill>
          </div>
          {/* Graph on md+, list on small screens */}
          <div className="relative hidden bg-lowest md:block" style={{ backgroundImage: 'linear-gradient(#1e293b55 1px, transparent 1px), linear-gradient(90deg, #1e293b55 1px, transparent 1px)', backgroundSize: '32px 32px' }}>
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Correlation graph of sources, products, conflicts and hypotheses">
              <g transform={`translate(${cx0} ${cy0}) scale(${zoom}) translate(${-cx0} ${-cy0})`}>
                {nodes.map((n) => {
                  const p = pos.get(n.id)!;
                  const dim = !visible(n);
                  const col = n.status === 'conflicting' ? COLOR.conflict : COLOR[n.cat];
                  return (
                    <g key={`e-${n.id}`} opacity={dim ? 0.15 : 1}>
                      <line x1={cx0} y1={cy0} x2={p.x} y2={p.y} stroke={col} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray={n.cat === 'hypothesis' ? '5 4' : undefined} />
                      <text x={(cx0 + p.x) / 2} y={(cy0 + p.y) / 2} textAnchor="middle" fontSize={9} fontFamily="JetBrains Mono Variable, monospace" fill="#94a3b8" stroke="#090e19" strokeWidth={4} paintOrder="stroke">{n.edge}</text>
                    </g>
                  );
                })}
                <g onClick={() => setSel('root')} className="cursor-pointer" tabIndex={0} role="button" aria-label="Root artifact" onKeyDown={(e) => e.key === 'Enter' && setSel('root')}>
                  <rect x={cx0 - 100} y={cy0 - 34} width={200} height={68} rx={10} fill="#0a1120" stroke="#4cd7f6" strokeWidth={sel === 'root' ? 3 : 1.5} />
                  <text x={cx0} y={cy0 - 12} textAnchor="middle" fontSize={9} letterSpacing={1.5} fill="#4cd7f6" fontFamily="IBM Plex Sans">ROOT ARTIFACT</text>
                  <text x={cx0} y={cy0 + 7} textAnchor="middle" fontSize={14} fontWeight={700} fill="#f8fafc" fontFamily="JetBrains Mono Variable, monospace">{trunc(inv.target, 22)}</text>
                  <text x={cx0} y={cy0 + 24} textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily="JetBrains Mono Variable, monospace">{a.risk.cvss_score ? `CVSS ${a.risk.cvss_score.toFixed(1)} · ` : ''}{a.risk.reported_severity}</text>
                </g>
                {nodes.map((n) => {
                  const p = pos.get(n.id)!;
                  const dim = !visible(n);
                  const col = n.status === 'conflicting' && n.cat === 'source' ? COLOR.conflict : COLOR[n.cat];
                  return (
                    <g key={n.id} opacity={dim ? 0.2 : 1} onClick={() => setSel(n.id)} onKeyDown={(e) => e.key === 'Enter' && setSel(n.id)} className="cursor-pointer" tabIndex={0} role="button" aria-label={`${n.label}, ${n.sub}`}>
                      <rect x={p.x - 78} y={p.y - 24} width={156} height={48} rx={8} fill="#0f172a" stroke={col} strokeWidth={sel === n.id ? 3 : 1.25} />
                      <circle cx={p.x - 62} cy={p.y - 6} r={4} fill={col} />
                      <text x={p.x - 52} y={p.y - 2} fontSize={11} fontWeight={600} fill="#f8fafc" fontFamily="Inter Variable, sans-serif">{trunc(n.label, 21)}</text>
                      <text x={p.x - 62} y={p.y + 14} fontSize={9} fill="#94a3b8" fontFamily="JetBrains Mono Variable, monospace">{trunc(n.sub, 24)}</text>
                    </g>
                  );
                })}
              </g>
            </svg>
            <div className="absolute bottom-3 right-3 flex overflow-hidden rounded-md border border-line2 bg-card">
              <button type="button" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))} className="flex h-9 w-9 items-center justify-center hover:bg-elevated" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="flex h-9 w-9 items-center justify-center border-l border-line2 hover:bg-elevated" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
              <button type="button" onClick={() => setZoom(1)} className="flex h-9 items-center gap-1 border-l border-line2 px-3 font-mono text-xs hover:bg-elevated"><Maximize2 className="h-3.5 w-3.5" />Fit</button>
            </div>
          </div>
          <ul className="space-y-2 p-3 md:hidden">
            <li><button type="button" onClick={() => setSel('root')} className={cx('w-full rounded-lg border p-3 text-left', sel === 'root' ? 'border-accent bg-cyan/10' : 'border-line2 bg-bg2')}><span className="micro !text-accent">Root artifact</span><p className="wrap-anywhere font-mono text-sm font-semibold">{inv.target}</p></button></li>
            {nodes.filter(visible).map((n) => <li key={n.id}><button type="button" onClick={() => setSel(n.id)} className={cx('w-full rounded-lg border p-3 text-left', sel === n.id ? 'border-accent bg-cyan/10' : 'border-line2 bg-bg2')}><span className="flex items-center justify-between gap-2"><span className="wrap-anywhere text-sm font-semibold">{n.label}</span><span className="font-mono text-[10px] text-muted">{n.edge}</span></span><span className="font-mono text-[11px] text-muted">{n.sub}</span></button></li>)}
          </ul>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[11px] text-muted">{([['source', 'Source'], ['product', 'Affected product'], ['conflict', 'Conflict'], ['hypothesis', 'AI hypothesis'], ['exploit', 'Exploitation'], ['mitigation', 'Mitigation']] as [Cat, string][]).map(([c, l]) => <span key={c} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: COLOR[c] }} />{l}</span>)}</div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold">Selected artifact</h3>{selected ? <Pill color={COLOR[selected.cat]}>{selected.cat}</Pill> : <Pill color="#4cd7f6">root</Pill>}</div>
          {!selected ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-line2 bg-lowest p-3"><p className="micro">Artifact identifier</p><p className="wrap-anywhere mt-1 font-mono text-lg font-semibold">{inv.target}</p><p className="mt-0.5 text-sm text-muted">{a.risk.threat_name}</p></div>
              <div className="rounded-lg border border-line2 bg-lowest p-3"><div className="flex items-center justify-between"><p className="micro">Source agreement</p><span className="font-display text-xl font-bold text-accent">{agreement == null ? 'n/a' : `${agreement}%`}</span></div><div className="mt-2 h-1.5 rounded-full bg-bg"><div className="h-full rounded-full bg-cyan" style={{ width: `${agreement ?? 0}%` }} /></div><p className="mt-1.5 text-[11px] text-dim">{compared.length ? `${compared.filter((r) => r.agreement === 'match').length} of ${compared.length} comparable fields match across sources.` : 'Not enough multi-source fields to compare.'}</p></div>
              <div className="grid grid-cols-2 gap-2"><div className="rounded-lg border border-line2 bg-lowest p-3"><p className="micro !text-[10px]">Severity</p><p className="font-semibold">{a.risk.reported_severity}</p></div><div className="rounded-lg border border-line2 bg-lowest p-3"><p className="micro !text-[10px]">Confidence</p><p className="font-semibold">{Math.round(a.risk.confidence * 100)}%</p></div></div>
              <p className="text-xs text-dim">Select a node in the graph to inspect its evidence.</p>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border border-line2 bg-lowest p-3"><p className="micro">Artifact identifier</p><p className="wrap-anywhere mt-1 font-mono text-base font-semibold">{selected.label}</p><p className="font-mono text-xs text-muted">{selected.sub}</p></div>
              {selected.source && (
                <>
                  <p className="wrap-anywhere text-muted">{summarize(selected.source)}</p>
                  <p className="text-xs">Resolution: <span className="font-semibold" style={{ color: selected.status === 'conflicting' ? '#f97316' : selected.status === 'corroborated' ? '#10b981' : '#94a3b8' }}>{selected.status === 'neutral' ? 'Single source' : selected.status}</span></p>
                  {selected.source.fields?.evidence_quotes.slice(0, 2).map((q, i) => <blockquote key={i} className="wrap-anywhere border-l-2 border-accent bg-lowest px-3 py-2 text-xs text-muted">{q}</blockquote>)}
                  <p className="text-xs"><SafeLink href={selected.source.source_url}>Open source page</SafeLink></p>
                  <p className="font-mono text-[11px] text-dim">TinyFish run {selected.source.tinyfish_run_id}</p>
                </>
              )}
              {conflictFor && (
                <div className="space-y-2">{conflictFor.values.map((v) => <div key={v.source_name} className="rounded-lg border border-high/40 bg-high/5 p-2.5"><p className="text-[11px] text-muted">{v.source_name}</p><p className="wrap-anywhere text-sm font-medium">{v.value}</p></div>)}<p className="text-xs text-muted"><span className="font-semibold text-fg">Possible explanation: </span>{conflictFor.possible_explanation}</p></div>
              )}
              {selected.cat === 'hypothesis' && <div className="space-y-2"><VerificationBadge v="HYPOTHESIS" /><p className="wrap-anywhere text-muted">{selected.detail}</p><p className="rounded-lg bg-bg2 p-2.5 text-xs text-muted">AI interpretation. It is not a verified fact and has no direct source; confirm before acting.</p></div>}
              {(selected.cat === 'product' || selected.cat === 'exploit' || selected.cat === 'mitigation') && <p className="wrap-anywhere text-muted">{selected.detail}</p>}
            </div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3"><h3 className="font-display text-lg font-semibold">Cross-source evidence matrix</h3><span className="micro">{sourceRows.length} sources correlated</span></div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm"><thead className="bg-bg2"><tr className="micro">{['Source', 'Primary assertion', 'Resolution'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{sourceRows.map(({ s, status }) => (
              <tr key={s.source_id} className="hover:bg-elevated"><td className="whitespace-nowrap px-4 py-3 font-semibold">{s.source_name}</td><td className="wrap-anywhere px-4 py-3 font-mono text-[13px] text-muted">{summarize(s)}</td><td className="px-4 py-3"><Pill color={status === 'Conflicting' ? '#f97316' : status === 'Corroborated' ? '#10b981' : '#94a3b8'}>{status}</Pill></td></tr>
            ))}</tbody></table>
        </div>
        <ul className="space-y-2 p-3 md:hidden">{sourceRows.map(({ s, status }) => <li key={s.source_id} className="rounded-lg border border-line2 bg-bg2 p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{s.source_name}</span><Pill color={status === 'Conflicting' ? '#f97316' : status === 'Corroborated' ? '#10b981' : '#94a3b8'}>{status}</Pill></div><p className="wrap-anywhere mt-1.5 font-mono text-xs text-muted">{summarize(s)}</p></li>)}</ul>
      </Card>
      <section><h3 className="micro mb-3">Field-by-field comparison</h3><SourceComparison rows={a.source_comparison} /></section>
    </div>
  );
}
