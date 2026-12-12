# Coordination - who edits what

Several processes work in this folder. To avoid overwriting each other:

| Area | Owner |
| --- | --- |
| `frontend/**`, `design/` (read-only exports), `README.md` | Claude Code session (UI integration) |
| `backend/src/analysis.ts`, `llm.ts`, `server.ts`, `report.ts` | Claude Code session (AI correlation / API) |
| `backend/src/research.ts`, `store.ts`, `config.ts`, `tinyfish.ts`, `sources.ts`, `backend/scripts/verify-*.ts`, `verification-logs/` | TinyFish verification process |

Rules: do not delete or reset another owner's files; if you need a change in someone else's file, add a note here instead of editing it.
Ports: 8787 = main API, 5173 = Vite dev, 8788/8789 = verification test servers (do not stop).
