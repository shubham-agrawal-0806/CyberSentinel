import { ArrowLeft, Check, Copy, Download, FileJson, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Conflicts, FindingsList, Recommendations, RiskPanel, SourceComparison } from '../components/ResultSections';
import { Button, Card, ErrorBanner, SafeLink, SeverityBadge, Spinner, TYPE_LABEL, fmtDate } from '../components/ui';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';

const OUTLINE = ['Executive summary', 'Investigation target', 'Threat description', 'Key findings', 'Source comparison', 'Evidence and citations', 'Conflicting intelligence', 'Risk assessment', 'Exploitation status', 'Defensive recommendations', 'Limitations', 'Source references'];

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={`sec-${n}`} className="scroll-mt-24 space-y-3">
      <h3 className="flex items-center gap-3 font-display text-lg font-semibold"><span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md border border-cyan/40 bg-cyan/10 px-1 font-mono text-xs text-accent">{String(n).padStart(2, '0')}</span>{title}</h3>
      {children}
    </section>
  );
}

export default function ReportView() {
  const { id = '' } = useParams();
  const { data: inv, error, loading } = useAsync(() => api.get(id), [id]);
  const [copied, setCopied] = useState(false);
  const [copyErr, setCopyErr] = useState<string | null>(null);
  async function copyMd() {
    setCopyErr(null);
    try {
      const r = await fetch(`/api/investigations/${id}/report?format=md`);
      if (!r.ok) throw new Error(`Report request failed (${r.status})`);
      await navigator.clipboard.writeText(await r.text());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      setCopyErr(`Could not copy: ${(e as Error).message}`);
    }
  }
  if (loading && !inv) return <Spinner label="Loading report..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!inv) return null;
  const a = inv.analysis;
  if (!a) return <ErrorBanner message="This investigation has not produced a report yet." action={<Link to={`/investigations/${inv.investigation_id}`} className="text-sm">Open investigation</Link>} />;
  const evidence = inv.sources.filter((s) => s.state === 'completed' && s.fields);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1fr_240px]">
    <article className="min-w-0 space-y-8">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link to={`/investigations/${inv.investigation_id}`} className="mr-auto inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"><ArrowLeft className="h-3.5 w-3.5" /> Investigation</Link>
        <Button variant="ghost" onClick={copyMd}>{copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy Markdown'}</Button>
        <a href={`/api/investigations/${inv.investigation_id}/report?format=md`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line2 bg-bg2 px-4 text-sm text-fg no-underline hover:border-accent/50"><Download className="h-4 w-4" /> Markdown</a>
        <a href={`/api/investigations/${inv.investigation_id}/report`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line2 bg-bg2 px-4 text-sm text-fg no-underline hover:border-accent/50"><FileJson className="h-4 w-4" /> JSON</a>
        <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Export PDF</Button>
      </div>
      {copyErr && <ErrorBanner message={copyErr} />}

      <header className="space-y-2 border-b border-line pb-6">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.15em] text-accent">CyberSentinel AI // Threat intelligence report</p>
        <h2 className="wrap-anywhere font-display text-3xl font-bold tracking-tight">{inv.target}</h2>
        <p className="wrap-anywhere text-sm text-muted">{a.risk.threat_name}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted">
          <SeverityBadge severity={a.risk.reported_severity} size="lg" />
          <span className="font-mono">{inv.investigation_id}</span><span>{TYPE_LABEL[inv.investigation_type]}</span><span>Generated {fmtDate(inv.completed_at ?? inv.updated_at)}</span>
        </div>
      </header>

      <Section n={1} title="Executive summary"><Card className="p-4"><p className="wrap-anywhere text-sm leading-relaxed">{a.summary}</p></Card></Section>
      <Section n={2} title="Investigation target">
        <Card className="p-4 text-sm"><dl className="grid gap-2 sm:grid-cols-2">
          <div><dt className="text-xs text-muted">Target</dt><dd className="wrap-anywhere font-medium">{inv.target}</dd></div>
          <div><dt className="text-xs text-muted">Type</dt><dd>{TYPE_LABEL[inv.investigation_type]}</dd></div>
          {inv.context && <div className="sm:col-span-2"><dt className="text-xs text-muted">Analyst context</dt><dd className="wrap-anywhere">{inv.context}</dd></div>}
        </dl></Card>
      </Section>
      <Section n={3} title="Threat description"><Card className="p-4"><p className="wrap-anywhere text-sm leading-relaxed">{a.findings.find((f) => /description/i.test(f.title))?.description ?? a.findings[0]?.description ?? 'Unavailable'}</p></Card></Section>
      <Section n={4} title="Key findings"><FindingsList findings={a.findings} /></Section>
      <Section n={5} title="Source comparison"><SourceComparison rows={a.source_comparison} /></Section>
      <Section n={6} title="Evidence and citations">
        <div className="space-y-3">
          {evidence.map((s) => (
            <Card key={s.source_id} className="p-4 text-sm">
              <p className="font-semibold">{s.source_name}</p>
              <p className="mt-0.5 text-xs"><SafeLink href={s.source_url} /></p>
              {s.fields!.evidence_quotes.map((q, i) => <blockquote key={i} className="wrap-anywhere mt-2 border-l-2 border-accent pl-3 text-xs text-muted">{q}</blockquote>)}
              <p className="mt-2 text-[11px] text-muted">TinyFish run <span className="font-mono">{s.tinyfish_run_id}</span> · retrieved {fmtDate(s.finished_at)}</p>
            </Card>
          ))}
        </div>
      </Section>
      <Section n={7} title="Conflicting intelligence"><Conflicts conflicts={a.conflicts} /></Section>
      <Section n={8} title="Risk assessment"><RiskPanel inv={inv} /></Section>
      <Section n={9} title="Exploitation status"><Card className="p-4 text-sm"><p className="font-semibold">{a.risk.exploitation_status}</p><p className="wrap-anywhere mt-1 text-muted">{a.risk.exploitation_basis}</p></Card></Section>
      <Section n={10} title="Defensive recommendations"><Recommendations recs={a.recommendations} /></Section>
      <Section n={11} title="Investigation limitations"><Card className="p-4"><ul className="list-disc space-y-1.5 pl-4 text-sm text-muted">{a.limitations.map((l, i) => <li key={i} className="wrap-anywhere">{l}</li>)}</ul></Card></Section>
      <Section n={12} title="Source references">
        <Card className="p-4"><ul className="space-y-2 text-sm">{inv.sources.map((s) => <li key={s.source_id}><span className="font-medium">{s.source_name}</span> <span className="text-xs capitalize text-muted">({s.state})</span><br /><SafeLink href={s.source_url} className="text-xs" /></li>)}</ul></Card>
      </Section>
    </article>
    <aside className="no-print hidden lg:block">
      <nav aria-label="Report outline" className="sticky top-20 rounded-lg border border-line bg-card p-4">
        <p className="micro mb-3">Report outline</p>
        <ol className="space-y-0.5">{OUTLINE.map((t, i) => <li key={t}><a href={`#sec-${i + 1}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="flex min-h-9 items-center gap-2.5 rounded px-2 text-sm text-muted no-underline hover:bg-elevated hover:text-fg"><span className="font-mono text-[11px] text-dim">{String(i + 1).padStart(2, '0')}</span>{t}</a></li>)}</ol>
        <p className="mt-3 border-t border-line pt-3 font-mono text-[11px] text-dim">{inv.investigation_id}</p>
      </nav>
    </aside>
    </div>
  );
}
