import { Bell, ChevronsLeft, ChevronsRight, ClipboardList, FileText, GitMerge, LayoutDashboard, Menu, PlusCircle, Radar, Rss, Search, Settings, ShieldCheck, Target, Workflow, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAsync, useEngine, useInvestigations } from '../lib/hooks';
import { Pill, cx } from './ui';

type NavItem = { to: string; label: string; icon: React.ElementType; end?: boolean };
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Command', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/investigate', label: 'New Investigation', icon: PlusCircle },
    { to: '/pipeline', label: 'Active Pipeline', icon: Workflow },
    { to: '/history', label: 'Investigations', icon: ClipboardList },
  ] },
  { title: 'Intelligence', items: [
    { to: '/correlation', label: 'Evidence Correlation', icon: GitMerge },
    { to: '/risk', label: 'Risk Assessment', icon: Target },
    { to: '/reports', label: 'Intelligence Reports', icon: FileText },
    { to: '/intelligence', label: 'Threat Intelligence', icon: Rss },
  ] },
  { title: 'System', items: [{ to: '/settings', label: 'Settings', icon: Settings }] },
];
const MOBILE_NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/investigate', label: 'Investigate', icon: Radar },
  { to: '/results', label: 'Results', icon: ClipboardList },
  { to: '/correlation', label: 'Correlate', icon: GitMerge },
  { to: '/reports', label: 'Reports', icon: FileText },
];
const ALL = GROUPS.flatMap((g) => g.items);

function titleFor(path: string): string {
  if (path.startsWith('/investigations/')) return path.endsWith('/correlation') ? 'Evidence Correlation' : path.endsWith('/risk') ? 'Risk Assessment' : 'Investigation';
  if (path.startsWith('/reports/')) return 'Intelligence Report';
  if (path === '/results') return 'Results';
  const hit = ALL.find((n) => (n.end ? path === n.to : path.startsWith(n.to)));
  return hit?.label ?? 'Overview';
}

