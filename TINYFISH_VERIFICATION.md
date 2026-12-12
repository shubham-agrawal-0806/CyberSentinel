# CyberSentinel AI - TinyFish Integration Verification

Date of tests: 2026-12-12. All runs were made against the real TinyFish API. No secrets appear in this file or in `verification-logs/`.

## Verdict: **PASSED** (with the caveats in section 10)

| Acceptance criterion | Result |
|---|---|
| Real TinyFish authentication succeeds | PASS |
| A real browser automation run succeeds | PASS |
| At least one real cybersecurity source navigated | PASS (NVD, CISA KEV, CVE.org, Apache Log4j security page) |
| Real intelligence extracted | PASS |
| Extracted evidence reaches the CyberSentinel backend | PASS |
| Frontend displays the returned evidence | PASS (viewed `/investigations/INV-D7195389` in a browser) |
| Final report contains traceable source links | PASS |

Not verified: the LLM correlation step (no LLM key is configured). See section 8.

## 1. API endpoints used (from docs.tinyfish.ai, Agent API)
- Test 2 and 3 (direct): `POST https://agent.tinyfish.ai/v1/automation/run-sse` (SSE: `STARTED`, `STREAMING_URL`, `PROGRESS`, `HEARTBEAT`, `COMPLETE`).
- Backend adapter (`backend/src/tinyfish.ts`): `POST /v1/automation/run-async`, then `GET /v1/runs/{id}` polling (`PENDING/RUNNING/COMPLETED/FAILED/CANCELLED`), `POST /v1/runs/{id}/cancel`.
- Auth: `X-API-Key` header, key read from backend `.env` only.

## 2. Authentication
- `TINYFISH_API_KEY` present in backend `.env` (length 44, value never printed). A grep of the project finds key material only in `.env` (gitignored); the frontend source and served modules contain none.
- `GET /api/health` -> `tinyfish: {configured: true, reachable: true, detail: "Authenticated call to TinyFish succeeded"}` (authenticated `GET /v1/runs`).
- Invalid key (test server with a bogus key): health reports `reachable: false, "Invalid or expired API key"`.

## 3. Browser execution (Test 2: NVD) - run `9b63cfc9-b574-49d9-bf3e-f00d7bed6332`
Start URL `https://nvd.nist.gov/`; goal: investigate CVE-2021-44228. Observed `PROGRESS` events: visit NVD homepage, expand search, open Search & Statistics, find the search input, ... ; `COMPLETE` after about 150 s, status `COMPLETED`.
Extracted (live): cve_id `CVE-2021-44228`; description (Apache Log4j2 JNDI ... arbitrary code from LDAP); cvss_score `10`; severity `CRITICAL`; a long affected-products list (Apache Log4j2, Cisco, Siemens, ...); published `Dec 10, 2021`; source_url `https://nvd.nist.gov/vuln/detail/CVE-2021-44228`.
Event log: `verification-logs/test2-nvd.json`.

## 4. Second source (Test 3: CISA KEV) - run `88703da1-abc1-4e42-95d6-b87f671f5bcd`
Navigated the KEV catalog, entered the CVE in the search, applied the filter (6 PROGRESS events, 34 s, COMPLETED).
Extracted: in_catalog `true`; name "Apache Log4j2 Remote Code Execution Vulnerability"; required action (apply updates or remove affected assets; temporary mitigations only until updates exist); due date `2021-12-24`.
Caveat: the agent reported `source_url` as the CVE.org URL, not the page it extracted from. The backend therefore never trusts agent-reported URLs; it cites the URL it sent the agent to. Log: `verification-logs/test3-cisa.json`.

## 5. Backend integration (Test 4) - investigation `INV-D7195389` (CVE-2021-44228)
Flow exercised: backend API -> 4 TinyFish runs -> normalization -> deterministic correlation -> risk assessment -> report API -> frontend.
| Source | TinyFish run ID | Steps | State |
|---|---|---|---|
| NIST NVD | 29462eec-89c2-4dda-9103-0018454421f1 | 4 | completed |
| CISA KEV | 587d01cb-d144-4e32-86be-877fd3ca75bd | 8 | completed |
| CVE.org | 0aa77354-b63f-4c6b-beac-530c6df5349b | 5 | completed |
| Vendor advisory (logging.apache.org/log4j/2.x/security.html, discovered from NVD references - stage 2) | a0d0d122-7f0b-487c-b689-6293c9701879 | 7 | completed |

