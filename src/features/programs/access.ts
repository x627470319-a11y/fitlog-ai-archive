import { useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCache, writeSwrCache } from "@/lib/client/swrCache";

export type ProgramsAccessInfo = {
  enabled: boolean;
  canViewCoachRealVideo: boolean;
};

let cachedInfo: ProgramsAccessInfo | null = null;
let pendingPromise: Promise<ProgramsAccessInfo> | null = null;
const listeners = new Set<(info: ProgramsAccessInfo) => void>();

export function getProgramsAccessSnapshot(): ProgramsAccessInfo {
  return cachedInfo ?? { enabled: false, canViewCoachRealVideo: false };
}

export function fetchProgramsAccessInfo(force = false): Promise<ProgramsAccessInfo> {
  if (!force && cachedInfo) return Promise.resolve(cachedInfo);
  if (!force) {
    const swrAccess = readSwrCache<ProgramsAccessInfo>("programs:access");
    if (swrAccess) {
      cachedInfo = swrAccess;
      return Promise.resolve(swrAccess);
    }
  }
  if (!force && pendingPromise) return pendingPromise;

  pendingPromise = fetch(apiPath("/programs/access"))
    .then(async (r) => {
      if (!r.ok) {
        return { enabled: false, canViewCoachRealVideo: false };
      }
      const data = await r.json().catch(() => ({}));
      return {
        enabled: true,
        canViewCoachRealVideo: Boolean(data?.canViewCoachRealVideo)
      };
    })
    .catch(() => ({ enabled: false, canViewCoachRealVideo: false }))
    .then((info) => {
      cachedInfo = info;
      writeSwrCache("programs:access", info);
      pendingPromise = null;
      for (const l of listeners) l(info);
      return info;
    });

  return pendingPromise;
}

/** Shared client check for whether the signed-in user can use training programs. */
export function checkProgramsAccess(): Promise<boolean> {
  return fetchProgramsAccessInfo().then((info) => info.enabled);
}

/** React hook returning { enabled, canViewCoachRealVideo, loaded } for the current user session. */
export function useCoachVideoAccess(): ProgramsAccessInfo & { loaded: boolean } {
  const [state, setState] = useState<ProgramsAccessInfo & { loaded: boolean }>(() =>
    cachedInfo
      ? { ...cachedInfo, loaded: true }
      : { enabled: true, canViewCoachRealVideo: false, loaded: false }
  );

  useEffect(() => {
    let active = true;
    const onUpdate = (info: ProgramsAccessInfo) => {
      if (active) setState({ ...info, loaded: true });
    };
    listeners.add(onUpdate);
    fetchProgramsAccessInfo().then(onUpdate);
    return () => {
      active = false;
      listeners.delete(onUpdate);
    };
  }, []);

  return state;
}

export function clearProgramsAccessCache() {
  cachedInfo = null;
  pendingPromise = null;
}
