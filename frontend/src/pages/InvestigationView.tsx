import { AlertTriangle, CheckCircle2, CircleDashed, FileText, Hourglass, Loader2, RefreshCw, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import InvHeader from '../components/InvHeader';
import { Conflicts, FindingsList, SourceEvidenceList } from '../components/ResultSections';
import { Button, Card, ErrorBanner, Pill, SafeLink, SeverityBadge, Spinner, cx, fmtDate } from '../components/ui';
import { api } from '../lib/api';
import { ago, fmtDuration, trunc } from '../lib/format';
import { isTerminal, useChecked, useInvestigation } from '../lib/hooks';
import type { Investigation, InvestigationStatus } from '../lib/types';

const STAGES: { key: InvestigationStatus; label: string; tag: string }[] = [
  { key: 'initializing', label: 'Target Normalization', tag: 'INIT' },
  { key: 'navigating_sources', label: 'Source Navigation', tag: 'NAV' },
  { key: 'extracting_intelligence', label: 'Evidence Extraction', tag: 'EXTR' },
  { key: 'processing_findings', label: 'Findings Processing', tag: 'PROC' },
  { key: 'correlating_evidence', label: 'Evidence Correlation', tag: 'CORR' },
  { key: 'generating_report', label: 'Report Synthesis', tag: 'RPT' },
];
const TAG_COLOR: Record<string, string> = { INIT: '#94a3b8', NAV: '#4cd7f6', EXTR: '#4cd7f6', PROC: '#4cd7f6', CORR: '#a78bfa', RPT: '#4cd7f6', DONE: '#10b981', FAIL: '#ef4444' };

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Live pipeline (Stitch screen 04). Everything shown here is real polled backend / TinyFish state. */
function Pipeline({ inv, onRetry, retrying }: { inv: Investigation; onRetry: () => void; retrying: boolean }) {
  const active = !isTerminal(inv);
  const now = useNow(active);
  const failed = inv.status === 'failed';
  const t0 = new Date(inv.created_at).getTime();
  const end = active ? now : new Date(inv.completed_at ?? inv.updated_at).getTime();
  const lastStage = [...inv.events].reverse().find((e) => e.status !== 'failed' && e.status !== 'completed')?.status ?? 'initializing';
  const curKey = failed ? lastStage : inv.status;
  const idx = Math.max(0, STAGES.findIndex((s) => s.key === curKey));
  const first: Partial<Record<InvestigationStatus, number>> = {};
  for (const e of inv.events) first[e.status] ??= new Date(e.ts).getTime();
  const total = inv.sources.length;
  const done = inv.sources.filter((s) => s.state === 'completed').length;
  const finished = inv.sources.filter((s) => s.state === 'completed' || s.state === 'failed' || s.state === 'cancelled').length;
  const pct = total ? Math.round((finished / total) * 100) : 0;
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [inv.events.length]);
  const partial = inv.sources.filter((s) => s.state === 'completed' && s.fields && s.fields.found !== false);

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display text-lg font-semibold sm:text-xl">{failed ? 'Investigation failed' : 'Autonomous investigation running'}</h3>
          {failed ? <Pill color="#ef4444">Failed</Pill> : <Pill color="#4cd7f6" dot>In progress · {finished}/{total || '?'} sources</Pill>}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted"><span>Elapsed: <span className="text-fg">{fmtDuration(end - t0)}</span></span><span>Target: <span className="wrap-anywhere text-fg">{inv.target}</span></span><span>{total} collectors dispatched</span></p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-lowest" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sources finished"><div className={cx('h-full rounded-full transition-all duration-500', failed ? 'bg-critical' : 'bg-cyan')} style={{ width: `${Math.max(pct, active ? 3 : 0)}%` }} /></div>
        <p className="mt-1.5 text-[11px] text-dim">Progress reflects sources actually finished ({finished} of {total}); it is not an estimate.</p>
      </Card>

      <Card className="p-3 sm:p-4">
        <ol className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
          {STAGES.map((s, i) => {
            const isDone = !failed && (i < idx || inv.status === 'completed');
            const isActive = !failed && i === idx && inv.status !== 'completed';
            const isFail = failed && i === idx;
            const st = first[s.key];
            const nextSt = STAGES.slice(i + 1).map((n) => first[n.key]).find((x) => x != null) ?? (inv.completed_at ? new Date(inv.completed_at).getTime() : end);
            const dur = st != null ? fmtDuration(Math.max(0, (isDone ? nextSt : end) - st)) : null;
            return (
              <li key={s.key} className={cx('rounded-lg border p-3', isFail ? 'border-critical/50 bg-critical/10' : isActive ? 'border-accent bg-cyan/10 shadow-[0_0_0_1px_rgba(76,215,246,0.25)]' : 'border-line2 bg-bg2')}>
                <div className="flex items-center justify-between font-mono text-[11px] text-muted"><span>{String(i + 1).padStart(2, '0')}</span>
                  {isDone ? <CheckCircle2 className="h-4 w-4 text-accent" /> : isActive ? <Loader2 className="cs-spin h-4 w-4 text-accent" /> : isFail ? <AlertTriangle className="h-4 w-4 text-critical" /> : <Hourglass className="h-4 w-4 text-dim" />}</div>
                <p className={cx('mt-1.5 text-sm font-semibold leading-tight', !isDone && !isActive && !isFail && 'text-muted')}>{s.label}</p>
                <p className={cx('mt-1 font-mono text-[11px]', isActive ? 'text-accent' : isFail ? 'text-critical' : 'text-dim')}>{isDone ? `Done${dur ? ` · ${dur}` : ''}` : isActive ? `Active${dur ? ` · ${dur}` : ''}` : isFail ? 'Failed here' : 'Queued'}</p>
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-start justify-between gap-3"><div><h3 className="font-display text-lg font-semibold">Source collector matrix</h3><p className="text-sm text-muted">TinyFish browser agents, one per source</p></div><span className="rounded border border-line2 bg-lowest px-2 py-1 font-mono text-xs text-muted">{done}/{total} complete</span></div>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {inv.sources.map((s) => {
              const run = s.state === 'running';
              const ok = s.state === 'completed';
              const bad = s.state === 'failed' || s.state === 'cancelled';
              return (
                <li key={s.source_id} className={cx('rounded-lg border p-3', run ? 'border-accent bg-cyan/10' : bad ? 'border-critical/40 bg-critical/5' : 'border-line2 bg-bg2')}>
                  <div className="flex items-start justify-between gap-2"><p className="wrap-anywhere text-sm font-semibold">{s.source_name}</p>
                    {ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" /> : run ? <Loader2 className="cs-spin h-4 w-4 shrink-0 text-accent" /> : bad ? <AlertTriangle className="h-4 w-4 shrink-0 text-critical" /> : <CircleDashed className="h-4 w-4 shrink-0 text-dim" />}</div>
                  <p className={cx('wrap-anywhere mt-1.5 font-mono text-xs', run ? 'text-accent' : bad ? 'text-critical' : ok && s.fields?.exploitation_status && /exploit/i.test(s.fields.exploitation_status) && !/no evidence|not/i.test(s.fields.exploitation_status) ? 'text-[#ffb4ab]' : 'text-muted')}>
                    {run ? s.last_action ?? 'Waiting for the browser agent to start...' : ok ? `${s.steps ?? '?'} steps · ${s.fields?.found === false ? 'no record at this source' : 'evidence extracted'}` : bad ? s.error?.message ?? s.state : 'Queued'}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-display text-lg font-semibold">Execution telemetry log</h3>{active && <span className="flex items-center gap-1.5 font-mono text-[11px] text-accent"><span className="cs-pulse h-1.5 w-1.5 rounded-full bg-accent" />LIVE · polling</span>}</div>
          <ol ref={logRef} className="max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-line bg-lowest p-3 font-mono text-xs" aria-live="polite">
            {inv.events.map((e, i) => {
              const tag = e.status === 'failed' ? 'FAIL' : e.status === 'completed' ? 'DONE' : e.source_id ? e.source_id.replace(/-\d+$/, '').toUpperCase().slice(0, 6) : STAGES.find((s) => s.key === e.status)?.tag ?? 'SYS';
              const c = TAG_COLOR[tag] ?? '#4cd7f6';
              const off = (new Date(e.ts).getTime() - t0) / 1000;
              return <li key={i} className="flex gap-2"><span className="shrink-0 text-dim">[{String(Math.floor(off / 60)).padStart(2, '0')}:{(off % 60).toFixed(1).padStart(4, '0')}]</span><span className="w-12 shrink-0 font-semibold" style={{ color: c }}>{tag}</span><span className="wrap-anywhere text-fg/90">{e.message}</span></li>;
            })}
          </ol>
          {partial.length > 0 && (
            <div className="mt-3 rounded-lg border border-line2 bg-bg2 p-3">
              <p className="micro mb-2">Evidence collected so far</p>
              <ul className="space-y-1 text-xs">
                {partial.map((s) => (
                  <li key={s.source_id} className="wrap-anywhere"><span className="font-semibold">{s.source_name}:</span> <span className="text-muted">{[s.fields!.cvss_score ? `CVSS ${s.fields!.cvss_score}` : null, s.fields!.severity, s.fields!.exploitation_status && s.fields!.exploitation_status.length < 90 ? s.fields!.exploitation_status : null].filter(Boolean).join(' · ') || 'page read, no scoring published'}</span></li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-dim">Raw per-source values. Final severity is only decided after correlation.</p>
            </div>
          )}
        </Card>
      </div>
      {failed && (
        <ErrorBanner message={inv.error ?? 'The investigation failed.'} action={<Button onClick={onRetry} disabled={retrying}>{retrying ? <Loader2 className="cs-spin h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} Retry</Button>} />
      )}
    </div>
  );
}

const PRIO = { Critical: 'P0', High: 'P1', Medium: 'P2', Low: 'P3' } as const;
const PRIO_C = { Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#10b981' } as const;

function Results({ inv, nonce, bump }: { inv: Investigation; nonce: number; bump: () => void }) {
  const a = inv.analysis!;
  const { done, toggle } = useChecked(inv.investigation_id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  void nonce;
  const exploited = a.risk.exploitation_status === 'Confirmed exploited';
  const vector = inv.sources.find((s) => s.fields?.cvss_vector)?.fields?.cvss_vector ?? null;
  const conf = Math.round(a.risk.confidence * 100);
  const okSources = inv.sources.filter((s) => s.state === 'completed');
  const counts = { verified: a.findings.filter((f) => f.verification === 'VERIFIED' || f.verification === 'CORROBORATED').length, hyp: a.findings.filter((f) => f.verification === 'HYPOTHESIS').length };

  async function rerun() {
    if (busy) return;
    setBusy(true); setErr(null); setAiNote(null);
    try {
      const r = await api.reanalyze(inv.investigation_id);
      setAiNote(r.generated_by.llm ? `AI correlation applied (${r.generated_by.llm.provider}/${r.generated_by.llm.model}).` : `AI layer was not applied${r.generated_by.llm_error ? `: ${r.generated_by.llm_error}` : '.'}`);
      bump();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {/* Hero */}
      <div className="overflow-hidden rounded-lg border border-line bg-card">
        <div className="h-[3px] bg-gradient-to-r from-critical via-high to-cyan" />
        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><SeverityBadge severity={a.risk.reported_severity} />{exploited && <Pill color="#ef4444"><Zap className="h-3 w-3" />Exploited · per source</Pill>}<span className="rounded border border-line2 bg-lowest px-2 py-0.5 font-mono text-[11px] text-muted">{inv.investigation_id}</span></div>
            <h3 className="wrap-anywhere mt-3 font-display text-xl font-bold leading-snug sm:text-2xl">{a.risk.threat_name}</h3>
            {vector && <p className="wrap-anywhere mt-3 inline-block rounded border border-line2 bg-lowest px-3 py-1.5 font-mono text-xs">{vector}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">Completed {ago(inv.completed_at)} · {fmtDate(inv.completed_at)}{a.generated_by.llm ? <Pill color="#a78bfa" className="!text-[10px]"><Sparkles className="h-3 w-3" />AI: {a.generated_by.llm.model}</Pill> : <Pill color="#94a3b8" className="!text-[10px]">Evidence-only</Pill>}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-[420px]">
            <div className="rounded-lg border border-line2 bg-lowest p-4"><p className="micro">CVSS score</p><p className="mt-2 font-display text-4xl font-bold tnum" style={{ color: '#ffb4ab' }}>{a.risk.cvss_score ? a.risk.cvss_score.toFixed(1) : '-'}<span className="ml-1 font-mono text-sm font-normal text-muted">/ 10.0</span></p></div>
            <div className="rounded-lg border border-cyan/40 bg-cyan/5 p-4"><p className="micro">Confidence</p><p className="mt-2 font-display text-2xl font-bold text-accent tnum">{conf}% <span className="font-label text-xs font-semibold uppercase">{a.risk.confidence_label}</span></p><div className="mt-2 h-1.5 rounded-full bg-lowest"><div className="h-full rounded-full bg-cyan" style={{ width: `${conf}%` }} /></div></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-bg2 px-4 py-3 sm:px-6">
          <Link to={`/reports/${inv.investigation_id}`} className="no-print inline-flex min-h-11 items-center gap-2 rounded-md bg-blue px-4 text-sm font-semibold text-white no-underline"><FileText className="h-4 w-4" />Export report</Link>
          <Button variant="ghost" onClick={rerun} disabled={busy} title="Re-run correlation and the AI layer on the evidence already collected (no new TinyFish run)">{busy ? <Loader2 className="cs-spin h-4 w-4" /> : <Sparkles className="h-4 w-4" />} Re-run AI correlation</Button>
          {aiNote && <span className="text-xs text-accent" role="status">{aiNote}</span>}
        </div>
      </div>
      {err && <ErrorBanner message={err} />}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-4 sm:p-5 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold">Executive summary</h3><Pill color="#4cd7f6">{a.generated_by.llm ? 'AI narrative + evidence' : 'Evidence-only'}</Pill></div>
          <p className="wrap-anywhere leading-relaxed">{a.summary}</p>
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
            {[['Sources', `${okSources.length}/${inv.sources.length}`], ['Corroborated facts', String(counts.verified)], ['Conflicts', String(a.conflicts.length)]].map(([k, v]) => <div key={k} className="rounded-lg border border-line2 bg-lowest p-3"><dt className="micro !text-[10px]">{k}</dt><dd className="mt-1 font-display text-xl font-bold tnum sm:text-2xl">{v}</dd></div>)}
          </dl>
          <p className="mt-3 text-xs text-dim">Exploitation: <span className={exploited ? 'font-semibold text-[#ffb4ab]' : ''}>{a.risk.exploitation_status}</span> · Priority {a.risk.priority}. {counts.hyp > 0 && <>{counts.hyp} AI hypothesis item{counts.hyp === 1 ? '' : 's'} flagged below.</>}</p>
        </Card>
        <Card className="p-4 sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Affected products</h3><span className="font-mono text-xs text-muted">{a.risk.affected_products.length} listed</span></div>
          {a.risk.affected_products.length === 0 ? <p className="text-sm text-muted">No affected products were published by the sources researched.</p> : (
            <><ul className="space-y-2">{[...new Set(a.risk.affected_products)].slice(0, 5).map((p) => <li key={p} title={p} className="flex items-center justify-between gap-3 rounded-lg border border-line2 bg-lowest px-3 py-2.5"><span className="wrap-anywhere font-mono text-[12px] leading-snug">{trunc(p, 110)}</span><Pill color="#ef4444" className="!text-[10px]">Affected</Pill></li>)}</ul>{new Set(a.risk.affected_products).size > 5 && <p className="mt-2 text-xs text-muted">+{new Set(a.risk.affected_products).size - 5} more in the full report.</p>}</>
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Evidence sources</h3><span className="text-xs text-muted">{okSources.length} of {inv.sources.length} returned evidence</span></div>
        <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {inv.sources.map((s) => (
            <li key={s.source_id} className={cx('rounded-lg border p-3', s.state === 'completed' ? 'border-line2 bg-lowest' : 'border-critical/40 bg-critical/5')}>
              <div className="flex items-start justify-between gap-2"><p className="wrap-anywhere text-sm font-semibold">{s.source_name}</p>{s.state === 'completed' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" /> : <AlertTriangle className="h-4 w-4 shrink-0 text-critical" />}</div>
              <p className="mt-1 font-mono text-[11px] text-muted">{s.source_kind.replace(/-/g, ' ')} · {s.finished_at ? new Date(s.finished_at).toLocaleTimeString() : s.state}</p>
              <p className="mt-1 text-xs"><SafeLink href={s.source_url}>open source</SafeLink></p>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className={cx('p-4 sm:p-5', a.conflicts.length ? 'border-l-4 border-l-high' : '')}>
          <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 font-display text-lg font-semibold"><AlertTriangle className="h-5 w-5 text-medium" aria-hidden />Conflicting findings</h3><Pill color={a.conflicts.length ? '#f97316' : '#10b981'}>{a.conflicts.length ? `${a.conflicts.length} open` : 'None'}</Pill></div>
          <Conflicts conflicts={a.conflicts} />
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold">Defensive recommendations</h3><span className="font-mono text-xs text-muted">{a.recommendations.filter((r) => done.has(r.id)).length}/{a.recommendations.length} done</span></div>
          {a.recommendations.length === 0 ? <p className="text-sm text-muted">No recommendations could be derived from the evidence.</p> : (
            <ul className="space-y-2">
              {a.recommendations.map((r) => (
                <li key={r.id} className="rounded-lg border border-line2 bg-lowest">
                  <label className="flex min-h-12 cursor-pointer items-start gap-3 p-3">
                    <input type="checkbox" checked={done.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 h-4 w-4 shrink-0 accent-cyan" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2"><span className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold" style={{ color: PRIO_C[r.priority], borderColor: PRIO_C[r.priority] + '66', background: PRIO_C[r.priority] + '1f' }}>{PRIO[r.priority]}</span><span className="font-label text-[10px] font-semibold uppercase tracking-wide text-muted">{r.origin === 'ai' ? 'AI suggested' : r.origin === 'source' ? 'From source' : 'Rule-based'}</span><span className="ml-auto text-xs text-muted">{r.team}</span></span>
                      <span className={cx('wrap-anywhere mt-1.5 block text-sm font-semibold', done.has(r.id) && 'text-muted line-through')} title={r.action}>{trunc(r.action, 200)}</span>
                      <span className="wrap-anywhere mt-1 block text-xs text-muted">{r.reason}</span>
                      {r.supporting_source && <span className="mt-1 block text-xs"><SafeLink href={r.supporting_source.url}>{r.supporting_source.name}</SafeLink></span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-dim">Checklist progress is stored in this browser only.</p>
        </Card>
      </div>

      <section><h3 className="micro mb-3">Key findings · verification labels</h3><FindingsList findings={a.findings} /></section>
      <section><h3 className="micro mb-3">Source evidence (extracted, with quotes)</h3><SourceEvidenceList sources={inv.sources} /></section>
      {a.limitations.length > 0 && (
        <Card className="p-4"><h3 className="micro mb-2">Investigation limitations</h3><ul className="list-disc space-y-1.5 pl-4 text-xs text-muted">{a.limitations.map((l, i) => <li key={i} className="wrap-anywhere">{l}</li>)}</ul></Card>
      )}
    </div>
  );
}

export default function InvestigationView() {
  const { id = '' } = useParams();
  const [nonce, setNonce] = useState(0);
  const { data: inv, error, loading } = useInvestigation(id, nonce);
  const [retrying, setRetrying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function retry() {
    if (retrying) return;
    setRetrying(true); setActionError(null);
    try { await api.retry(id); setNonce((n) => n + 1); } catch (e) { setActionError((e as Error).message); }
    setRetrying(false);
  }

  if (loading && !inv) return <Spinner label="Loading investigation..." />;
  if (error && !inv) return <ErrorBanner message={error} action={<Link to="/history" className="text-sm">Back to investigations</Link>} />;
  if (!inv) return null;

  const active = !isTerminal(inv);
  const failedSources = inv.sources.filter((s) => s.state === 'failed' || s.state === 'cancelled').length;
  const showPipeline = active || inv.status === 'failed';

  return (
    <div className="space-y-4">
      <InvHeader inv={inv} title={undefined} actions={!active && failedSources > 0 && inv.status === 'completed' ? <Button variant="ghost" onClick={retry} disabled={retrying}>{retrying ? <Loader2 className="cs-spin h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} Retry {failedSources} failed source{failedSources === 1 ? '' : 's'}</Button> : undefined} />
      {actionError && <ErrorBanner message={actionError} />}
      {showPipeline && <Pipeline inv={inv} onRetry={retry} retrying={retrying} />}
      {inv.status === 'failed' && inv.sources.some((s) => s.fields) && (
        <section><h3 className="micro mb-3">Evidence preserved from partial research</h3><SourceEvidenceList sources={inv.sources} /></section>
      )}
      {inv.analysis && inv.status === 'completed' && <Results inv={inv} nonce={nonce} bump={() => setNonce((n) => n + 1)} />}
      {!inv.analysis && inv.status === 'completed' && <Card className="flex items-center gap-3 p-4 text-sm"><ShieldAlert className="h-5 w-5 text-medium" /> This investigation completed without an analysis.</Card>}
    </div>
  );
}
