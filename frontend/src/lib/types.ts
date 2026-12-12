// Mirrors backend/src/types.ts (the API contract).
export type InvestigationType = 'cve' | 'domain' | 'url' | 'emerging' | 'custom';
export type InvestigationStatus =
  | 'initializing' | 'navigating_sources' | 'extracting_intelligence' | 'processing_findings'
  | 'correlating_evidence' | 'generating_report' | 'completed' | 'failed';
export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Unknown';
export type Verification = 'VERIFIED' | 'CORROBORATED' | 'CONFLICTING' | 'HYPOTHESIS' | 'UNKNOWN';
export type SourceState = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface ExtractedFields {
  found: boolean | null; identifier: string | null; title: string | null; description: string | null;
  cvss_score: number | null; cvss_version: string | null; cvss_vector: string | null; severity: string | null;
  affected_products: string[]; affected_versions: string | null; exploitation_status: string | null;
  published_date: string | null; updated_date: string | null; advisory_summary: string | null; mitigation: string | null;
  reference_urls: string[]; evidence_quotes: string[];
}
export interface SourceEvidence {
  source_id: string; source_name: string; source_kind: string; source_url: string; goal: string; state: SourceState;
  tinyfish_run_id: string | null; steps: number | null; started_at: string | null; finished_at: string | null;
  error: { code?: string; message: string; category?: string; help_message?: string } | null;
  fields: ExtractedFields | null; last_action: string | null; streaming_url: string | null;
}
export interface Finding {
  id: string; title: string; description: string; source_names: string[]; source_urls: string[];
  date: string | null; verification: Verification; confidence: number;
}
export interface Conflict {
  id: string; field: string; summary: string; values: { source_name: string; source_url: string; value: string }[]; possible_explanation: string;
}
export interface Recommendation {
  id: string; action: string; reason: string; priority: 'Critical' | 'High' | 'Medium' | 'Low';
  supporting_source: { name: string; url: string } | null; team: string; origin: 'source' | 'rule' | 'ai';
}
export interface RiskAssessment {
  threat_name: string; threat_category: string; reported_severity: Severity; cvss_score: number | null;
  affected_products: string[]; exploitation_status: 'Confirmed exploited' | 'No evidence found' | 'Unknown';
  exploitation_basis: string; business_impact: string; exposure_considerations: string;
  evidence_quality: 'Strong' | 'Moderate' | 'Weak' | 'Insufficient'; confidence: number;
  confidence_label: 'High' | 'Medium' | 'Low'; priority: string; priority_basis: string;
}
export interface Analysis {
  summary: string; risk: RiskAssessment; findings: Finding[]; conflicts: Conflict[]; recommendations: Recommendation[];
  limitations: string[];
  source_comparison: { field: string; values: { source_name: string; value: string | null }[]; agreement: 'match' | 'conflict' | 'single-source' | 'unavailable' }[];
  generated_by: { deterministic: true; llm: { provider: string; model: string } | null; llm_error: string | null };
}
export interface InvestigationEvent { ts: string; status: InvestigationStatus; message: string; source_id?: string }
export interface Investigation {
  investigation_id: string; target: string; investigation_type: InvestigationType; context: string | null;
  status: InvestigationStatus; error: string | null; created_at: string; updated_at: string; completed_at: string | null;
  sources: SourceEvidence[]; events: InvestigationEvent[]; analysis: Analysis | null;
  severity: Severity; cvss_score: number | null; exploitation_status: string; affected_products: string[];
  confidence: number | null; attempt: number;
}
export interface Stats {
  total: number; completed: number; failed: number; active: number; critical: number; high: number; confirmed_exploited: number;
  severity_distribution: Record<string, number>; category_distribution: Record<string, number>; history: { date: string; count: number }[];
}
export interface StatusPayload {
  investigation_id: string; status: InvestigationStatus; error: string | null; active: boolean; attempt: number; updated_at: string;
  sources: Pick<SourceEvidence, 'source_id' | 'source_name' | 'source_url' | 'state' | 'steps' | 'last_action' | 'tinyfish_run_id' | 'streaming_url' | 'error' | 'started_at' | 'finished_at'>[];
  events: InvestigationEvent[];
}
export interface Settings {
  tinyfish: { configured: boolean; reachable: boolean; detail: string; base_url: string; max_concurrency: number; run_deadline_seconds: number };
  llm: { configured: boolean; provider?: string; model?: string; note?: string };
  storage: { engine: string; path: string };
}
