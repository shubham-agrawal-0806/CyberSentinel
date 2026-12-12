import { CheckCircle2, CircleDashed, CircleX, Loader2, Quote } from 'lucide-react';
import type { Analysis, Conflict, Finding, Investigation, Recommendation, SourceEvidence } from '../lib/types';
import { Card, Collapsible, ConfidenceBar, SafeLink, SectionTitle, SeverityBadge, VerificationBadge, cx, fmtDate } from './ui';

export function FindingsList({ findings }: { findings: Finding[] }) {
  if (!findings.length) return <Card className="p-4 text-sm text-muted">No findings could be derived from the collected evidence.</Card>;
  return (
    <div className="space-y-2.5">
      {findings.map((f, i) => (
        <Collapsible
          key={f.id}
          defaultOpen={i < 2}
          title={
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><VerificationBadge v={f.verification} /><ConfidenceBar value={f.confidence} /></div>
              <p className="wrap-anywhere text-sm font-semibold">{f.title}</p>
            </div>
          }
        >
          <p className="wrap-anywhere whitespace-pre-line text-sm leading-relaxed">{f.description}</p>
          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
            <div><dt className="text-muted">Source</dt><dd className="wrap-anywhere">{f.source_names.length ? f.source_names.join(', ') : f.verification === 'HYPOTHESIS' ? 'AI interpretation - no direct source' : 'No source'}</dd></div>
            <div><dt className="text-muted">Published / updated</dt><dd>{f.date ?? 'Unavailable'}</dd></div>
            {f.source_urls.length > 0 && (
              <div className="sm:col-span-2"><dt className="text-muted">Source links</dt><dd className="space-y-1">{f.source_urls.map((u) => <div key={u}><SafeLink href={u} /></div>)}</dd></div>
            )}
          </dl>
        </Collapsible>
      ))}
    </div>
  );
}

const AGREE: Record<string, { label: string; c: string }> = {
  match: { label: 'Match', c: '#10b981' },
  conflict: { label: 'Conflict', c: '#f97316' },
  'single-source': { label: 'Single source', c: '#94a3b8' },
  unavailable: { label: 'Unavailable', c: '#64748b' },
};

export function SourceComparison({ rows }: { rows: Analysis['source_comparison'] }) {
  const names = [...new Set(rows.flatMap((r) => r.values.map((v) => v.source_name)))];
  if (!rows.length || !names.length) return <Card className="p-4 text-sm text-muted">Not enough source data to compare.</Card>;
  return (
    <>
      {/* Desktop/tablet: comparison matrix */}
      <div className="hidden overflow-x-auto rounded-lg border border-line bg-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-bg2 text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3 font-medium">Field</th>{names.map((n) => <th key={n} className="px-4 py-3 font-medium normal-case">{n}</th>)}<th className="px-4 py-3 font-medium">Agreement</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.field} className="align-top">
                <td className="whitespace-nowrap px-4 py-3 font-medium">{r.field}</td>
                {names.map((n) => {
                  const v = r.values.find((x) => x.source_name === n)?.value;
                  return <td key={n} className="wrap-anywhere max-w-[260px] px-4 py-3">{v ?? <span className="text-muted">unavailable</span>}</td>;
                })}
                <td className="px-4 py-3"><span className="text-xs font-semibold" style={{ color: AGREE[r.agreement].c }}>{AGREE[r.agreement].label}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile: stacked cards */}
      <div className="space-y-2.5 md:hidden">
        {rows.map((r) => (
          <Card key={r.field} className="p-4">
            <div className="mb-2 flex items-center justify-between gap-2"><span className="text-sm font-semibold">{r.field}</span><span className="text-xs font-semibold" style={{ color: AGREE[r.agreement].c }}>{AGREE[r.agreement].label}</span></div>
            <dl className="space-y-1.5 text-sm">
              {r.values.map((v) => (<div key={v.source_name}><dt className="text-xs text-muted">{v.source_name}</dt><dd className="wrap-anywhere">{v.value ?? <span className="text-muted">unavailable</span>}</dd></div>))}
            </dl>
          </Card>
        ))}
      </div>
    </>
  );
}

