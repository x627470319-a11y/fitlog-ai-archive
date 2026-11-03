// Runs once when the Node server starts: apply idempotent schema migrations (offline sync client_id).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { getDb } = await import("@/lib/server/db");
    const { ensureTrainingLogClientId } = await import("@/lib/server/offlineSync");
    ensureTrainingLogClientId(getDb());
  } catch (error) {
    console.error("[instrumentation] offline sync migration failed", error);
  }
}
