# CyberSentinel AI — Design Handoff & Asset Guide

**Stitch Project:** `the build a thon` (`projects/5872381452690436997`)  
**Design System:** `CyberSentinel AI SOC System` (`assets/4896877519225660822`)  
**Export Root:** `CyberSentinel/design/stitch-exports/`

---

## 1. Exported Directory Structure

```text
CyberSentinel/design/stitch-exports/
├── DESIGN_HANDOFF.md          # This specification document
├── design-tokens.json         # Machine-readable tokens & screen manifest
├── screens/                   # Standalone Tailwind HTML exports (8 screens)
│   ├── 01-desktop-overview-dashboard.html
│   ├── 02-mobile-overview-dashboard.html
│   ├── 03-new-threat-investigation.html
│   ├── 04-investigation-in-progress.html
│   ├── 05-investigation-results.html
│   ├── 06-evidence-correlation.html
│   ├── 07-threat-risk-assessment.html
│   └── 08-intelligence-report.html
└── screenshots/               # High-res rendered PNG references (8 screens)
    ├── 01-desktop-overview-dashboard.png
    ├── 02-mobile-overview-dashboard.png
    ├── 03-new-threat-investigation.png
    ├── 04-investigation-in-progress.png
    ├── 05-investigation-results.png
    ├── 06-evidence-correlation.png
    ├── 07-threat-risk-assessment.png
    └── 08-intelligence-report.png
```

---

## 2. Design Tokens & Color Palette

All screens operate exclusively in dark SOC mode (`<html class="dark">`).

| Token Role | Hex / Value | Usage |
| --- | --- | --- |
| **Deep Navy Canvas** | `#060B16` / `#0e131f` (`surface`) | Primary viewport background |
| **Lowest Elevation** | `#090e19` (`surface-container-lowest`) | Inputs, terminal logs, code blocks |
| **Sidebar / Topbar Surface** | `#0A1120` / `#161c27` (`surface-container-low`) | Persistent shell chrome |
| **Dark Slate Card** | `#0F172A` / `#1a202b` (`surface-container`) | KPI cards, panels, data tables |
| **Elevated / Hover Surface** | `#162033` / `#252a36` (`surface-container-high`) | Table row hover, active pills |
| **Subtle Border** | `#1E293B` / `#3d494c` (`outline-variant`) | `1px` structural card/cell borders |
| **Electric Cyan Accent** | `#06B6D4` (`primary-container`) / `#4cd7f6` (`primary`) | Active nav left bar, telemetry pulse, progress bars, selected tile borders |
| **Interactive Blue** | `#2563EB` / `#0053db` (`secondary-container`) | Primary CTAs (`Investigate Threat`, `Export PDF`, `Deploy Sigma Rule`) |
| **Primary Text** | `#F8FAFC` / `#dee2f3` (`on-surface`) | Headlines, table primary values |
| **Secondary / Muted Text** | `#94A3B8` (`#bcc9cd`) / `#64748B` (`#869397`) | Subtitles, column headers, timestamps |

### Semantic Severity Indicators
- **Critical**: `#EF4444` text/icon, `rgba(239, 68, 68, 0.14)` fill, `rgba(239, 68, 68, 0.35)` border (or `#93000a` / `#ffb4ab`)
- **High**: `#F97316` text/icon, `rgba(249, 115, 22, 0.14)` fill, `rgba(249, 115, 22, 0.35)` border
- **Medium / Amber (Conflicts & Warnings)**: `#F59E0B` text/icon, `rgba(245, 158, 11, 0.14)` fill, `rgba(245, 158, 11, 0.35)` border
- **Low / Verified / Safe**: `#10B981` text/icon, `rgba(16, 185, 129, 0.14)` fill, `rgba(16, 185, 129, 0.35)` border

---

## 3. Typography

| Role | Font Family | Weights | Usage |
| --- | --- | --- | --- |
| **Headlines / Display** | `Space Grotesk` | `600`, `700` | Page titles, KPI values, centerpiece headers (`tracking-tight`) |
| **Body / UI** | `Inter` | `400`, `500`, `600` | Summaries, table cells, descriptions |
| **Micro-Labels** | `IBM Plex Sans` | `500`, `600` | Section headers (`11px`, uppercase, `tracking-wider`), nav groups |
| **Technical / Monospace** | `JetBrains Mono` | `400`, `500`, `600` | CVE IDs, CVSS vectors, IPs, hashes, timestamps, Sigma rules, `tabular-nums` |

---

## 4. Component Specifications

- **Radius**: `8px` (`rounded-lg`) for cards/containers, `6px` (`rounded-md`) for inputs/buttons, `9999px` (`rounded-full`) for status/severity pills.
- **Icons**: Lucide (`1.5px` stroke) in React matching the Material Symbols Outlined visual weight (`18px`–`20px`) used in Stitch exports.
- **KPI Metric Card**: Uppercase `11px` micro-label + top-right icon, large `Space Grotesk` `tabular-nums` metric, delta/status pill, `1px` border.
- **Severity & Status Badges**: Pill badges with `1px` tinted border + subtle pulsing dot for live states (`ENGINE ACTIVE`, `IN PROGRESS`, `CISA KEV`).
- **Source Provenance Cards**: Fixed-structure cards showing source name, connection/completion icon, trust/confidence badge, and timestamp.
- **Conflict Callout Panel**: High-visibility amber/red-tinted card displaying conflicting source assertions **side by side** (never hidden or silently averaged).
- **Collapsible Accordion Card (Mobile)**: Full-width dark slate card with severity pill, target headline, chevron toggle, and expandable evidence/confidence drawer.
- **No Chatbot Aesthetic**: Zero chat bubbles, zero conversational input bars—strictly structured SOC forms, telemetry logs, graphs, matrices, and dossiers.

