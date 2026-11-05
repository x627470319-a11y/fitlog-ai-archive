"use client";
import { useEffect } from "react";

/** Marks every horizontally scrollable strip with data-hfade="l r" so align.css fades the
 *  edge that has more content (DESIGN-SPEC §对齐: scroll strips must hint truncation). */
export function HScrollFade() {
  useEffect(() => {
    let raf = 0;
    const mark = () => {
      raf = 0;
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        if (el.scrollWidth <= el.clientWidth + 2) { if (el.dataset.hfade !== undefined) delete el.dataset.hfade; continue; }
        const ox = getComputedStyle(el).overflowX;
        if (ox !== "auto" && ox !== "scroll") continue;
        if (el.closest("pre,canvas,[data-hfade-skip]")) continue;
        const f = [el.scrollLeft > 2 ? "l" : "", el.scrollLeft + el.clientWidth < el.scrollWidth - 2 ? "r" : ""].filter(Boolean).join(" ");
        if (f) el.dataset.hfade = f; else delete el.dataset.hfade;
      }
    };
    const q = () => { if (!raf) raf = requestAnimationFrame(mark); };
    q();
    const mo = new MutationObserver(q);
    // documentElement (not body): font-scale <style> lands in <head>; class/style flips resize strips too.
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "open", "aria-expanded", "data-text-scale"] });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(q) : null;
    ro?.observe(document.body);
    document.fonts?.ready.then(q).catch(() => {});
    addEventListener("scroll", q, true);
    addEventListener("resize", q);
    return () => { mo.disconnect(); ro?.disconnect(); removeEventListener("scroll", q, true); removeEventListener("resize", q); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