export function Conflicts({ conflicts }: { conflicts: Conflict[] }) {
  if (!conflicts.length) return <Card className="p-4 text-sm text-muted">No conflicts were detected between the sources that were researched.</Card>;
  return (
    <div className="space-y-3">
      {conflicts.map((c) => (
        <Card key={c.id} className="border-high/40 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2"><VerificationBadge v="CONFLICTING" /><span className="text-sm font-semibold">{c.field}</span></div>
          <p className="text-sm">{c.summary}</p>
          <ul className="mt-3 space-y-2">
            {c.values.map((v) => (
              <li key={v.source_name} className="rounded-lg border border-line bg-bg2 p-3 text-sm">
                <span className="text-xs text-muted">{v.source_name}</span>
                <p className="wrap-anywhere font-medium">{v.value}</p>
                <SafeLink href={v.source_url} className="text-xs" />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted"><span className="font-semibold text-fg">Possible explanation: </span>{c.possible_explanation}</p>
        </Card>
      ))}
    </div>
  );
}

const PRIO_C: Record<string, string> = { Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#10b981' };
export function Recommendations({ recs }: { recs: Recommendation[] }) {
  if (!recs.length) return <Card className="p-4 text-sm text-muted">No recommendations could be derived from the evidence.</Card>;
  return (
    <div className="space-y-2.5">
      {recs.map((r) => (
        <Card key={r.id} className="p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase" style={{ color: PRIO_C[r.priority], borderColor: PRIO_C[r.priority] + '66', background: PRIO_C[r.priority] + '14' }}>{r.priority}</span>
            <span className="text-[10px] uppercase tracking-wide text-muted">{r.origin === 'source' ? 'From source guidance' : r.origin === 'ai' ? 'AI suggested' : 'Rule-based'}</span>
          </div>
          <p className="wrap-anywhere text-sm font-semibold">{r.action}</p>
          <p className="wrap-anywhere mt-1.5 text-sm text-muted">{r.reason}</p>
          <div className="mt-2 flex flex-col gap-1 text-xs text-muted sm:flex-row sm:flex-wrap sm:gap-x-4">
            <span>Team: <span className="text-fg">{r.team}</span></span>
            {r.supporting_source && <span className="wrap-anywhere">Source: <SafeLink href={r.supporting_source.url}>{r.supporting_source.name}</SafeLink></span>}
          </div>
        </Card>
      ))}
    </div>
  );
}

export function RiskPanel({ inv }: { inv: Investigation }) {
  const r = inv.analysis!.risk;
  const rows: [string, React.ReactNode][] = [
    ['Threat category', r.threat_category],
    ['Reported severity (sources)', <SeverityBadge key="s" severity={r.reported_severity} />],
    ['CVSS score', r.cvss_score ? r.cvss_score.toFixed(1) : 'Unavailable'],
    ['Exploitation status', r.exploitation_status],
    ['Evidence quality', r.evidence_quality],
    ['Confidence (computed from evidence)', `${r.confidence_label} (${Math.round(r.confidence * 100)}%)`],
    ['Recommended priority', r.priority],
  ];
  return (
    <Card className="p-4">
      <SectionTitle>Risk assessment</SectionTitle>
      <dl className="divide-y divide-line text-sm">
        {rows.map(([k, v]) => (<div key={k} className="flex items-start justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="wrap-anywhere text-right font-medium">{v}</dd></div>))}
      </dl>
      <div className="mt-3 space-y-3 text-sm">
        <p><span className="font-semibold">Priority basis: </span><span className="text-muted">{r.priority_basis}</span></p>
        <p><span className="font-semibold">Exploitation basis: </span><span className="wrap-anywhere text-muted">{r.exploitation_basis}</span></p>
        <p><span className="font-semibold">Potential business impact: </span><span className="text-muted">{r.business_impact}</span></p>
        <p><span className="font-semibold">Exposure considerations: </span><span className="text-muted">{r.exposure_considerations}</span></p>
        {r.affected_products.length > 0 && <p><span className="font-semibold">Affected products: </span><span className="wrap-anywhere text-muted">{r.affected_products.join('; ')}</span></p>}
      </div>
      <p className="mt-3 rounded-lg bg-bg2 p-3 text-xs text-muted">Reported severity and CVSS describe the vulnerability itself. Contextual risk to your organisation depends on whether the product is deployed and exposed.</p>
    </Card>
  );
}

const STATE_ICON = {
  queued: <CircleDashed className="h-4 w-4 text-muted" />,
  running: <Loader2 className="cs-spin h-4 w-4 text-accent" />,
  completed: <CheckCircle2 className="h-4 w-4 text-low" />,
  failed: <CircleX className="h-4 w-4 text-critical" />,
  cancelled: <CircleX className="h-4 w-4 text-muted" />,
};

export function SourceEvidenceList({ sources }: { sources: SourceEvidence[] }) {
  return (
    <div className="space-y-2.5">
      {sources.map((s) => (
        <Collapsible
          key={s.source_id}
          title={
            <div className="flex items-center gap-3">
              {STATE_ICON[s.state]}
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-semibold">{s.source_name}</p>
                <p className="text-xs capitalize text-muted">{s.state}{s.steps ? ` · ${s.steps} browser steps` : ''}{s.fields?.found === false ? ' · no record found' : ''}</p>
              </div>
            </div>
          }
        >
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted">Page researched: <SafeLink href={s.source_url} /></p>
            {s.error && <p className="wrap-anywhere rounded-lg border border-critical/40 bg-critical/10 p-3 text-xs">TinyFish error{s.error.code ? ` (${s.error.code})` : ''}: {s.error.message}{s.error.help_message ? ` - ${s.error.help_message}` : ''}</p>}
            {s.fields && (
              <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                {([
                  ['Identifier', s.fields.identifier], ['CVSS', s.fields.cvss_score ? `${s.fields.cvss_score}${s.fields.cvss_version ? ` (v${s.fields.cvss_version.replace(/^v/i, '')})` : ''}` : null], ['Severity', s.fields.severity],
                  ['Published', s.fields.published_date], ['Updated', s.fields.updated_date], ['Exploitation', s.fields.exploitation_status],
                  ['Affected products', s.fields.affected_products.join('; ') || null], ['Affected versions', s.fields.affected_versions],
                ] as [string, string | null][]).map(([k, v]) => (<div key={k}><dt className="text-muted">{k}</dt><dd className="wrap-anywhere">{v ?? <span className="text-muted">unavailable</span>}</dd></div>))}
              </dl>
            )}
            {s.fields && s.fields.evidence_quotes.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Supporting evidence (quoted from the page)</p>
                <ul className="space-y-1.5">{s.fields.evidence_quotes.map((q, i) => (<li key={i} className="wrap-anywhere flex gap-2 rounded-lg border-l-2 border-accent bg-bg2 px-3 py-2 text-xs"><Quote className="mt-0.5 h-3 w-3 shrink-0 text-accent" aria-hidden />{q}</li>))}</ul>
              </div>
            )}
            {s.fields && s.fields.reference_urls.length > 0 && (
              <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">References seen on page</p><ul className="space-y-1 text-xs">{s.fields.reference_urls.slice(0, 8).map((u) => <li key={u}><SafeLink href={u} /></li>)}</ul></div>
            )}
            <p className={cx('text-[11px] text-muted')}>TinyFish run: <span className="font-mono">{s.tinyfish_run_id ?? 'not started'}</span> · Retrieved {fmtDate(s.finished_at)}</p>
          </div>
        </Collapsible>
      ))}
    </div>
  );
}
