// Temp-guest cleanup for QA runs. Local only: needs QA_DB (or FITLOG_DATA_DIR) and a localhost BASE.
// before() snapshots the highest user id; after() deletes guest users created since (FK cascade + 2 non-FK tables).
import fs from 'fs';
function open(base) {
  const host = new URL(base).hostname;
  const file = process.env.QA_DB || (process.env.FITLOG_DATA_DIR && `${process.env.FITLOG_DATA_DIR}/fitlog.sqlite`);
  if (!file || !fs.existsSync(file) || !['127.0.0.1', 'localhost'].includes(host)) return null;
  const { DatabaseSync } = await_import();
  const db = new DatabaseSync(file); db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;'); return db;
}
function await_import() { return process.getBuiltinModule('node:sqlite'); }
export function before(base) { const db = open(base); if (!db) return null; const m = db.prepare('SELECT COALESCE(MAX(id),0) m FROM users').get().m; db.close(); return m; }
export function after(base, sinceId) {
  if (sinceId == null) { console.log('[cleanup] skipped (set QA_DB or FITLOG_DATA_DIR, localhost BASE only)'); return 0; }
  const db = open(base); const ids = db.prepare("SELECT id FROM users WHERE id > ? AND role = 'guest'").all(sinceId).map((r) => r.id);
  for (const id of ids) { for (const t of ['user_gym_presets', 'user_gym_active_slot']) { try { db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(id); } catch {} } db.prepare('DELETE FROM users WHERE id = ?').run(id); }
  db.close(); console.log(`[cleanup] deleted ${ids.length} temp guest(s): ${ids.join(',') || '-'}`); return ids.length;
}
