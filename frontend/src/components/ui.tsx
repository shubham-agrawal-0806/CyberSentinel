import { AlertTriangle, ChevronDown, ExternalLink as ExtIcon, Loader2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { InvestigationStatus, InvestigationType, Severity, Verification } from '../lib/types';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export const SEV_COLOR: Record<Severity, string> = {
  Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#10b981', Unknown: '#94a3b8',
};

export const TYPE_LABEL: Record<InvestigationType, string> = {
  cve: 'CVE Vulnerability', domain: 'Suspicious Domain', url: 'Malicious URL', emerging: 'Emerging Threat', custom: 'Custom Query',
};

export const STATUS_LABEL: Record<InvestigationStatus, string> = {
  initializing: 'Initializing', navigating_sources: 'Navigating sources', extracting_intelligence: 'Extracting intelligence',
  processing_findings: 'Processing findings', correlating_evidence: 'Correlating evidence', generating_report: 'Generating report',
  completed: 'Completed', failed: 'Failed',
};

export function fmtDate(iso: string | null | undefined, withTime = true): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
}

export function Card({ children, className, ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('print-card min-w-0 rounded-lg border border-line bg-card', className)} {...p}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="micro">{children}</h2>
      {right}
    </div>
  );
}

export function SeverityBadge({ severity, size = 'sm' }: { severity: Severity; size?: 'sm' | 'lg' }) {
  const c = SEV_COLOR[severity];
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border font-semibold', size === 'lg' ? 'px-3 py-1.5 text-base' : 'px-2 py-0.5 text-xs')}
      style={{ color: c, borderColor: c + '55', background: c + '1a' }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {severity}
    </span>
  );
}

const VER_STYLE: Record<Verification, { c: string; label: string; hint: string }> = {
  VERIFIED: { c: '#4cd7f6', label: 'VERIFIED', hint: 'Supported by the cited source' },
  CORROBORATED: { c: '#10b981', label: 'CORROBORATED', hint: 'Supported by multiple independent sources' },
  CONFLICTING: { c: '#f97316', label: 'CONFLICTING', hint: 'Sources disagree' },
  HYPOTHESIS: { c: '#a78bfa', label: 'HYPOTHESIS', hint: 'AI interpretation requiring verification' },
  UNKNOWN: { c: '#94a3b8', label: 'UNKNOWN', hint: 'Evidence unavailable' },
};
export function VerificationBadge({ v }: { v: Verification }) {
  const s = VER_STYLE[v];
  return (
    <span title={s.hint} className="inline-flex whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide" style={{ color: s.c, borderColor: s.c + '66', background: s.c + '14' }}>
      {s.label}
    </span>
  );
}

export function StatusPill({ status }: { status: InvestigationStatus }) {
  const done = status === 'completed';
  const failed = status === 'failed';
  const c = done ? '#10b981' : failed ? '#ef4444' : '#4cd7f6';
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium" style={{ color: c, borderColor: c + '55', background: c + '14' }}>
      {!done && !failed && <Loader2 className="cs-spin h-3 w-3" aria-hidden />}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const c = pct >= 70 ? '#22c55e' : pct >= 45 ? '#f59e0b' : '#f97316';
  return (
    <div className="flex items-center gap-2" title={`Confidence ${pct}%`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Confidence">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c }} />
      </div>
      <span className="text-xs tabular-nums text-muted">{pct}%</span>
    </div>
  );
}

export function SafeLink({ href, children, className }: { href: string; children?: ReactNode; className?: string }) {
  let ok = false;
  try {
    const u = new URL(href);
    ok = u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    ok = false;
  }
  if (!ok) return <span className={cx('wrap-anywhere text-muted', className)}>{children ?? href}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={cx('wrap-anywhere inline-flex items-start gap-1 hover:underline', className)}>
      <span className="wrap-anywhere">{children ?? href}</span>
      <ExtIcon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
    </a>
  );
}

export function Collapsible({ title, right, defaultOpen = false, children, className }: { title: ReactNode; right?: ReactNode; defaultOpen?: boolean; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cx('print-card rounded-lg border border-line bg-card', className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">{title}</div>
        {right}
        <ChevronDown className={cx('h-4 w-4 shrink-0 text-muted transition-transform no-print', open && 'rotate-180')} aria-hidden />
      </button>
      <div className={cx('border-t border-line px-4 py-3', open ? 'block' : 'hidden print:block')}>{children}</div>
    </div>
  );
}

export function ErrorBanner({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-critical/40 bg-critical/10 p-4 sm:flex-row sm:items-center">
      <AlertTriangle className="h-5 w-5 shrink-0 text-critical" aria-hidden />
      <p className="wrap-anywhere flex-1 text-sm text-fg">{message}</p>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="text-muted">{icon}</div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {action}
    </Card>
  );
}

export function Button({ children, variant = 'primary', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const v = {
    primary: 'bg-blue text-white hover:bg-blue/90 font-semibold shadow-[0_0_0_1px_rgba(37,99,235,0.4),0_4px_16px_rgba(37,99,235,0.25)]',
    ghost: 'border border-line2 bg-bg2 text-fg hover:border-accent/50',
    danger: 'border border-critical/50 bg-critical/10 text-critical hover:bg-critical/20',
  }[variant];
  return (
    <button {...p} className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm transition disabled:cursor-not-allowed disabled:opacity-50', v, className)}>
      {children}
    </button>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
      <Loader2 className="cs-spin h-4 w-4" aria-hidden /> {label ?? 'Loading...'}
    </div>
  );
}

/** KPI metric card (Stitch): micro-label + icon, large display value, optional delta pill. */
export function Kpi({ label, value, icon, tone = '#4cd7f6', note, to }: { label: string; value: ReactNode; icon?: ReactNode; tone?: string; note?: ReactNode; to?: string }) {
  const body = (
    <Card className="h-full p-4 transition hover:border-line2">
      <div className="flex items-start justify-between gap-2">
        <span className="micro">{label}</span>
        {icon && <span style={{ color: tone }} aria-hidden>{icon}</span>}
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
        <span className="font-display text-3xl font-bold leading-none tnum sm:text-4xl" style={{ color: tone }}>{value}</span>
        {note && <span className="font-mono text-[11px] text-muted">{note}</span>}
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block text-inherit no-underline">{body}</Link> : body;
}

/** Small tinted pill, used for status chips and tags. */
export function Pill({ children, color = '#4cd7f6', dot, className }: { children: ReactNode; color?: string; dot?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide', className)} style={{ color, borderColor: color + '59', background: color + '24' }}>
      {dot && <span className="cs-pulse h-1.5 w-1.5 rounded-full" style={{ background: color }} />}
      {children}
    </span>
  );
}

export function PageHeader({ title, sub, right, crumbs }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; crumbs?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs && <div className="mb-1 flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted">{crumbs}</div>}
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
        {sub && <p className="mt-1 max-w-3xl text-sm text-muted">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
