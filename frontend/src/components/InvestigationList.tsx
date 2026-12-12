import { Link } from 'react-router-dom';
import type { Investigation } from '../lib/types';
import { Card, SeverityBadge, StatusPill, TYPE_LABEL, fmtDate } from './ui';

/** Desktop: table. Mobile: stacked cards (data tables become information cards). */
export default function InvestigationList({ items, linkBase = '/investigations' }: { items: Investigation[]; linkBase?: string }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-line bg-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-bg2 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">ID</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">Severity</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((i) => (
              <tr key={i.investigation_id} className="hover:bg-bg2/60">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs"><Link className="hover:underline" to={`${linkBase}/${i.investigation_id}`}>{i.investigation_id}</Link></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{TYPE_LABEL[i.investigation_type]}</td>
                <td className="wrap-anywhere max-w-[320px] px-4 py-3 font-medium">{i.target}</td>
                <td className="px-4 py-3">{i.status === 'completed' ? <SeverityBadge severity={i.severity} /> : <span className="text-muted">-</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(i.created_at)}</td>
                <td className="px-4 py-3"><StatusPill status={i.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {items.map((i) => (
          <li key={i.investigation_id}>
            <Link to={`${linkBase}/${i.investigation_id}`}>
              <Card className="space-y-2 p-4 active:border-accent/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted">{i.investigation_id}</span>
                  <StatusPill status={i.status} />
                </div>
                <p className="wrap-anywhere text-base font-semibold">{i.target}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{TYPE_LABEL[i.investigation_type]}</span>
                  <span aria-hidden>·</span>
                  <span>{fmtDate(i.created_at)}</span>
                  {i.status === 'completed' && <span className="ml-auto"><SeverityBadge severity={i.severity} /></span>}
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
