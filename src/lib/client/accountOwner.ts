"use client";

import { useSyncExternalStore } from "react";

const KEY = "ranji.verified-owner";
let owner: number | null | undefined;
export function accountOwner(): number | null {
  if (typeof window === "undefined") return null;
  if (owner === undefined) {
    try {
      const saved = sessionStorage.getItem(KEY);
      owner = saved && saved === localStorage.getItem(KEY) ? Number(saved) || null : null;
    } catch { owner = null; }
  }
  return owner ?? null;
}
function subscribeOwner(listener: () => void) {
  window.addEventListener("ranji:account-owner", listener);
  return () => window.removeEventListener("ranji:account-owner", listener);
}

export function useAccountOwner() {
  return useSyncExternalStore(subscribeOwner, accountOwner, () => null);
}

export function setAccountOwner(id: number | null) {
  const changed = accountOwner() !== id;
  owner = id;
  try {
    if (id) { sessionStorage.setItem(KEY, String(id)); localStorage.setItem(KEY, String(id)); }
    else { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); }
  } catch { /* unavailable storage: retain the verified identity in memory */ }
  if (changed) window.dispatchEvent(new Event("ranji:account-owner"));
}
export function invalidateOtherTabOwner(event: StorageEvent) {
  if (event.key !== KEY) return false;
  owner = null;
  try { sessionStorage.removeItem(KEY); } catch {}
  window.dispatchEvent(new Event("ranji:account-owner"));
  return true;
}
