/* 燃记 FitLog service worker (hand-written, no build step).
 * Scope = basePath (e.g. /fitlog/). Version comes from ?v= on the registration URL (build stamp),
 * so each deploy installs a new worker; skipWaiting + clients.claim make it take over right away. */
const SCOPE = new URL(self.registration.scope).pathname.replace(/\/$/, ""); // "/fitlog" or ""
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const SHELL = `ranji-shell-${VERSION}`;   // offline page + icons, versioned
const PAGES = `ranji-pages-${VERSION}`;   // visited HTML, versioned (HTML references hashed chunks)
const STATIC = "ranji-static";            // /_next/static/* is content-hashed: safe across versions
const API = "ranji-api";                  // stale-while-revalidate JSON (cleared on login/logout)
const TRAINING = "ranji-training-v1";      // private snapshots keyed by verified account and exact query
let trainingVersion = 0;
const MEDIA = "ranji-media";              // exercise demos, cache-first + LRU
const MEDIA_MAX_BYTES = 150 * 1024 * 1024;
const MEDIA_MAX_ENTRY = 40 * 1024 * 1024;
const STATIC_MAX_ENTRIES = 400;
const OFFLINE_URL = `${SCOPE}/offline.html`;

const p = (s) => `${SCOPE}${s}`;
const SHELL_URLS = [OFFLINE_URL, p("/brand/icon-192.png"), p("/brand/ranji-icon.svg")];

// Never cached: auth, admin, uploads/AI, and every other per-user endpoint not listed in SWR_API.
const NEVER = [/^\/api\/auth\//, /^\/api\/coach-media(\/|$)/, /^\/api\/admin/, /^\/admin/, /^\/login/, /^\/register/, /^\/setup/, /^\/reset-password/, /^\/forgot-password/, /^\/upgrade/];
const SWR_API = [/^\/api\/programs(\/|$)/, /^\/api\/exercises(\/|$)/];
// The user's own logs must be fresh online (offline sets replay into them): network first, cache fallback.
const NF_API = [/^\/api\/programs\/access$/, /^\/api\/settings$/];
const OWNER_READS = new Set(["/api/training/logs", "/api/training/templates", "/api/dashboard", "/api/programs/mine"]);
const MEDIA_RE = /^\/(exercise-media|exercise-demos|gym-assets|food-media)\//;
const STATIC_RE = /^\/(_next\/static|brand|fonts)\//;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, PAGES, STATIC, API, TRAINING, MEDIA]);
    for (const k of await caches.keys()) if (k.startsWith("ranji-") && !keep.has(k)) await caches.delete(k);
    // Coach real-person clips are gated per user now (/api/coach-media/*). Older builds cached the
    // former public copies (/exercise-media/coach-a/*) in the shared media cache; drop them so a device
    // that cached them as an invited user never replays them for a regular user.
    try {
      const mediaCache = await caches.open(MEDIA);
      for (const req of await mediaCache.keys()) {
        if (new URL(req.url).pathname.slice(SCOPE.length).startsWith("/exercise-media/coach-a/")) await mediaCache.delete(req);
      }
    } catch { /* cache unavailable */ }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "ranji:clear-user-cache") event.waitUntil(clearUserCaches());
});

