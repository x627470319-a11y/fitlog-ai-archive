"use client";

// Offline training queue (nov3). Every POST /api/training/logs gets a client_id; when the network is down
// the set is stored in IndexedDB, shown immediately (optimistic) and replayed later. The server dedupes by
// (user_id, client_id), so replaying the same entry any number of times stores it once.
import { apiPath } from "@/lib/shared/basePath";
import { lastNDays, validatedTimeZone } from "@/lib/shared/date";
import { notifyTrainingChange } from "./trainingChanges";
import { accountOwner, setAccountOwner, invalidateOtherTabOwner } from "./accountOwner";

export type QueuedLog = {
  client_id: string;
  owner_id?: number; // Old, unowned rows are retained but never replayed into an arbitrary account.
  kind?: "log" | "session";
  body: Record<string, unknown>;
  queued_at: string;
  attempts: number;
  last_error?: string;
};

export type SyncState = {
  online: boolean;
  pending: QueuedLog[];
  needsLogin: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
  legacyPending: number;
};

const DB = "ranji-offline";
const STORE = "training-queue";
const LOGS_URL = apiPath("/training/logs");
const SESSIONS_URL = apiPath("/training/sessions");
const LAST_SYNC_KEY = "ranji.offline.lastSync";

let state: SyncState = {
  online: typeof navigator === "undefined" ? true : navigator.onLine,
  pending: [],
  needsLogin: false,
  syncing: false,
  lastSyncAt: null,
  lastError: null,
  legacyPending: 0
};
const listeners = new Set<(s: SyncState) => void>();
function emit(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}
export function getSyncState() { return state; }
export function subscribeSync(fn: (s: SyncState) => void) {
  listeners.add(fn);
  fn(state);
  return () => { listeners.delete(fn); };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "client_id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error("idb blocked"));
    window.setTimeout(() => reject(new Error("idb open timeout")), 5000);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
    t.onerror = () => { db.close(); reject(t.error); };
    t.onabort = () => { db.close(); reject(t.error || new Error("idb aborted")); };
  });
}
async function listQueue(): Promise<QueuedLog[]> {
  const all = ((await tx("readonly", (s) => s.getAll())) as QueuedLog[] | undefined) || [];
  return all.sort((a, b) => a.queued_at.localeCompare(b.queued_at));
}
async function ownedQueue() { const id = accountOwner(); return (await listQueue()).filter(q => id !== null && q.owner_id === id); }
async function refreshPending() {
  const all = await listQueue().catch(() => []);
  emit({ pending: all.filter(q => accountOwner() !== null && q.owner_id === accountOwner()), legacyPending: all.filter(q => !q.owner_id).length });
}

export function newClientId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/** Optimistic row shown until the server copy arrives. Negative id = not stored yet. */
function optimisticLog(q: QueuedLog) {
  const b = q.body;
  return {
    id: -Math.abs(hash(q.client_id)),
    date: String(b.date || ""),
    training_type: b.training_type || "力量训练",
    muscle_group: b.muscle_group || "全身",
    exercise_name: String(b.exercise_name || ""),
    sets: Number(b.sets) || 0,
    reps: Number(b.reps) || 0,
    weight_kg: Number(b.weight_kg) || 0,
    duration_minutes: Number(b.duration_minutes) || 0,
    note: [typeof b.note === "string" ? b.note : "", "待同步"].filter(Boolean).join(" · "),
    created_at: q.queued_at,
    client_id: q.client_id,
    pending_sync: true
  };
}
type SessionRow = { date: string; client_id: string; duration_seconds: number };

function mergeSessions(saved: SessionRow[], pending: QueuedLog[], include: (date: string) => boolean) {
  const ids = new Set(saved.map(s => s.client_id));
  const extra = pending
    .filter(q => q.kind === "session" && include(String(q.body.date)) && !ids.has(q.client_id))
    .map(q => ({
      client_id: q.client_id, date: String(q.body.date), duration_seconds: Number(q.body.duration_seconds),
      ended_at: q.queued_at, pending_sync: true
    }));
  return [...extra, ...saved].sort((a, b) => b.date.localeCompare(a.date));
}

