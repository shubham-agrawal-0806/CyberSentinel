import { CheckCircle2, CircleAlert, CircleX } from 'lucide-react';
import { Card, ErrorBanner, SectionTitle, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex items-start justify-between gap-4 py-2 text-sm"><dt className="text-muted">{k}</dt><dd className="wrap-anywhere text-right font-medium">{v}</dd></div>;
}

export default function SettingsPage() {
  const { data, error, loading } = useAsync(() => api.settings(), []);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;
  const tf = data.tinyfish;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><h2 className="text-2xl font-bold">Settings</h2><p className="mt-1 text-sm text-muted">Integration status. Secrets are configured server-side in <code className="font-mono text-xs">.env</code> and are never sent to the browser.</p></div>
      <Card className="p-4 sm:p-5">
        <SectionTitle right={tf.reachable ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-low"><CheckCircle2 className="h-4 w-4" /> Connected</span> : <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-critical"><CircleX className="h-4 w-4" /> {tf.configured ? 'Unreachable' : 'Not configured'}</span>}>TinyFish web research</SectionTitle>
        <dl className="divide-y divide-line">
          <Row k="API key" v={tf.configured ? 'Configured (hidden)' : 'Missing - set TINYFISH_API_KEY'} />
          <Row k="Authenticated check" v={tf.detail} />
          <Row k="Endpoint" v={tf.base_url} />
          <Row k="Concurrent source runs" v={tf.max_concurrency} />
          <Row k="Per-source deadline" v={`${tf.run_deadline_seconds}s`} />
        </dl>
      </Card>
      <Card className="p-4 sm:p-5">
        <SectionTitle right={data.llm.configured ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-low"><CheckCircle2 className="h-4 w-4" /> Enabled</span> : <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-medium"><CircleAlert className="h-4 w-4" /> Not configured</span>}>AI correlation layer</SectionTitle>
        {data.llm.configured ? (
          <dl className="divide-y divide-line"><Row k="Provider" v={data.llm.provider} /><Row k="Model" v={data.llm.model} /></dl>
        ) : (
          <p className="text-sm text-muted">{data.llm.note}</p>
        )}
      </Card>
      <Card className="p-4 sm:p-5">
        <SectionTitle>Storage</SectionTitle>
        <dl className="divide-y divide-line"><Row k="Engine" v={data.storage.engine} /><Row k="Location" v={data.storage.path} /></dl>
      </Card>
    </div>
  );
}
