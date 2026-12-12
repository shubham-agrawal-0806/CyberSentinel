import type { Investigation } from './types.js';

/** Structured, source-linked report (the 12 required sections) derived from stored investigation data. */
export function buildReport(inv: Investigation) {
  const a = inv.analysis;
  return {
    investigation_id: inv.investigation_id,
    generated_at: inv.completed_at ?? inv.updated_at,
    status: inv.status,
    attempt: inv.attempt,
    executive_summary: a?.summary ?? null,
    investigation_target: { target: inv.target, type: inv.investigation_type, context: inv.context, created_at: inv.created_at },
    threat_description: a?.findings.find((f) => f.title.toLowerCase().includes('description'))?.description ?? a?.findings[0]?.description ?? null,
    key_findings: a?.findings ?? [],
    source_comparison: a?.source_comparison ?? [],
    evidence_and_citations: inv.sources
      .filter((s) => s.state === 'completed' && s.fields)
      .map((s) => ({
        source_name: s.source_name,
        source_url: s.source_url,
        retrieved_at: s.finished_at,
        tinyfish_run_id: s.tinyfish_run_id,
        found: s.fields!.found,
        quotes: s.fields!.evidence_quotes,
        references: s.fields!.reference_urls,
      })),
    conflicting_intelligence: a?.conflicts ?? [],
    risk_assessment: a?.risk ?? null,
    exploitation_status: a ? { status: a.risk.exploitation_status, basis: a.risk.exploitation_basis } : null,
    defensive_recommendations: a?.recommendations ?? [],
    investigation_limitations: a?.limitations ?? [],
    source_references: inv.sources.map((s) => ({ name: s.source_name, url: s.source_url, state: s.state, error: s.error?.message ?? null })),
    generated_by: a?.generated_by ?? null,
  };
}

export function reportMarkdown(inv: Investigation): string {
  const r = buildReport(inv);
  const L: string[] = [];
  L.push(`# CyberSentinel AI - Threat Intelligence Report`, ``, `**Investigation:** ${r.investigation_id}  `, `**Target:** ${inv.target} (${inv.investigation_type})  `, `**Generated:** ${r.generated_at}`, ``);
  L.push(`## 1. Executive Summary`, r.executive_summary ?? '_Not available_', ``);
  L.push(`## 2. Investigation Target`, `- Target: ${inv.target}`, `- Type: ${inv.investigation_type}`, ...(inv.context ? [`- Analyst context: ${inv.context}`] : []), ``);
  L.push(`## 3. Threat Description`, r.threat_description ?? '_Not available_', ``);
  L.push(`## 4. Key Findings`);
  for (const f of r.key_findings) L.push(`- **[${f.verification}] ${f.title}** - ${f.description} (confidence ${(f.confidence * 100).toFixed(0)}%; sources: ${f.source_urls.join(', ') || 'n/a'})`);
  L.push(``, `## 5. Source Comparison`);
  for (const c of r.source_comparison) L.push(`- ${c.field} [${c.agreement}]: ${c.values.map((v) => `${v.source_name}: ${v.value ?? 'unavailable'}`).join(' | ')}`);
  L.push(``, `## 6. Evidence and Citations`);
  for (const e of r.evidence_and_citations) L.push(`- ${e.source_name} <${e.source_url}> (run ${e.tinyfish_run_id})${e.quotes.length ? `\n  - "${e.quotes.join('" / "')}"` : ''}`);
  L.push(``, `## 7. Conflicting Intelligence`);
  if (r.conflicting_intelligence.length === 0) L.push('No conflicts detected between the sources that were researched.');
  for (const c of r.conflicting_intelligence) L.push(`- **${c.field}:** ${c.summary} ${c.values.map((v) => `${v.source_name}=${v.value}`).join('; ')}. ${c.possible_explanation}`);
  L.push(``, `## 8. Risk Assessment`);
  if (r.risk_assessment) {
    const k = r.risk_assessment;
    L.push(`- Threat: ${k.threat_name} (${k.threat_category})`, `- Reported severity: ${k.reported_severity}${k.cvss_score ? ` (CVSS ${k.cvss_score})` : ''}`, `- Exploitation: ${k.exploitation_status}`, `- Evidence quality: ${k.evidence_quality}; confidence ${k.confidence_label} (${(k.confidence * 100).toFixed(0)}%)`, `- Priority: ${k.priority} - ${k.priority_basis}`, `- Business impact: ${k.business_impact}`, `- Exposure: ${k.exposure_considerations}`);
  }
  L.push(``, `## 9. Exploitation Status`, r.exploitation_status ? `${r.exploitation_status.status}. ${r.exploitation_status.basis}` : '_Unknown_', ``);
  L.push(`## 10. Defensive Recommendations`);
  for (const d of r.defensive_recommendations) L.push(`- **[${d.priority}] ${d.action}** - ${d.reason} (Team: ${d.team}${d.supporting_source ? `; source: ${d.supporting_source.url}` : ''})`);
  L.push(``, `## 11. Investigation Limitations`);
  for (const l of r.investigation_limitations) L.push(`- ${l}`);
  L.push(``, `## 12. Source References`);
  for (const s of r.source_references) L.push(`- ${s.name}: ${s.url} [${s.state}]`);
  return L.join('\n');
}
