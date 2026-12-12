// Website-unavailable + empty-extraction + partial-extraction, via the real research engine and real TinyFish.
import { createInvestigation, launch } from '../src/research.js';
import { blankEvidence } from '../src/sources.js';
import { loadInvestigation } from '../src/store.js';
const inv = createInvestigation({ type: 'cve', target: 'CVE-2024-99999', context: null });
inv.sources = [
  { source_id: 'nvd', source_name: 'NIST NVD (nonexistent CVE)', source_kind: 'official-database', source_url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-99999',
    goal: 'This is the NVD detail page for CVE-2024-99999. Extract identifier, description, cvss_score, severity. If the page shows no record, set found=false. Only report visible info.' },
  { source_id: 'dead', source_name: 'Unreachable site', source_kind: 'research', source_url: 'https://cybersentinel-dead-host-404.invalid/advisory',
    goal: 'Extract the advisory title and description from this page.' },
].map(blankEvidence);
launch(inv);
for (;;) {
  await new Promise((r) => setTimeout(r, 4000));
  const c = loadInvestigation(inv.investigation_id)!;
  console.log(c.status, c.sources.map((s) => `${s.source_id}:${s.state}`).join(' '));
  if (c.status === 'completed' || c.status === 'failed') {
    console.log('ERROR:', c.error);
    for (const s of c.sources) console.log(s.source_id, s.state, 'found=', s.fields?.found, 'err=', JSON.stringify(s.error));
    console.log('SEVERITY:', c.severity, 'EXPLOIT:', c.exploitation_status, 'CONF:', c.confidence);
    console.log('SUMMARY:', c.analysis?.summary);
    console.log('LIMITATIONS:', JSON.stringify(c.analysis?.limitations.slice(0, 2)));
    console.log('FINDINGS:', JSON.stringify(c.analysis?.findings.map((f) => [f.verification, f.title])));
    process.exit(0);
  }
}
