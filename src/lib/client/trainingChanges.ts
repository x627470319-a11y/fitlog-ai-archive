"use client";

import { accountOwner } from "./accountOwner";

const changed = "fitlog:training-changed";

/** Send only an invalidation. Each tab reads records using its own authenticated request. */
export function notifyTrainingChange(owner: number | null) {
  if (!owner || owner !== accountOwner()) return;
  window.dispatchEvent(new Event(changed));
  try { localStorage.setItem(changed, `${owner}:${Math.random().toString(36).slice(2)}`); }
  catch { /* Same-tab updates still work with storage disabled. */ }
}

export function subscribeTrainingChanges(refresh: () => void) {
  let timer: number | undefined;
  const schedule = () => {
    if (timer !== undefined) return;
    timer = window.setTimeout(() => { timer = undefined; refresh(); }, 0);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === changed && Number(event.newValue?.split(":")[0]) === accountOwner()) schedule();
  };
  const onVisible = () => { if (document.visibilityState === "visible") schedule(); };
  const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) schedule(); };
  window.addEventListener(changed, schedule);
  window.addEventListener("ranji:account-owner", schedule);
  window.addEventListener("storage", onStorage);
  window.addEventListener("online", schedule);
  window.addEventListener("focus", onVisible);
  window.addEventListener("pageshow", onPageShow);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener(changed, schedule);
    window.removeEventListener("ranji:account-owner", schedule);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("online", schedule);
    window.removeEventListener("focus", onVisible);
    window.removeEventListener("pageshow", onPageShow);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
