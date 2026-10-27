const CACHE_PREFIX = "fitlog:swr:v1:";
const DEFAULT_MAX_AGE_MS = 1000 * 60 * 60 * 12; // 12 hours

type CacheEnvelope<T> = {
  v: T;
  t: number;
};

const memoryCache = new Map<string, CacheEnvelope<unknown>>();
let isHydrated = false;

export function markSwrHydrated() {
  isHydrated = true;
}

export function readSwrCache<T>(key: string, maxAgeMs = DEFAULT_MAX_AGE_MS): T | null {
  if (typeof window === "undefined") {
    return null;
  }

  const fullKey = CACHE_PREFIX + key;
  const now = Date.now();

  const mem = memoryCache.get(fullKey) as CacheEnvelope<T> | undefined;
  if (mem && now - mem.t <= maxAgeMs) {
    return mem.v;
  }

  try {
    const raw = window.localStorage.getItem(fullKey);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.t !== "number" || now - parsed.t > maxAgeMs) {
      window.localStorage.removeItem(fullKey);
      return null;
    }
    memoryCache.set(fullKey, parsed);
    return parsed.v;
  } catch {
    return null;
  }
}

/**
 * Safe to call inside `useState(() => readSwrCacheInitial(...))`:
 * - Returns `fallback` during SSR and first hydration pass (preventing React hydration mismatch).
 * - Returns cached data synchronously on 0ms during client-side SPA navigation after hydration.
 */
export function readSwrCacheInitial<T>(key: string, fallback: T, maxAgeMs = DEFAULT_MAX_AGE_MS): T {
  if (!isHydrated || typeof window === "undefined") {
    return fallback;
  }
  const cached = readSwrCache<T>(key, maxAgeMs);
  return cached !== null ? cached : fallback;
}

export function hasSwrCacheInitial(key: string, maxAgeMs = DEFAULT_MAX_AGE_MS): boolean {
  if (!isHydrated || typeof window === "undefined") {
    return false;
  }
  return readSwrCache(key, maxAgeMs) !== null;
}

export function writeSwrCache<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    return;
  }

  const fullKey = CACHE_PREFIX + key;
  const envelope: CacheEnvelope<T> = { v: value, t: Date.now() };
  memoryCache.set(fullKey, envelope);

  try {
    window.localStorage.setItem(fullKey, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota errors
  }
}

export function invalidateSwrCache(keyPrefix: string): void {
  if (typeof window === "undefined") {
    return;
  }

  const targetPrefix = CACHE_PREFIX + keyPrefix;
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(targetPrefix)) {
      memoryCache.delete(key);
    }
  }

  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(targetPrefix)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAllSwrCache(): void {
  memoryCache.clear();
  if (typeof window === "undefined") {
    return;
  }
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}