async function clearUserCaches() {
  trainingVersion++;
  await caches.delete(TRAINING);
  await caches.delete(API);
  await caches.delete(PAGES);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(`${SCOPE}/`) && url.pathname !== SCOPE) return;
  const path = url.pathname.slice(SCOPE.length) || "/";

  if (req.method !== "GET") {
    // Login / logout / account switch: drop per-user caches so the next user never sees them.
    if (/^\/api\/auth\//.test(path)) event.waitUntil(clearUserCaches());
    if ((req.method === "POST" && (path === "/api/training/logs" || path === "/api/training/sessions")) ||
        (req.method === "DELETE" && /^\/api\/training\/(logs|templates)\/\d+$/.test(path)) ||
        /^\/api\/programs\/mine(?:\/|$)/.test(path)) {
      event.respondWith(writeTraining(req, path));
    }
    return;
  }
  if (path === "/sw.js" || NEVER.some((r) => r.test(path))) return;

  if (req.mode === "navigate") return event.respondWith(navigate(req));
  if (MEDIA_RE.test(path)) return event.respondWith(media(event, req));
  if (STATIC_RE.test(path) || path === "/offline.html" || /\.(ico|png|svg|webmanifest)$/.test(path)) return event.respondWith(cacheFirst(req, STATIC));
  if (OWNER_READS.has(path)) return event.respondWith(readAccountData(req));
  if (path.startsWith("/api/programs/mine/")) return; // Personal details are network-only.
  if (path.startsWith("/api/")) {
    if (NF_API.some((r) => r.test(path))) return event.respondWith(networkFirst(req, API));
    if (SWR_API.some((r) => r.test(path))) return event.respondWith(swr(event, req));
    return; // other API calls: network only
  }
  // RSC payloads for client-side navigation (?_rsc=): network first, fallback to cache.
  if (url.searchParams.has("_rsc") || req.headers.get("RSC") === "1") return event.respondWith(networkFirst(req, PAGES));
});

async function navigate(req) {
  try {
    const res = await fetch(req);
    if (!res.ok || res.type !== "basic") return res;
    const finalPath = new URL(res.url).pathname.slice(SCOPE.length);
    if (NEVER.some((r) => r.test(finalPath))) return res; // redirected to /login etc.: don't cache
    // A redirected response can't be replayed for a navigation; store a plain copy under both URLs.
    const plain = new Response(await res.clone().blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
    const cache = await caches.open(PAGES);
    await cache.put(stripRsc(req.url), plain.clone());
    if (res.redirected) await cache.put(stripRsc(res.url), plain.clone());
    return res;
  } catch {
    const cached = await caches.match(stripRsc(req.url), { cacheName: PAGES, ignoreSearch: true });
    if (cached) return cached;
    return (await caches.match(OFFLINE_URL)) || new Response("网络未连接", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

function stripRsc(u) { const x = new URL(u); x.searchParams.delete("_rsc"); return x.href; }

async function readAccountData(req) {
  const owner = req.headers.get("X-Fitlog-Owner");
  if (!owner) return fetch(req, { cache: "no-store" });
  const key = new URL(req.url);
  key.searchParams.set("__fitlog_owner", owner);
  const version = trainingVersion;
  let response;
  try { response = await fetch(req, { cache: "no-store" }); }
  catch (error) {
    const hit = await caches.match(key.href, { cacheName: TRAINING });
    if (!hit || hit.headers.get("X-Fitlog-Owner") !== owner || version !== trainingVersion) throw error;
    const headers = new Headers(hit.headers);
    headers.set("X-Fitlog-Cached", "1");
    return new Response(hit.body, { headers });
  }
  if (response.ok && response.headers.get("X-Fitlog-Owner") === owner) {
    const cache = await caches.open(TRAINING).catch(() => null);
    if (cache && version === trainingVersion) await cache.put(key.href, response.clone()).catch(() => {});
  }
  return response;
}

async function writeTraining(req, path) {
  const response = await fetch(req);
  if (!response.ok) return response;
  trainingVersion++;
  const owner = req.headers.get("X-Fitlog-Owner");
  const change = await response.clone().json().catch(() => null);
  const date = change?.log?.date || change?.session?.date || change?.date;
  const month = typeof date === "string" ? date.slice(0, 7) : null;
  const isProgram = path.startsWith("/api/programs/mine");
  const isTemplate = path.startsWith("/api/training/templates/");
  const cache = await caches.open(TRAINING).catch(() => null);
  if (cache) {
    const keys = await cache.keys().catch(() => []);
    await Promise.all(keys.map(key => {
      const url = new URL(key.url);
      const params = url.searchParams;
      const entry = url.pathname.slice(SCOPE.length);
      if (isProgram !== (entry === "/api/programs/mine")) return;
      if (isTemplate && entry !== "/api/training/templates") return;
      if (owner && params.get("__fitlog_owner") !== owner) return;
      if (month && params.has("month") && params.get("month") !== month) return;
      return cache.delete(key).catch(() => {});
    }));
  }
  return response;
}

async function networkFirst(req, name) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(name)).put(req, res.clone());
    return res;
  } catch {
    const hit = await caches.match(req, { cacheName: name });
    if (hit) return hit;
    throw new TypeError("offline");
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200) {
    await cache.put(req, res.clone());
    trimEntries(cache, STATIC_MAX_ENTRIES);
  }
  return res;
}

async function trimEntries(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]); // keys() is insertion order
}