function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-fg no-underline" aria-label="CyberSentinel AI home">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan/50 bg-cyan/10 text-accent"><ShieldCheck className="h-5 w-5" aria-hidden /></span>
      {!compact && <span className="font-display text-lg font-bold tracking-tight">CyberSentinel AI</span>}
    </Link>
  );
}

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto p-3" aria-label="Primary">
      {GROUPS.map((g) => (
        <div key={g.title}>
          {!collapsed && <p className="micro mb-1.5 px-3 !text-dim">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} title={label} onClick={onNavigate}
                  className={({ isActive }) => cx('flex min-h-11 items-center gap-3 rounded-md border-l-2 px-3 text-sm font-medium no-underline transition', collapsed && 'justify-center px-0', isActive ? 'border-accent bg-cyan/10 text-accent' : 'border-transparent text-muted hover:bg-card hover:text-fg')}>
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  {!collapsed && <span className="truncate">{label}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const loc = useLocation();
  const nav = useNavigate();
  const engine = useEngine();
  const stats = useAsync(() => api.stats(), [], () => 15000);
  const inv = useInvestigations(0);
  const title = titleFor(loc.pathname);

  useEffect(() => setDrawer(false), [loc.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return (inv.data ?? []).filter((i) => i.investigation_id.toLowerCase().includes(t) || i.target.toLowerCase().includes(t)).slice(0, 5);
  }, [q, inv.data]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const t = q.trim();
    if (!t) return;
    const exact = (inv.data ?? []).find((i) => i.investigation_id.toLowerCase() === t.toLowerCase() || i.target.toLowerCase() === t.toLowerCase());
    setFocus(false);
    setQ('');
    nav(exact ? `/investigations/${exact.investigation_id}` : `/investigate?target=${encodeURIComponent(t)}`);
  }

  const tf = engine.data?.tinyfish;
  const online = !!tf?.reachable;
  const statusColor = engine.loading && !engine.data ? '#94a3b8' : online ? '#4cd7f6' : '#f59e0b';
  const statusText = engine.loading && !engine.data ? 'Checking engine' : online ? 'Engine online' : 'Engine offline';
  const critical = stats.data?.critical ?? 0;

  const search = (
    <form onSubmit={submitSearch} className="relative" role="search">
      <div className="flex h-10 items-center gap-2 rounded-md border border-line2 bg-lowest px-3 focus-within:border-accent">
        <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
          placeholder="Search IOC, CVE or investigation ID" aria-label="Search investigations or start one" className="min-w-0 flex-1 bg-transparent font-mono text-xs text-fg placeholder:text-dim focus:outline-none" />
        <kbd className="hidden rounded border border-line2 px-1.5 font-mono text-[10px] text-muted xl:block">⌘K</kbd>
      </div>
      {focus && q.trim() && (
        <ul className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-md border border-line2 bg-card shadow-xl">
          {matches.map((i) => (
            <li key={i.investigation_id}><Link to={`/investigations/${i.investigation_id}`} className="block px-3 py-2 text-xs text-fg no-underline hover:bg-elevated"><span className="font-mono text-muted">{i.investigation_id}</span> <span className="wrap-anywhere">{i.target}</span></Link></li>
          ))}
          <li className="border-t border-line px-3 py-2 text-xs text-muted">Press Enter to investigate &ldquo;<span className="wrap-anywhere text-fg">{q.trim()}</span>&rdquo;</li>
        </ul>
      )}
    </form>
  );

  return (
    <div className="min-h-full bg-bg">
      {/* Desktop sidebar: 248px expanded / 64px collapsed */}
      <aside className={cx('no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-bg2 transition-[width] duration-200 lg:flex', collapsed ? 'w-16' : 'w-[248px]')}>
        <div className={cx('flex h-[60px] shrink-0 items-center justify-between border-b border-line px-4', collapsed && 'justify-center px-0')}>
          <Logo compact={collapsed} />
          {!collapsed && <button type="button" onClick={() => setCollapsed(true)} className="rounded p-1.5 text-muted hover:text-fg" aria-label="Collapse sidebar"><ChevronsLeft className="h-4 w-4" /></button>}
        </div>
        {collapsed && <button type="button" onClick={() => setCollapsed(false)} className="mx-auto mt-2 rounded p-2 text-muted hover:text-fg" aria-label="Expand sidebar"><ChevronsRight className="h-4 w-4" /></button>}
        <NavList collapsed={collapsed} />
        {!collapsed && (
          <div className="m-3 rounded-lg border border-line bg-lowest p-3">
            <p className="micro flex items-center gap-2" style={{ color: statusColor }}><span className="cs-pulse h-2 w-2 rounded-full" style={{ background: statusColor }} />{online ? 'TinyFish connected' : engine.loading && !engine.data ? 'Checking...' : 'TinyFish unreachable'}</p>
            <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-muted">
              {engine.data ? (engine.data.llm.configured ? `AI layer: ${engine.data.llm.provider}/${engine.data.llm.model}` : 'AI layer: not configured') : '...'}
            </p>
          </div>
        )}
      </aside>

      <div className={cx('transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-[248px]')}>
        {/* Desktop top bar (60px) */}
        <header className="no-print sticky top-0 z-20 hidden h-[60px] items-center gap-4 border-b border-line bg-bg2/95 px-6 backdrop-blur lg:flex">
          <div className="flex min-w-0 items-center gap-2 font-display text-[15px]"><span className="text-muted">SOC Command</span><span className="text-dim">/</span><span className="truncate font-semibold">{title}</span></div>
          <div className="ml-auto flex items-center gap-3">
            <div className="w-64 xl:w-80">{search}</div>
            <Pill color={statusColor} dot className="hidden xl:inline-flex">{statusText}</Pill>
            <Link to="/investigate" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-blue px-4 text-sm font-semibold text-white no-underline shadow-[0_0_0_1px_rgba(37,99,235,0.4)] hover:bg-blue/90"><PlusCircle className="h-4 w-4" aria-hidden /> New Investigation</Link>
            <Link to="/history" className="relative flex h-10 w-10 items-center justify-center rounded-md text-muted hover:text-fg" aria-label={`${critical} critical investigations`} title={`${critical} critical investigation${critical === 1 ? '' : 's'}`}>
              <Bell className="h-5 w-5" aria-hidden />
              {critical > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-bold text-white">{critical}</span>}
            </Link>
          </div>
        </header>

        {/* Mobile compact header (56px) */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-bg2/95 px-4 backdrop-blur lg:hidden">
          <Link to="/" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan/50 bg-cyan/10 text-accent" aria-label="CyberSentinel AI home"><ShieldCheck className="h-5 w-5" /></Link>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-base font-bold">{title}</p>
            <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">CyberSentinel AI</p>
          </div>
          <Link to="/investigate" className="flex h-10 w-10 items-center justify-center rounded-md text-muted" aria-label="Search or start an investigation"><Search className="h-5 w-5" /></Link>
          <Link to="/history" className="relative flex h-10 w-10 items-center justify-center rounded-md text-muted" aria-label={`${critical} critical investigations`}>
            <Bell className="h-5 w-5" />{critical > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-bold text-white">{critical}</span>}
          </Link>
          <button type="button" onClick={() => setDrawer(true)} className="flex h-10 w-10 items-center justify-center rounded-md text-muted" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-4 pb-28 pt-5 lg:px-6 lg:pb-12 lg:pt-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile slide-over drawer */}
      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-line bg-bg2">
            <div className="flex h-14 items-center justify-between border-b border-line px-4"><Logo /><button type="button" onClick={() => setDrawer(false)} className="flex h-10 w-10 items-center justify-center text-muted" aria-label="Close menu"><X className="h-5 w-5" /></button></div>
            <div className="p-3">{search}</div>
            <NavList onNavigate={() => setDrawer(false)} />
            <div className="m-3 rounded-lg border border-line bg-lowest p-3"><Pill color={statusColor} dot>{statusText}</Pill></div>
          </div>
        </div>
      )}

      {/* Mobile bottom navigation (64px, 5 tabs) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 gap-1 border-t border-line bg-bg2/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Primary mobile">
        {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('my-1.5 flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium no-underline', isActive ? 'bg-cyan text-bg' : 'text-muted')}>
            <Icon className="h-5 w-5" aria-hidden />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
