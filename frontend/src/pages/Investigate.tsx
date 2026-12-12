import { Bug, CheckCircle2, Crosshair, Globe, Info, Link2, Loader2, Radar, Target, Zap } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorBanner, Pill, cx } from '../components/ui';
import { api } from '../lib/api';
import { useInvestigations } from '../lib/hooks';
import type { InvestigationType } from '../lib/types';

const TYPES: { id: InvestigationType; label: string; icon: React.ElementType; label2: string; placeholder: string; valid: string; sources: string[]; example?: string }[] = [
  { id: 'cve', label: 'CVE Vulnerability', icon: Bug, label2: 'CVE ID', placeholder: 'CVE-2024-3400', valid: 'Valid CVE identifier', sources: ['NIST NVD', 'CISA KEV catalog', 'CVE.org record', 'Vendor advisory (discovered from references)'], example: 'CVE-2024-3400' },
  { id: 'domain', label: 'Domain / DNS', icon: Globe, label2: 'Domain', placeholder: 'suspicious-example.com', valid: 'Valid domain', sources: ['URLhaus', 'ThreatFox', 'urlscan.io'] },
  { id: 'url', label: 'Malicious URL', icon: Link2, label2: 'URL', placeholder: 'https://example.com/path', valid: 'Valid http(s) URL', sources: ['URLhaus (host lookup)', 'ThreatFox', 'urlscan.io'] },
  { id: 'emerging', label: 'Emerging Threat', icon: Radar, label2: 'Threat query', placeholder: 'Citrix NetScaler exploitation campaign', valid: 'Query accepted', sources: ['NVD keyword search', 'CISA advisories', 'CERT-In advisories'] },
  { id: 'custom', label: 'Custom Query', icon: Crosshair, label2: 'Threat query', placeholder: 'ransomware targeting VMware ESXi', valid: 'Query accepted', sources: ['NVD keyword search', 'CISA advisories', 'CERT-In advisories'] },
];

const CVE_RE = /^CVE-\d{4}-\d{4,7}$/i;
const DOMAIN_RE = /^(?=.{1,253}$)(?!-)([a-z0-9-]{1,63}(?<!-)\.)+[a-z]{2,63}$/i;

function validate(type: InvestigationType, v: string): string | null {
  const t = v.trim();
  if (!t) return 'Enter a target to investigate.';
  if (type === 'cve' && !CVE_RE.test(t)) return 'Enter a valid CVE identifier, e.g. CVE-2024-3400.';
  if (type === 'domain' && !DOMAIN_RE.test(t.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))) return 'Enter a valid domain, e.g. example.com.';
  if (type === 'url') {
    try {
      const u = new URL(t);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'Only http(s) URLs are supported.';
    } catch {
      return 'Enter a full URL including https://';
    }
  }
  if ((type === 'emerging' || type === 'custom') && t.length < 4) return 'Describe the threat in a few words.';
  return null;
}

