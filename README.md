# CyberSentinel AI

> **Don't just detect threats. Investigate them.**

An autonomous cyber threat intelligence agent. A user submits a CVE, suspicious domain, URL or emerging-threat query. **TinyFish browser agents navigate real security sites** (NVD, CISA KEV, CVE.org, vendor advisories, threat feeds), extract evidence with source links, and CyberSentinel correlates it into an evidence-backed risk assessment, defensive recommendations and a citable report.

Built for the Prompt Wars 90-minute Build-a-thon (Problem Statement 02).

## How it works

```
User query → Investigation engine → TinyFish live browser research (async runs, polled)
          → Structured extraction → Evidence correlation (deterministic + optional LLM)
          → Risk assessment → Defensive recommendations → Source-linked report
```

- **No mocks.** Every finding comes from a TinyFish run against a live page. If TinyFish fails, the failure is shown and partial evidence is preserved; a **Retry** re-runs only the failed sources.
- **Honest status.** Progress comes from actual TinyFish run state (`PENDING/RUNNING/COMPLETED/FAILED`) and the agent's reported browser actions - no fabricated percentages.
- **Explainable.** Findings are labelled `VERIFIED`, `CORROBORATED`, `CONFLICTING`, `HYPOTHESIS` or `UNKNOWN`. Conflicts between sources (e.g. CVSS score or version ranges) are displayed side by side, never silently resolved.
- **Reported severity ≠ risk.** CVSS/NVD severity, exploitation evidence, contextual risk and confidence are shown separately.
- **Untrusted web content.** Extracted text is length-limited and control-stripped, passed to any LLM only as quoted data, and rendered as plain text (no HTML injection) with http(s)-only links.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide |
| Backend | Node.js, Express 5, TypeScript (tsx), SQLite (`node:sqlite`) |
| Research | **TinyFish Agent API** (`/v1/automation/run-async` + `/v1/runs/{id}`) |
| AI (optional, replaceable) | Anthropic, OpenAI-compatible or Gemini via `LLM_PROVIDER` |

Requires **Node.js 22.13+** (uses the built-in `node:sqlite` and `process.loadEnvFile`).

## Setup

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edit .env and set TINYFISH_API_KEY
npm run dev               # API on :8787, web UI on http://localhost:5173
```

Production-style single process:

```bash
npm run build -w frontend
npm start                 # serves API and built UI on http://localhost:8787
```

### Environment (`.env`, server-side only)

| Variable | Purpose |
| --- | --- |
| `TINYFISH_API_KEY` | **Required.** Organizer-provided TinyFish key. Never sent to the browser. |
| `TINYFISH_MAX_CONCURRENCY` | Parallel TinyFish runs (default 2). |
| `LLM_PROVIDER` / `LLM_MODEL` / `LLM_API_KEY` / `LLM_BASE_URL` | Optional AI narrative layer: `anthropic`, `openai` or `gemini`. With `none`, correlation runs deterministically and the UI states that no LLM was used. |

## API

| Route | Purpose |
| --- | --- |
| `POST /api/investigations` | Start an investigation `{type, target, context?}` (validated, duplicate-safe, rate-limited) |
| `GET /api/investigations/:id` | Full result |
| `GET /api/investigations/:id/status` | Actual execution status, per-source TinyFish state and event log |
| `GET /api/investigations/:id/report` | 12-section report JSON (`?format=md` for Markdown) |
| `POST /api/investigations/:id/retry` | Re-run failed sources only |
| `POST /api/investigations/:id/reanalyze` | Re-run correlation + the AI layer on already-collected evidence (no TinyFish credits). Refuses to replace a stored analysis if the AI provider is down |
| `GET /api/stats`, `GET /api/investigations`, `DELETE /api/investigations/:id` | Dashboard and history |
| `GET /api/health`, `GET /api/settings` | Service and integration status (no secrets) |

## Research sources per investigation type

- **CVE:** NVD detail page, CISA KEV catalog, CVE.org record, then a vendor advisory discovered from the references (stage 2).
- **Domain / URL:** abuse.ch URLhaus, ThreatFox, urlscan.io (the URL itself is never fetched by this server).
- **Emerging / custom:** NVD keyword search, CISA advisories, CERT-In.

## Demo script

1. Open the app → **Investigate** → CVE → `CVE-2024-3400` → **Investigate Threat**.
2. Watch live TinyFish agents navigate NVD, CISA KEV and CVE.org (real run IDs and browser actions are shown), then the vendor advisory.
3. Review the result: severity, CVSS, confirmed-exploitation evidence, source comparison, conflicts, recommendations.
4. Open the **Report** → *Export PDF* (browser print) or download Markdown.
5. Try a malformed CVE to see validation, and re-submit the same CVE mid-run to see duplicate protection.

### Gemini setup (server-side only)

Put these in the root `.env` (gitignored). The key is read by the backend only; the frontend never receives it and `frontend/dist` contains no key.

```
LLM_PROVIDER=gemini
LLM_MODEL=gemini-flash-latest
LLM_API_KEY=<your Gemini API key>
```

Transient provider overload (HTTP 429/5xx) is retried with backoff; if the AI layer still fails, the report falls back to the evidence-only analysis and says so.

## Design integration

The Stitch screens in `design/stitch-exports/` were ported to React components wired to the live API:

| Stitch screen | Route | Data |
| --- | --- | --- |
| 01/02 Overview | `/` | stats and investigations computed from the DB |
| 03 New investigation | `/investigate` | `POST /api/investigations` (validated) |
| 04 In progress | `/investigations/:id` while running | polled `/status`; progress = sources actually finished |
| 05 Results | `/investigations/:id` when done | analysis, evidence, conflicts, recommendations |
| 06 Evidence correlation | `/investigations/:id/correlation` | graph built from real sources/conflicts/hypotheses |
| 07 Risk assessment | `/investigations/:id/risk` | likelihood/impact derived from exploitation evidence and CVSS |
| 08 Report | `/reports/:id` | `/report`, Markdown copy/download, print to PDF |

Stitch elements with no real backing data (analyst identity, EPSS, MITRE bars, SIEM/Shodan feeds, CMDB assets, STIX export, sign-off) were intentionally not ported.

## Limitations

- Extraction is performed by an autonomous browser agent; always verify critical values via the linked sources.
- Absence from a feed (e.g. not in CISA KEV) is reported as *no evidence found*, never as proof of safety.
- A live investigation takes roughly 2-5 minutes (TinyFish browser sessions run per source).
- Passive research only: CyberSentinel never scans, probes or exploits targets.

## Project layout

```
backend/src   server, tinyfish adapter, sources, research orchestrator, analysis, llm adapter, store, report
frontend/src  pages, components, api client
design/stitch-exports   Stitch/Antigravity exports (read-only reference; the UI is ported to React, not embedded)
references    official Build-a-thon brief
```
