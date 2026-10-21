"use client";

import { useEffect, useRef } from "react";

/**
 * Mobile #8: dialogs and bottom sheets push one history entry while they are open, so the
 * Android back key, WeChat's 返回 and the iOS edge swipe close the sheet instead of leaving
 * the page. Closing the sheet by hand pops that entry again.
 *
 * One module-level stack keeps nested sheets and quick close→open sequences consistent:
 * - a manual close calls history.back() and swallows the popstate it causes;
 * - a sheet that opens while such a back() is still in flight waits for it before pushing;
 * - a real back pops every sheet above the entry we land on.
 * The existing history.state is copied so Next's app router still recognises the entry.
 */
type Entry = { id: string; close: () => void; pushed: boolean };

const stack: Entry[] = [];
const waiting: Entry[] = [];
let pendingBacks = 0;
let listening = false;
let seq = 0;

function push(entry: Entry) {
  window.history.pushState({ ...(window.history.state ?? {}), __fitlogSheet: entry.id }, "");
  entry.pushed = true;
  stack.push(entry);
}

function onPopState() {
  if (pendingBacks > 0) {
    pendingBacks -= 1;
    if (pendingBacks === 0) waiting.splice(0).forEach(push);
    return;
  }
  const current = (window.history.state as { __fitlogSheet?: string } | null)?.__fitlogSheet;
  while (stack.length && stack[stack.length - 1].id !== current) {
    stack.pop()!.close();
  }
}

export function openSheet(close: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  if (!listening) {
    window.addEventListener("popstate", onPopState);
    listening = true;
  }
  const entry: Entry = { id: `s${Date.now().toString(36)}${(seq += 1)}`, close, pushed: false };
  if (pendingBacks > 0) waiting.push(entry);
  else push(entry);

  return () => {
    const queued = waiting.indexOf(entry);
    if (queued >= 0) {
      waiting.splice(queued, 1);
      return;
    }
    const index = stack.indexOf(entry);
    if (index < 0) return; // already closed by a real back
    stack.splice(index, 1);
    const current = (window.history.state as { __fitlogSheet?: string } | null)?.__fitlogSheet;
    // Only rewind when we are still on our own entry (not after a Link navigated away).
    if (current === entry.id) {
      pendingBacks += 1;
      window.history.back();
    }
  };
}

/** Close `onClose` on browser/WeChat back while `open` is true. */
export function useBackToClose(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    return openSheet(() => closeRef.current());
  }, [open]);
}
