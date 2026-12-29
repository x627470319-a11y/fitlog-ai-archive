"use client";
import { useEffect, useRef, useState } from "react";

export function useUnsavedChanges(dirty: boolean) {
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const bypass = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { if (!bypass.current) { event.preventDefault(); event.returnValue = ""; } };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const next = new URL(anchor.href, location.href);
      if (next.href === location.href || (next.pathname === location.pathname && next.search === location.search && next.hash)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      setPendingHref(next.href);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", onClick, true); };
  }, [dirty]);
  return { pendingHref, cancelLeave: () => setPendingHref(null), allowLeave: () => { bypass.current = true; } };
}