Result: Critical, CVSS 10.0, "Confirmed exploited" (KEV + NVD), priority P1, confidence 75%, 8 findings, 5 recommendations. `GET /api/investigations/:id/report` returns the 12 report sections with source URLs, quotes and run IDs. The browser page rendered the summary, severity card, findings, source-comparison table, risk panel and recommendations from this live data. The investigation was started by an API call (`POST /api/investigations`), not by clicking the form in a browser; the form's submit path was not exercised in this verification.

## 6. Evidence verification (Test 5)
Every finding carries: source names, source URLs (page researched), quotes extracted from the page, TinyFish run ID, `finished_at` timestamp and a verification label. `VERIFIED` = one source; `CORROBORATED` = two or more; `CONFLICTING` = sources disagree; `HYPOTHESIS` = only produced by the optional LLM layer and labelled as AI interpretation; `UNKNOWN` = no evidence. With no LLM configured, no hypotheses are generated, so every finding shown is source-derived.

## 7. Error handling (Test 6)
| Case | How tested | Result |
|---|---|---|
| Invalid API key | backend instance with a bogus key, `INV-058B1A61` | all 3 sources `failed` (`INVALID_API_KEY`), investigation `failed` with the TinyFish message; no report fabricated. PASS |
| Timeout | backend with a 12 s per-source deadline, `INV-CC2DA918` | all sources `failed` (`TIMEOUT`), runs cancelled, investigation `failed`. PASS |
| Website unavailable | `https://cybersentinel-dead-host-404.invalid/advisory` through the engine | First run exposed a bug: TinyFish returned `COMPLETED` with junk (`>advisory`) / a prose "unreachable" description, and the app said "no record found". Fixed: such results are now `failed` (`UNREADABLE_PAGE` / `SITE_UNAVAILABLE`). Re-test: source `failed`, summary says "1 could not be reached". PASS after fix |
| Empty extraction | nonexistent `CVE-2024-99999` on NVD | `found=false` with the page's own "CVE ID Not Found" quote; shown as "no record found", severity Unknown, confidence 10%, nothing invented. PASS |
| Partial extraction | the same investigation (one source failed, one empty) | completed with Limitations listing the failed source; successful evidence preserved; Retry re-runs only failed sources. PASS |
Logs: `verification-logs/test6-fail.txt` (before fix), `test6-fail-fixed.txt` (after).

## 8. AI correlation
The correlation engine currently running is deterministic (field-by-field comparison across sources: scores, severity, products, versions, exploitation claims, conflicts). The LLM layer (`backend/src/llm.ts`, providers anthropic/openai/gemini) is implemented but **not tested**: no `LLM_API_KEY` is set. The UI states "Evidence-only analysis (no LLM configured)". Do not describe the product as AI-correlated in a demo until an LLM key is set and a run is checked.

## 9. Fixes made during verification
- Normalizer strips `>`/`>>` artefacts and "N/A" placeholders; fields a source cannot publish (e.g. a severity on the KEV page) are dropped.
- Unreadable/unreachable pages become `failed` instead of "no record".
- `CYBERSENTINEL_DB` env override and SQLite `busy_timeout` (two servers on one DB previously crashed with "database is locked").

## 10. Outstanding issues
1. LLM correlation untested (no key). Required for the "AI evidence correlation" claim.
2. The "Affected products" check reported CONFLICTING for CVE-2021-44228 (NVD CPE list vs KEV's "Apache Log4j2"); likely a false positive of the token-overlap heuristic.
3. "Affected versions" conflicts are string comparisons and will often flag formatting differences, not real disagreement.
4. Agent-reported `source_url` is unreliable (see section 4); the app ignores it.
5. Startup marks unfinished investigations `failed`; running two servers on one database can interrupt the other's in-flight runs. Use `CYBERSENTINEL_DB` per instance.
6. A live investigation takes about 2 to 5 minutes (TinyFish `PENDING` alone is about 30 s per run); concurrency is 2.
7. No Stitch/Antigravity exports existed in `design/stitch-exports/` when tested; the frontend uses the brief's palette implemented in code.
8. Responsive layouts (375/768/1366 px) have not been tested yet.