---

## 5. Desktop & Mobile Layouts & Responsiveness

### Desktop Layout Shell (Screens 1, 3–8)
- **Viewport**: `flex h-screen overflow-hidden` on `lg:`/`md:` desktop viewports (`1280px`–`2560px`), with `md:`/`lg:`/`xl:` responsive multi-column grids (`grid-cols-1 md:grid-cols-2 xl:grid-cols-4`, 7/5 and 8/4 analytical splits).
- **Collapsible Left Sidebar**: `248px` expanded width (`64px` collapsed icon-only rail toggled via top header collapse button). Grouped under `COMMAND`, `INTELLIGENCE`, and `SYSTEM`, plus bottom `AUTONOMOUS ENGINE ONLINE` health card.
- **Top Navigation Bar (`60px` / `h-[60px]`)**: Left breadcrumb (`SOC Command / <View>`), centered/inline global IOC search (`⌘K`), live telemetry status pill, primary `+ New Investigation` CTA, notification bell with critical count badge, and analyst badge (`Elena Vance • SOC Lead`).

### Mobile Layout Shell (Screen 2 & `< md` Breakpoints)
- **Compact Header (`56px` / `h-14`)**: Sticky top bar with shield mark, view title + `CYBERSENTINEL AI` sub-label, search button, alert bell (`4`), and drawer menu button (`>= 40px` hit areas).
- **Fixed Bottom Navigation (`64px` / `h-16`)**: 5 touch-friendly tabs (`Overview`, `Investigate`, `Results`, `Correlate`, `Reports`), active tab highlighted with electric cyan pill/icon.
- **Content Stacking**: Single-column stacked cards (`px-4 space-y-4 pb-24`), `2x2` KPI grid, full-width quick-launch triage form with `48px` (`h-12`) primary CTA button, horizontal scrollable IOC type pills, and collapsible evidence accordions.

---

## 6. Navigation Behavior

- **Desktop → Mobile Breakpoint (`< 1024px` / `< lg`)**: Collapse or hide fixed `248px` sidebar into a slide-over drawer triggered from the compact mobile header, and reveal the fixed `64px` bottom navigation bar.
- **Active Route Indicator**: Cyan left border (`border-l-2 border-primary`) + `bg-primary-container/10` tint on desktop sidebar; cyan filled pill/icon highlight on mobile bottom navigation.
- **Investigation Flow**:
  `Overview` → `+ New Investigation` (Screen 3) → Submit `Investigate Threat` → `Active Pipeline / Investigation in Progress` (Screen 4) → Auto-advance or click into `Investigation Results` (Screen 5) ↔ `Evidence Correlation` (Screen 6) ↔ `Threat Risk Assessment` (Screen 7) ↔ `Intelligence Report` (Screen 8).

---

## 7. Screen-Specific Interactions & Claude Code Integration Notes

1. **01 — Desktop Overview Dashboard**: Timeframe switcher (`24H`, `7D`, `30D`, `90D`) updates Recharts telemetry volume series; clicking a row in `Recent Investigations` routes to that investigation's Results or active pipeline; `⌘K` focuses global IOC/CVE search.
2. **02 — Mobile Overview Dashboard**: Tapping IOC type pills (`CVE`, `Domain`, `URL`, `Hash`) updates input placeholder & validation mode; `Investigate Threat` (`48px` height) submits directly to `POST /api/investigations`; accordion headers expand/collapse evidence summaries.
3. **03 — New Threat Investigation (Visual Centerpiece)**:
   - 5-tile tactical **Investigation Type Selector** (`CVE Vulnerability`, `Domain / DNS`, `Malicious URL`, `IP / ASN`, `File Hash`).
   - Monospaced **CVE / Domain / URL Target** input with live client-side format validation badge + quick-pick IOC chips.
   - **Additional Context & Asset Scope** multi-line textarea + module toggle switches.
   - High-contrast `#2563EB` **Investigate Threat** submit CTA (`POST /api/investigations`).
4. **04 — Investigation in Progress**: Driven strictly by real polled `GET /api/investigations/:id/status` state (`PENDING` / `RUNNING` / `COMPLETED` / `FAILED`) and actual TinyFish run events—do not fabricate percentages. Include **Retry** action for failed sources (`POST /api/investigations/:id/retry`).
5. **05 — Investigation Results**: Displays **Executive Summary**, **Severity**, **CVSS Score + Vector**, **Exploitation Status**, **Affected Products**, **Evidence Sources** (http/https links only), **Conflicting Findings** (side-by-side comparison), **Confidence Level**, and **Defensive Recommendations** checklist + **Export Report**. Render all untrusted extracted text as plain text (no HTML injection).
6. **06 — Evidence Correlation**: Filter pills (`All Artifacts`, `Corroborated`, `Conflicting`, `IOCs`), interactive node selection updating the right `Selected Artifact Telemetry` inspector, zoom/fit controls, and full-width `Cross-Source Evidence Matrix`.
7. **07 — Threat Risk Assessment**: Composite risk score kept distinct from raw CVSS severity; interactive `5x5` matrix cell inspection, MITRE ATT&CK kill-chain bars, exposed asset table, and `Mitigation Impact Simulator` checkboxes recalculating projected residual risk client-side.
8. **08 — Intelligence Report**: Consumes `GET /api/investigations/:id/report` (`?format=md` for Markdown); sticky section outline rail jumps smoothly to sections 1–5; toolbar provides `Export PDF` (print view), `Export STIX 2.1`, `Copy Markdown`, and IOC copy-to-clipboard buttons.
