import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import type { Investigation } from './types.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new DatabaseSync(config.dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS investigations (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    status TEXT NOT NULL,
    type TEXT NOT NULL,
    target TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_inv_created ON investigations(created_at DESC);
`);

const upsert = db.prepare(`
  INSERT INTO investigations (id, created_at, updated_at, status, type, target, json)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, status = excluded.status, json = excluded.json
`);
const getStmt = db.prepare('SELECT json FROM investigations WHERE id = ?');
const listStmt = db.prepare('SELECT json FROM investigations ORDER BY created_at DESC LIMIT ?');
const delStmt = db.prepare('DELETE FROM investigations WHERE id = ?');

export function saveInvestigation(inv: Investigation): void {
  upsert.run(inv.investigation_id, inv.created_at, inv.updated_at, inv.status, inv.investigation_type, inv.target, JSON.stringify(inv));
}

export function loadInvestigation(id: string): Investigation | null {
  const row = getStmt.get(id) as { json: string } | undefined;
  return row ? (JSON.parse(row.json) as Investigation) : null;
}

export function listInvestigations(limit = 200): Investigation[] {
  return (listStmt.all(limit) as { json: string }[]).map((r) => JSON.parse(r.json) as Investigation);
}

export function deleteInvestigation(id: string): void {
  delStmt.run(id);
}

/** On boot, investigations left mid-flight by a previous process cannot continue (their runs are not tracked). */
export function markInterruptedAsFailed(): number {
  let n = 0;
  for (const inv of listInvestigations(1000)) {
    if (inv.status !== 'completed' && inv.status !== 'failed') {
      inv.status = 'failed';
      inv.error = 'The server restarted while this investigation was running. Use Retry to resume it; collected evidence was preserved.';
      inv.updated_at = new Date().toISOString();
      for (const s of inv.sources) if (s.state === 'running' || s.state === 'queued') s.state = 'cancelled';
      saveInvestigation(inv);
      n++;
    }
  }
  return n;
}
