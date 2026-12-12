// Shared data model. The frontend mirrors these types (frontend/src/lib/types.ts).

export type InvestigationType = 'cve' | 'domain' | 'url' | 'emerging' | 'custom';

export type InvestigationStatus =
  | 'initializing'
  | 'navigating_sources'
  | 'extracting_intelligence'
  | 'processing_findings'
  | 'correlating_evidence'
  | 'generating_report'
  | 'completed'
  | 'failed';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Unknown';
export type Verification = 'VERIFIED' | 'CORROBORATED' | 'CONFLICTING' | 'HYPOTHESIS' | 'UNKNOWN';
export type Priority = 'P1 - Immediate' | 'P2 - Urgent' | 'P3 - Planned' | 'P4 - Monitor' | 'Undetermined';

/** What one TinyFish browser run extracted from one source. Missing fields stay null/empty - never invented. */
export interface ExtractedFields {
  found: boolean | null;
  identifier: string | null;
  title: string | null;
  description: string | null;
  cvss_score: number | null;
  cvss_version: string | null;
  cvss_vector: string | null;
  severity: string | null;
  affected_products: string[];
  affected_versions: string | null;
  exploitation_status: string | null;
  published_date: string | null;
  updated_date: string | null;
  advisory_summary: string | null;
  mitigation: string | null;
  reference_urls: string[];
  evidence_quotes: string[];
}

export type SourceState = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface SourceEvidence {
  source_id: string;
  source_name: string;
  source_kind: 'official-database' | 'government-advisory' | 'cve-record' | 'vendor-advisory' | 'threat-feed' | 'research';
  /** Page TinyFish was sent to. */
  source_url: string;
  goal: string;
  state: SourceState;
  tinyfish_run_id: string | null;
  steps: number | null;
  started_at: string | null;
  finished_at: string | null;
  /** Actual TinyFish error object / message when failed. */
  error: { code?: string; message: string; category?: string; help_message?: string } | null;
  fields: ExtractedFields | null;
  /** Latest browser action reported by TinyFish (from run.steps), when available. */
  last_action: string | null;
  streaming_url: string | null;
}

export interface Finding {
  id: string;
  title: string;
  description: string;
  source_names: string[];
  source_urls: string[];
  date: string | null;
  verification: Verification;
  confidence: number; // 0..1
}

export interface Conflict {
  id: string;
  field: string;
  summary: string;
  values: { source_name: string; source_url: string; value: string }[];
  possible_explanation: string;
}

export interface Recommendation {
  id: string;
  action: string;
  reason: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  supporting_source: { name: string; url: string } | null;
  team: string;
  origin: 'source' | 'rule' | 'ai';
}

export interface RiskAssessment {
  threat_name: string;
  threat_category: string;
  /** Severity as reported by sources (NVD / vendor) - not organisational risk. */
  reported_severity: Severity;
  cvss_score: number | null;
  affected_products: string[];
  exploitation_status: 'Confirmed exploited' | 'No evidence found' | 'Unknown';
  exploitation_basis: string;
  business_impact: string;
  exposure_considerations: string;
  evidence_quality: 'Strong' | 'Moderate' | 'Weak' | 'Insufficient';
  confidence: number; // 0..1 - computed from evidence, not model-asserted
  confidence_label: 'High' | 'Medium' | 'Low';
  priority: Priority;
  priority_basis: string;
}

export interface Analysis {
  summary: string;
  risk: RiskAssessment;
  findings: Finding[];
  conflicts: Conflict[];
  recommendations: Recommendation[];
  limitations: string[];
  source_comparison: { field: string; values: { source_name: string; value: string | null }[]; agreement: 'match' | 'conflict' | 'single-source' | 'unavailable' }[];
  generated_by: { deterministic: true; llm: { provider: string; model: string } | null; llm_error: string | null };
}

export interface InvestigationEvent {
  ts: string;
  status: InvestigationStatus;
  message: string;
  source_id?: string;
}

export interface Investigation {
  investigation_id: string;
  target: string;
  investigation_type: InvestigationType;
  context: string | null;
  status: InvestigationStatus;
  error: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  sources: SourceEvidence[];
  events: InvestigationEvent[];
  analysis: Analysis | null;
  // Flattened summary fields (kept in sync with analysis for list views)
  severity: Severity;
  cvss_score: number | null;
  exploitation_status: string;
  affected_products: string[];
  confidence: number | null;
  attempt: number;
}
