// Runs once when the Node server starts; keep native SQLite out of other runtimes.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { getDb } = await import("@/lib/server/db");
      const { ensureTrainingLogClientId } = await import("@/lib/server/offlineSync");
      ensureTrainingLogClientId(getDb());
    } catch (error) {
      console.error("[instrumentation] offline sync migration failed", error);
    }
  }
}
