import type Database from "better-sqlite3";

// Offline sync (nov3): training logs recorded offline carry a client-generated id so replays are idempotent.
// Idempotent migration: safe to run on every startup and before every write.
const migrated = new WeakSet<Database.Database>();

export function ensureTrainingLogClientId(db: Database.Database) {
  if (migrated.has(db)) return;
  const cols = db.prepare("PRAGMA table_info(training_logs)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "client_id")) {
    db.exec("ALTER TABLE training_logs ADD COLUMN client_id TEXT");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_training_logs_user_client ON training_logs(user_id, client_id) WHERE client_id IS NOT NULL"
  );
  migrated.add(db);
}

export function normalizeClientId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : null;
}