function guessType(t: string): InvestigationType | null {
  if (CVE_RE.test(t)) return 'cve';
  if (/^https?:\/\//i.test(t)) return 'url';
  if (DOMAIN_RE.test(t)) return 'domain';
  return null;
}

export default function Investigate() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const qTarget = params.get('target') ?? '';
  const qType = params.get('type') as InvestigationType | null;
  const [type, setType] = useState<InvestigationType>(() => (qType && TYPES.some((t) => t.id === qType) ? qType : guessType(qTarget.trim()) ?? 'cve'));
  const [target, setTarget] = useState(qTarget);
  const [context, setContext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const recent = useInvestigations(0).data ?? [];
  const cur = TYPES.find((t) => t.id === type)!;
  const problem = validate(type, target);
  const fieldError = touched ? problem : null;
  const chips = [...new Set([...recent.filter((i) => i.investigation_type === type).map((i) => i.target), ...(cur.example ? [cur.example] : [])])].slice(0, 3);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return; // prevents duplicate submissions
    setTouched(true);
    if (problem) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.start(type, target.trim(), context.trim());
      nav(`/investigations/${r.investigation_id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-5xl space-y-4">
      <div className="overflow-hidden rounded-lg border border-line bg-card shadow-[0_0_40px_rgba(6,182,212,0.07)]">
        <div className="h-[3px] bg-gradient-to-r from-cyan via-accent to-blue" />
        <div className="space-y-7 p-5 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="flex items-center gap-3 font-display text-2xl font-bold tracking-tight sm:text-3xl"><Target className="h-7 w-7 shrink-0 text-accent" aria-hidden />Autonomous Threat Investigation</h2>
              <p className="mt-2 text-sm text-muted sm:text-base">TinyFish browser agents research real security sources; CyberSentinel correlates the evidence into a source-linked report.</p>
            </div>
            <Pill color="#4cd7f6" dot className="self-start">Live research</Pill>
          </div>

          <fieldset>
            <legend className="micro mb-3">1. Investigation type</legend>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
              {TYPES.map(({ id, label, icon: Icon }) => (
                <label key={id} className={cx('flex min-h-[72px] cursor-pointer flex-col justify-between gap-2 rounded-lg border p-3 text-sm font-medium transition', type === id ? 'border-accent bg-cyan/15 text-fg shadow-[0_0_0_1px_rgba(76,215,246,0.35)]' : 'border-line2 bg-bg2 text-muted hover:border-accent/40')}>
                  <input type="radio" name="type" value={id} checked={type === id} onChange={() => { setType(id); setTouched(false); setError(null); }} className="sr-only" />
                  <Icon className={cx('h-5 w-5', type === id ? 'text-accent' : 'text-muted')} aria-hidden />
                  <span className="leading-tight">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3"><label htmlFor="target" className="micro">2. {cur.label2}</label><span className="micro !text-dim">Input is validated before any research starts</span></div>
            <div className={cx('flex min-h-14 items-center gap-3 rounded-lg border bg-lowest px-4', fieldError ? 'border-critical' : 'border-line2 focus-within:border-accent')}>
              <input id="target" value={target} onChange={(e) => setTarget(e.target.value)} onBlur={() => setTouched(true)} placeholder={cur.placeholder} autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={500}
                aria-invalid={!!fieldError} aria-describedby={fieldError ? 'target-err' : undefined} className="min-w-0 flex-1 bg-transparent py-3 font-mono text-lg text-fg placeholder:text-dim focus:outline-none sm:text-xl" />
              {target.trim() && !problem && <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs font-medium text-accent sm:inline-flex"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden />{cur.valid}</span>}
            </div>
            {fieldError && <p id="target-err" className="mt-1.5 text-xs text-critical">{fieldError}</p>}
            {chips.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">{recent.some((i) => i.target === chips[0]) ? 'Recent:' : 'Example:'}</span>
                {chips.map((c) => <button key={c} type="button" onClick={() => { setTarget(c); setTouched(false); }} className="wrap-anywhere min-h-9 rounded-full border border-line2 bg-bg2 px-3 font-mono text-xs text-fg hover:border-accent/60">{c}</button>)}
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <label htmlFor="context" className="micro mb-3 block">3. Additional context <span className="normal-case !text-dim">(optional)</span></label>
              <textarea id="context" value={context} onChange={(e) => setContext(e.target.value)} rows={5} maxLength={1000} placeholder="e.g. We run the affected product on internet-facing gateways; focus on mitigation options." className="w-full rounded-lg border border-line2 bg-lowest px-4 py-3 text-base text-fg placeholder:text-dim focus:border-accent" />
            </div>
            <div className="lg:col-span-2">
              <p className="micro mb-3">Research sources for this type</p>
              <ul className="space-y-2 rounded-lg border border-line2 bg-bg2 p-4 text-sm">
                {cur.sources.map((s) => <li key={s} className="flex items-center gap-2.5"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{s}</li>)}
              </ul>
            </div>
          </div>

          {error && <ErrorBanner message={error} />}

          <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />Live research typically takes 2-5 minutes. Passive only: nothing is scanned or exploited.</p>
            <button type="submit" disabled={busy} className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-blue px-8 text-base font-semibold text-white shadow-[0_0_0_1px_rgba(37,99,235,0.5),0_6px_24px_rgba(37,99,235,0.35)] transition hover:bg-blue/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
              {busy ? <><Loader2 className="cs-spin h-5 w-5" aria-hidden /> Starting live research...</> : <><Zap className="h-5 w-5" aria-hidden /> Investigate Threat</>}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
