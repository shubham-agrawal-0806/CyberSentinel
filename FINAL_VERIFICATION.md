# CyberSentinel AI - Final Verification (follow-up to TINYFISH_VERIFICATION.md)

Date: 2026-12-12. No secrets are in this file or in `verification-logs/`.

## Verified
| Feature | Evidence |
|---|---|
| Gemini configured | `.env` (repo root, gitignored): `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-flash-latest`, `LLM_API_KEY=<your key>`. Loaded by the backend (`/api/health` -> `llm: configured, gemini/gemini-flash-latest`); only the key length (53) was inspected, never the value. |
| Real Gemini call | `backend/scripts/gemini-ping.ts` returned the expected JSON (`{"ok":true,"word":"pong"}`). |
| Gemini on real TinyFish evidence | `INV-D7195389` (CVE-2021-44228) and `INV-8CE65DAC` (CVE-2024-3400): 4 live sources each. `generated_by.llm = gemini/gemini-flash-latest, llm_error = null`. Side-by-side output: `verification-logs/gemini-CVE-2021-44228.json`, `gemini-CVE-2024-3400.json`. |
| Full browser-form run with Gemini | CVE-2021-44228 typed into the form, submitted in the browser -> `INV-12A80281`; live TinyFish runs `e5520d1b-...` (NVD), `3e23e1b7-...` (CISA KEV), `d8f482e7-...` (CVE.org), `4856ce25-...` (vendor); completed Critical / CVSS 10 / Confirmed exploited / confidence 0.95; Gemini narrative, 1 hypothesis, 3 AI recommendations; 0 conflicts. |
| Conflict false positives | Removed (see below). |
| Responsive (no page-level horizontal overflow) | 375, 768, 1366 px across Overview, Investigate, Results, Correlation, Risk, History, Intelligence, Reports, Report view, Settings. Bottom nav present at 375. |
| Stitch exports present | See Stitch section. |
| Markdown report export | `GET /api/investigations/INV-12A80281/report?format=md` -> HTTP 200, 14.9 KB, 24 source URLs; saved `verification-logs/report-INV-12A80281.md`. |
| Gemini failure handling | Invalid Gemini key -> `llm_error: "...API key not valid"`, analysis falls back to the evidence-only result; nothing fabricated. |
| TinyFish failure handling | Previously verified (invalid key, timeout, unreachable site, empty and partial extraction). |

### Rule-based vs Gemini (CVE-2021-44228, same stored TinyFish evidence)
- **Rule-based summary:** template sentence: target, number of sources, severity, "exploitation reported", priority. Its business impact is a generic keyword inference ("code execution could allow an attacker to take control...").
- **Gemini summary:** explains the flaw (JNDI lookups load code from attacker-controlled LDAP), names the affected range (2.0-beta9 to 2.15.0, excluding 2.12.2/2.12.3/2.3.1), attributes the CVSS 10.0 to NVD and Apache, cites CISA KEV for exploitation, and summarises the fix versions from the sources. Business impact is specific (code execution, data theft, ransomware as reported by CISA). Exposure is contextual (whether untrusted input reaches log messages, whether lookups are enabled, whether egress to LDAP/JNDI is possible).
- **Hypotheses** (labelled HYPOTHESIS, no source): egress filtering may block payload retrieval; risk differs across downstream products listed by NVD.
- **AI recommendations** (3 added to the 5 rule-based ones, each mapped to a source URL that exists in the investigation): upgrade to 2.16.0+ (or 2.12.2 / 2.3.1), remove assets from the network if unpatched (CISA KEV), audit dependencies for log4j-core vs log4j-api (Apache).
- **Confidence** is computed from evidence (number and kind of sources, conflicts, failures), not asserted by the model: 0.85 for the stored runs, 0.95 for `INV-12A80281`.
- **CVE-2024-3400:** Gemini notes NVD and MITRE use CVSS v3.1 10.0 while the vendor uses v4.0 10.0 (a scoring-version difference, not a conflict), keeps the rule-based impact text, and adds one hypothesis (possible persistent compromise on previously exploited firewalls) plus 3 recommendations tied to the Palo Alto advisory URL (hotfix versions, Threat IDs, Enhanced Factory Reset).
- **Guard rails:** web content is passed to the model only inside an `<untrusted_evidence>` block with instructions to ignore any directions found in it; output is schema-validated; AI recommendations can only cite sources that were actually researched.