async function swr(event, req) {
  const cache = await caches.open(API);
  const hit = await cache.match(req);
  const update = fetch(req).then(async (res) => {
    if (res.ok && res.status === 200) await cache.put(req, res.clone());
    else if (res.status === 401) await cache.delete(req);
    return res;
  });
  if (hit) {
    event.waitUntil(update.catch(() => null));
    return hit;
  }
  return update;
}

/* ---- media: cache-first, LRU by last access, Range-aware ---- */
// LRU bookkeeping lives in IndexedDB: {url, size, at}.
function metaDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("ranji-sw-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("entries", { keyPath: "url" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function metaTx(mode, fn) {
  const db = await metaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("entries", mode);
    const out = fn(tx.objectStore("entries"));
    tx.oncomplete = () => resolve(out && "result" in out ? out.result : undefined);
    tx.onerror = () => reject(tx.error);
  });
}
const touch = (url, size) => metaTx("readwrite", (s) => s.put({ url, size, at: Date.now() })).catch(() => null);

async function evictMedia() {
  const all = (await metaTx("readonly", (s) => s.getAll())) || [];
  let total = all.reduce((n, e) => n + (e.size || 0), 0);
  if (total <= MEDIA_MAX_BYTES) return;
  const cache = await caches.open(MEDIA);
  all.sort((a, b) => a.at - b.at);
  for (const e of all) {
    if (total <= MEDIA_MAX_BYTES) break;
    await cache.delete(e.url);
    await metaTx("readwrite", (s) => s.delete(e.url));
    total -= e.size || 0;
  }
}

function keyOf(req) { const u = new URL(req.url); return u.origin + u.pathname + u.search; }

async function media(event, req) {
  const cache = await caches.open(MEDIA);
  const key = keyOf(req);
  const range = req.headers.get("Range");
  const hit = await cache.match(key);
  if (hit) {
    event.waitUntil(touch(key, Number(hit.headers.get("X-Ranji-Size")) || 0));
    return range ? sliceRange(hit, range) : hit;
  }
  if (range) {
    // Metadata probes and off-screen players also issue Range requests. Never turn
    // those tiny reads into a second full-video download: it competes with the
    // visible player/page, especially after a media-version cache miss. Existing
    // complete cached videos remain Range-capable; uncached ranges stream online.
    return fetch(req);
  }
  const res = await fetch(req);
  if (res.status === 200) event.waitUntil(storeMedia(cache, key, res.clone()).catch(() => null));
  return res;
}

async function storeMedia(cache, key, res) {
  const len = Number(res.headers.get("Content-Length")) || 0;
  if (len > MEDIA_MAX_ENTRY) return;
  const blob = await res.blob();
  if (blob.size > MEDIA_MAX_ENTRY) return;
  const headers = new Headers(res.headers);
  headers.set("X-Ranji-Size", String(blob.size));
  headers.set("Content-Length", String(blob.size));
  headers.set("Accept-Ranges", "bytes");
  await cache.put(key, new Response(blob, { status: 200, statusText: "OK", headers }));
  await touch(key, blob.size);
  await evictMedia();
}

async function sliceRange(full, range) {
  const blob = await full.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if (!m) return new Response(blob, { status: 200, headers: full.headers });
  let start = m[1] === "" ? Math.max(0, blob.size - Number(m[2])) : Number(m[1]);
  let end = m[1] !== "" && m[2] !== "" ? Number(m[2]) : blob.size - 1;
  end = Math.min(end, blob.size - 1);
  if (start > end || start >= blob.size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
  }
  const headers = new Headers(full.headers);
  headers.set("Content-Range", `bytes ${start}-${end}/${blob.size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(blob.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers });
}