function hash(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h || 1; }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "X-Ranji-Offline": "1" } });
}

let origFetch: typeof fetch | null = null;
let installed = false;

function requestUrl(input: RequestInfo | URL) {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try { const u = new URL(raw, location.href); return u.origin === location.origin ? u : null; } catch { return null; }
}

/** Wrap window.fetch once: POST /training/logs → id + queue on network failure; GET → merge pending rows. */
export function installOfflineFetch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  origFetch = window.fetch.bind(window);
  const base = origFetch;
  let authEpoch = 0;
  window.addEventListener("storage", (event) => {
    if (!invalidateOtherTabOwner(event)) return;
    authEpoch++; // An old in-flight /me must not restore a signed-out or superseded account.
    if (event.newValue) void window.fetch(apiPath("/auth/me"), { cache: "no-store" }).catch(() => null);
  });
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = requestUrl(input);
    const path = url?.pathname ?? "";
    if ([apiPath("/auth/me"), apiPath("/auth/login"), apiPath("/auth/guest"), apiPath("/auth/logout")].includes(path)) {
      const epoch = ++authEpoch;
      const response = await base(input, init);
      const data = await response.clone().json().catch(() => null);
      if (epoch === authEpoch) {
        if (response.ok && data?.user?.id) setAccountOwner(Number(data.user.id));
        else if (response.status === 401 || (response.ok && (path.endsWith("/logout") || path.endsWith("/me")))) setAccountOwner(null);
      }
      return response;
    }
    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method === "GET" && (path === apiPath("/training/templates") || path === apiPath("/dashboard"))) {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      const owner = accountOwner();
      if (owner) headers.set("X-Fitlog-Owner", String(owner));
      return base(input, { ...init, headers, cache: "no-store" });
    }
    if (method === "DELETE" && (path.startsWith(LOGS_URL + "/") || path.startsWith(apiPath("/training/templates/")))) {
      const owner = accountOwner();
      if (!owner) return json({ error: "请联网确认当前账号后再删除。" }, 401);
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      headers.set("X-Fitlog-Owner", String(owner));
      const response = await base(input, { ...init, headers });
      if (response.ok) notifyTrainingChange(owner);
      return response;
    }
    if (path !== LOGS_URL && path !== SESSIONS_URL) return base(input, init);
    if (method === "POST" && typeof init?.body === "string") {
      let body: Record<string, unknown>;
      try { body = JSON.parse(init.body); } catch { return base(input, init); }
      const ownerId = accountOwner();
      if (!ownerId) return json({ error: "请联网确认当前账号后再记录训练。" }, 401);
      if (!body.client_id) body.client_id = newClientId();
      // Offline rows must carry their own (local) date: the server would otherwise stamp the sync day.
      if (!body.date) { const d = new Date(); body.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
      const headers = new Headers(init.headers); headers.set("X-Fitlog-Owner", String(ownerId));
      const send = { ...init, headers, body: JSON.stringify(body) };
      if (navigator.onLine !== false) {
        try {
          const res = await base(input, send);
          if (res.ok) notifyTrainingChange(ownerId);
          if (res.status < 500) return res; // Report validation/auth failures without queueing them.
        } catch { /* network down → queue */ }
      }
      const q: QueuedLog = { client_id: String(body.client_id), owner_id: ownerId, kind: path === SESSIONS_URL ? "session" : "log", body, queued_at: new Date().toISOString(), attempts: 0 };
      await tx("readwrite", (s) => s.put(q));
      await refreshPending();
      notifyTrainingChange(ownerId);
      return json({ log: optimisticLog(q), session: { ...body, pending_sync: true }, queued: true }, 201);
    }
    if (method === "GET") {
      const owner = accountOwner();
      const month = url?.searchParams.get("month");
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (owner) headers.set("X-Fitlog-Owner", String(owner));
      let res: Response;
      try { res = await base(input, { ...init, headers, cache: "no-store" }); } catch (error) {
        if (init?.signal?.aborted || (input instanceof Request && input.signal.aborted)) throw error;
        const pending = (await ownedQueue()).filter(q => q.owner_id === owner);
        if (accountOwner() !== owner) return json({ error: "账号已切换，请重新加载记录。" }, 409);
        const logs = pending.filter(q => q.kind !== "session").map(optimisticLog).reverse().sort((a, b) => b.date.localeCompare(a.date));
        const sessions = mergeSessions([], pending, date => !month || date.startsWith(month + "-"));
        if (month) return json({ user_id: owner, logs: logs.filter(l => l.date.startsWith(month + "-")), sessions, offline: true });
        const days = lastNDays(7, validatedTimeZone(url?.searchParams.get("timeZone")));
        return json({
          user_id: owner, logs, sessions, week_start: days[0], week_end: days[6], offline: true,
          week_logs: logs.filter(l => days.includes(l.date)),
          week_sessions: sessions.filter(s => days.includes(String(s.date)))
        });
      }
      const data = await res.clone().json().catch(() => null);
      const cached = res.headers.get("X-Fitlog-Cached") === "1";
      if (cached && (!owner || data?.user_id !== owner || accountOwner() !== owner)) {
        return json({ error: "请联网确认当前账号后再查看记录。" }, 401);
      }
      // The response identity, rather than stale UI state, decides which rows may be merged.
      const pending = (await ownedQueue().catch(() => [] as QueuedLog[])).filter(q => q.owner_id === data?.user_id);
      const currentOwner = accountOwner();
      if (data?.user_id !== currentOwner && (owner !== currentOwner || (currentOwner && data?.user_id))) {
        return json({ error: "账号已切换，请重新加载记录。" }, 409);
      }
      if (!res.ok || (!pending.length && !cached)) return res;
      if (!data || !Array.isArray(data.logs)) return res;
      const known = new Set(data.logs.map((l: { client_id?: string }) => l.client_id).filter(Boolean));
      const extra = pending.filter((q) => q.kind !== "session" && !known.has(q.client_id)).map(optimisticLog).reverse();
      const logs = [...extra, ...data.logs].sort((a, b) => b.date.localeCompare(a.date));
      const offline = cached ? { offline: true, cached: true } : {};
      const sessions = mergeSessions(data.sessions || [], pending, date => !month || date.startsWith(month + "-"));
      if (month) {
        // Older workers cached actions alone. An empty day in those snapshots may still contain a saved timer.
        const snapshot = cached ? { offline: true, cached: Array.isArray(data.sessions) } : {};
        return json({ ...data, ...snapshot, logs: logs.filter(l => l.date.startsWith(month + "-")), sessions });
      }
      const weekKnown = new Set((data.week_logs || []).map((l: {client_id?: string}) => l.client_id));
      const weekExtra = pending.filter(q => q.kind !== "session" && !weekKnown.has(q.client_id) && String(q.body.date) >= data.week_start && String(q.body.date) <= data.week_end).map(optimisticLog);
      const weekSessions = mergeSessions(data.week_sessions || [], pending, date => date >= data.week_start && date <= data.week_end);
      return json({ ...data, ...offline, logs, week_logs: [...weekExtra, ...(data.week_logs || [])], sessions, week_sessions: weekSessions });
    }
    return base(input, init);
  };
}

