"use client";
import { useLayoutEffect } from "react";

/** At enlarged text sizes, align title areas within each row without reserving unused lines in other rows. */
export function ProgramTitleAligner() {
  useLayoutEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      const titles = Array.from(document.querySelectorAll<HTMLElement>("[data-testid='program-card'] .pg-program-title"));
      const large = Number(document.documentElement.getAttribute("data-text-scale") || "100") > 100;
      for (const title of titles) title.style.removeProperty("grid-template-rows");
      if (!large) return;
      const rows: { grid: Element | null; top: number; titles: HTMLElement[] }[] = [];
      for (const title of titles) {
        const card = title.closest("article");
        if (!card) continue;
        const grid = card.parentElement;
        const top = card.getBoundingClientRect().top;
        let row = rows.find(r => r.grid === grid && Math.abs(r.top - top) < 2);
        if (!row) { row = { grid, top, titles: [] }; rows.push(row); }
        row.titles.push(title);
      }
      for (const row of rows) {
        if (row.titles.length < 2) continue;
        const max = Math.max(...row.titles.map(t => t.querySelector("h2")?.getBoundingClientRect().height ?? 0));
        if (max > 0) for (const title of row.titles) title.style.gridTemplateRows = Math.ceil(max * 100) / 100 + "px auto";
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true, characterData: true });
    mutations.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-scale"] });
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);
    sync();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return null;
}
