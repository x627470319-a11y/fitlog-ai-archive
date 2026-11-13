import { getDb } from "./db";
import { normalizeClientId } from "./offlineSync";

export type WorkoutSession = { id: number; client_id: string; date: string; duration_seconds: number; ended_at: string };
const initialized = new WeakSet<object>();
export function sessionDb() {
  const db = getDb();
  if (initialized.has(db)) return db;
  db.exec(`CREATE TABLE IF NOT EXISTS workout_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL, date TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL CHECK(duration_seconds BETWEEN 1 AND 14400),
    ended_at TEXT NOT NULL, UNIQUE(user_id, client_id)
  ); CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_date ON workout_sessions(user_id,date);`);
  initialized.add(db);
  return db;
}
export function saveWorkoutSession(userId: number, body: Record<string, unknown>) {
  const id = normalizeClientId(body.client_id);
  const date = String(body.date || "");
  const seconds = Number(body.duration_seconds);
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + "T12:00:00Z").toISOString().slice(0, 10) !== date || !Number.isInteger(seconds) || seconds < 1 || seconds > 14400) throw new Error("训练计时数据不正确，请重试。");
  const db = sessionDb();
  const result = db.prepare("INSERT INTO workout_sessions(user_id,client_id,date,duration_seconds,ended_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,client_id) DO NOTHING").run(userId,id,date,seconds,new Date().toISOString());
  return { session: db.prepare("SELECT id,client_id,date,duration_seconds,ended_at FROM workout_sessions WHERE user_id=? AND client_id=?").get(userId,id) as WorkoutSession, deduped: result.changes === 0 };
}
export function getWorkoutSessions(userId: number, start?: string, end?: string) {
  const db = sessionDb();
  return (start && end
    ? db.prepare("SELECT id,client_id,date,duration_seconds,ended_at FROM workout_sessions WHERE user_id=? AND date BETWEEN ? AND ? ORDER BY date DESC,id DESC").all(userId,start,end)
    : db.prepare("SELECT id,client_id,date,duration_seconds,ended_at FROM workout_sessions WHERE user_id=? ORDER BY date DESC,id DESC LIMIT 60").all(userId)) as WorkoutSession[];
}