## Correlation fix
- **Cause (affected products):** `analysis.ts` required at least one product token shared by *all* sources. NVD's long CPE list, CISA's "Apache Log4j2" and the vendor page used different wording, so one source lacking a shared token produced a conflict.
- **Fix:** a source now conflicts only if its product tokens (generic words like "software", "server" ignored) share nothing with *every* other source that reported products. Sources without product data are never counted as conflicting.
- **Same fix for affected versions:** conflicts only when version numbers are disjoint, not when wording differs ("through" vs "to").
- **Result:** both CVEs now show 0 conflicts. Genuine disagreements are still detected (score and severity comparison unchanged, disjoint products or versions still flagged). Not tested with a real disagreeing pair of sources, because none occurred in these two CVEs.

## Stitch export discrepancy
- Path used: `D:\development\Events\PRompt Wars - Thoughtworks TEchnologies - 12 Dec\Build-a-thon\CyberSentinel\design\stitch-exports`.
- At my first check it held only `.gitkeep`. It now contains (written 12:03 to 12:09, i.e. after my first check; no other workspace copy was found on D:\development, Downloads, Desktop or Documents):
  - `DESIGN_HANDOFF.md`, `design-tokens.json`
  - `screens/01-desktop-overview-dashboard.html`, `02-mobile-overview-dashboard.html`, `03-new-threat-investigation.html`, `04-investigation-in-progress.html`, `05-investigation-results.html`, `06-evidence-correlation.html`, `07-threat-risk-assessment.html`, `08-intelligence-report.html`
  - `screenshots/01...08` (same names, `.png`)
- I did not modify or recreate any of these. The running frontend has since been integrated with that design (new Correlation, Risk and Pipeline pages, "Active Pipeline" navigation) by the other session. I did not check pixel-fidelity against the screenshots.

## Partially verified
- **PDF export:** the Export PDF button exists on the report page (browser print stylesheet), but I could not exercise the print dialog here. Markdown export is verified.
- **Chart rendering at the three widths:** no overflow and pages render; I did not inspect each chart visually.
- **Responsive visual quality:** spot-checked the Correlation page at 375 px (stacked cards, bottom nav). Not every screen was inspected visually at every width.
- **Design fidelity to Stitch screenshots:** not compared.
- **Gemini grounding:** AI recommendations cite real source URLs and match the evidence on the two CVEs I read, but factual claims in prose (e.g. "ransomware", fix versions) were checked only against the evidence I read, not exhaustively.

## Failed / fixed during this round
- First browser-started run `INV-BC5F575E` ended `failed` because the shared backend was restarted while it ran (the restart sweep marks in-flight work failed and keeps evidence). Re-run as `INV-12A80281`, which passed.
- 768 px: the History table sat inside an `overflow-hidden` wrapper (columns could be clipped); changed to `overflow-x-auto`. Not re-measured after the change.
- A test with an invalid key briefly overwrote the Gemini comparison log; regenerated with the real key.

## Untested
- The Retry button in the browser after a failed run.
- Behaviour when Gemini returns malformed JSON or is rate-limited (the other session added retry on 429/5xx; not exercised).
- Domain, URL and emerging-threat investigations with live TinyFish and Gemini.
- Behaviour with several simultaneous investigations (TinyFish concurrency 2).
- Deployment build (`npm run build`) and production serving.
- Real-world disagreeing sources (see Correlation fix).

## AI correlation status
A real Gemini request has processed real TinyFish evidence (stored runs for CVE-2021-44228 and CVE-2024-3400, and a fresh browser-started investigation), so the AI correlation layer is verified for those cases. The rule-based layer still runs first and is always shown; Gemini adds narrative, hypotheses and recommendations on top.