// A request started while the link is half-up can hang for minutes; never let it block later replays.
function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortController === "undefined") return undefined;
  const c = new AbortController();
  window.setTimeout(() => c.abort(), ms);
  return c.signal;
}

let replaying: Promise<void> | null = null;
let replayStarted = 0;
let replayToken = 0;
/** Replay the queue in order. 401 → keep everything and ask for login. Network error → retry later. */
export function replayQueue(): Promise<void> {
  if (replaying && Date.now() - replayStarted < 30_000) return replaying;
  replayStarted = Date.now();
  const token = ++replayToken;
  const run = (async () => {
    const ownerId = accountOwner();
    const queue = await ownedQueue().catch(() => []);
    if (!queue.length || navigator.onLine === false) { await refreshPending(); return; }
    emit({ syncing: true });
    const send = origFetch || fetch;
    let synced = 0;
    try {
    const auth = await send(apiPath("/auth/me"), { cache: "no-store", signal: timeoutSignal(10_000) });
    const identity = await auth.json().catch(() => null);
    if (!auth.ok || identity?.user?.id !== ownerId) { emit({ needsLogin: true, lastError: "请切回记录所属账号后同步" }); return; }
    for (const q of queue) {
        if (accountOwner() !== ownerId) break;
        let res: Response;
        try {
          res = await send(q.kind === "session" ? SESSIONS_URL : LOGS_URL, { method: "POST", headers: { "Content-Type": "application/json", "X-Fitlog-Owner": String(ownerId) }, body: JSON.stringify(q.body), signal: timeoutSignal(10_000) });
        } catch {
          emit({ lastError: "网络不稳定，稍后自动重试" });
          break;
        }
        if (res.status === 401 || res.status === 409) { emit({ needsLogin: true, lastError: "请切回记录所属账号后同步" }); break; }
        if (res.ok) {
          await tx("readwrite", (s) => s.delete(q.client_id));
          synced++;
          continue;
        }
        const data = await res.json().catch(() => ({}));
        const msg = (data && data.error) || `同步失败（${res.status}）`;
        if (res.status >= 400 && res.status < 500) {
          // Rejected by validation: retrying won't help. Keep it visible in 「我的」 with the reason.
          await tx("readwrite", (s) => s.put({ ...q, attempts: q.attempts + 1, last_error: msg }));
          continue;
        }
        await tx("readwrite", (s) => s.put({ ...q, attempts: q.attempts + 1, last_error: msg }));
        emit({ lastError: msg });
        break;
      }
      if (synced) {
        const at = new Date().toISOString();
        try { localStorage.setItem(LAST_SYNC_KEY, at); } catch {}
        emit({ lastSyncAt: at, needsLogin: false, lastError: null });
        notifyTrainingChange(ownerId);
        window.dispatchEvent(new CustomEvent("ranji:offline-synced", { detail: { synced } }));
      }
    } catch { emit({ lastError: "网络不稳定，稍后自动重试" }); } finally {
      await refreshPending();
      emit({ syncing: false });
      if (token === replayToken) replaying = null;
    }
  })();
  replaying = run.finally(() => { if (token === replayToken) replaying = null; });
  return replaying;
}

export async function discardQueued(clientId: string) {
  const owner = accountOwner();
  if (!(await ownedQueue()).some(q => q.client_id === clientId && q.owner_id === owner)) return;
  await tx("readwrite", (s) => s.delete(clientId));
  await refreshPending();
  notifyTrainingChange(owner);
}

let started = false;
export function startOfflineSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  installOfflineFetch();
  window.addEventListener("ranji:account-owner", () => { void refreshPending().then(() => replayQueue()); });
  void window.fetch(apiPath("/auth/me"), { cache: "no-store" }).catch(() => null);
  try { emit({ lastSyncAt: localStorage.getItem(LAST_SYNC_KEY) }); } catch {}
  // Right after "online" the first request can still fail (radio/VPN waking up): retry with short backoff.
  const onOnline = () => {
    emit({ online: true });
    replaying = null; // a run started just before the switch may be stuck on a dead request
    [0, 1500, 5000, 12000].forEach((ms) => window.setTimeout(() => { if (state.pending.length) void replayQueue(); }, ms));
  };
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", () => emit({ online: false }));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void replayQueue(); });
  window.setInterval(() => { if (state.pending.length) void replayQueue(); }, 30_000);
  void refreshPending().then(() => replayQueue());
}
