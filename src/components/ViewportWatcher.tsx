"use client";

import { useEffect } from "react";

const EDITABLE = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]):not([type="file"]):not([type="date"]):not([type="color"]), textarea, [contenteditable="true"]';

/**
 * Mobile #1/#2/#10: keyboard- and webview-aware viewport.
 * - `--vvh` / `--vvt`: visual viewport height and offset, so sheets fit above the iOS keyboard
 *   (iOS/WKWebView, incl. WeChat iOS, does not resize the layout viewport).
 * - `html[data-kb="open"]` while a text field has focus on a touch device; CSS collapses
 *   sticky footers / big headers inside sheets then, so the field being edited stays visible.
 * - the focused field is re-centred once the keyboard has finished animating.
 */
export function ViewportWatcher() {
  useEffect(() => {
    const root = document.documentElement;
    const coarse = window.matchMedia("(hover: none) and (pointer: coarse)");
    const vv = window.visualViewport;
    let raf = 0;
    let settle = 0;

    const apply = () => {
      raf = 0;
      const height = vv ? vv.height : window.innerHeight;
      root.style.setProperty("--vvh", `${Math.round(height)}px`);
      root.style.setProperty("--vvt", `${Math.round(vv ? vv.offsetTop : 0)}px`);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
      const active = document.activeElement as HTMLElement | null;
      if (root.dataset.kb === "open" && active?.matches?.(EDITABLE)) {
        window.clearTimeout(settle);
        settle = window.setTimeout(() => active.scrollIntoView({ block: "center", behavior: "auto" }), 120);
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (!coarse.matches || !target?.matches?.(EDITABLE) || (target as HTMLInputElement).readOnly) return;
      root.dataset.kb = "open";
      schedule();
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active?.matches?.(EDITABLE)) delete root.dataset.kb;
      }, 60);
    };

    apply();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", onScroll);
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      window.clearTimeout(settle);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
