"use client";
// 一键加入场馆: works out which gym equipment a program needs, where autoPlace() would put the
// missing pieces, and (after the user confirms) writes the layout to the same browser storage the
// gym page uses, through the GymLayoutStore adapter below (localStorage today).
import { apiPath } from "@/lib/shared/basePath";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "@/features/gym/demo";
import { buildGymCatalog } from "@/features/gym/catalog";
import { gymAsset } from "@/features/gym/assets";
import { AISLE_CELLS, CELL, autoPlace, baseId, catalogMap, footprintCells, readStoredLayout, serializeLayout, type GymLayout, type LayoutItem } from "@/features/gym/layout";
import { gymStorageKey } from "@/features/gym/useGymLibrary";

export type GymContext = { catalog: GymEquipment[]; layout: GymLayout; userId: number; hadSaved: boolean; unreadable: boolean };

/**
 * Storage adapter for the user's gym layout. Today the gym page keeps layouts in browser
 * localStorage; when the server-side layout API lands (separate qa-fixes work), swap
 * `gymLayoutStore` for an implementation that calls it — nothing else here changes.
 */
export type GymLayoutStore = {
  /** Raw serialized layout (serializeLayout format) or null when the user never saved one. */
  read(userId: number): Promise<string | null>;
  write(userId: number, serialized: string): Promise<void>;
  /** Shown in the confirm sheet so users know the scope of the change. */
  scopeNote: string;
};
export const localGymLayoutStore: GymLayoutStore = {
  async read(userId) { return localStorage.getItem(gymStorageKey(userId)); },
  async write(userId, serialized) { localStorage.setItem(gymStorageKey(userId), serialized); },
  scopeNote: "场馆目前只保存在这台设备的浏览器里，换手机或电脑需要重新加入。"
};
export let gymLayoutStore: GymLayoutStore = localGymLayoutStore;
export function setGymLayoutStore(store: GymLayoutStore) { gymLayoutStore = store; }
export type GymNeed = { equipmentId: string; name: string; kind: string; exercises: string[]; status: "present" | "new" | "nospace"; where?: string; item?: LayoutItem };
export type GymImportPlan = { needs: GymNeed[]; before: GymLayout; after: GymLayout; links: Record<number, string>; unmatched: string[] };

export async function loadGymContext(): Promise<GymContext> {
  const [exRes, meRes] = await Promise.all([fetch(apiPath("/exercises")), fetch(apiPath("/auth/me"))]);
  if (!exRes.ok || !meRes.ok) throw new Error("场馆数据加载失败，请重试。");
  const [data, me] = await Promise.all([exRes.json(), meRes.json()]);
  if (!me.user?.id) throw new Error("请重新登录。");
  const catalog = buildGymCatalog(data.exercises as Exercise[]);
  const userId = me.user.id as number;
  const raw = await gymLayoutStore.read(userId);
  try {
    return { catalog, layout: readStoredLayout(raw, catalog, DEFAULT_EQUIPMENT).layout, userId, hadSaved: raw !== null, unreadable: false };
  } catch {
    return { catalog, layout: readStoredLayout(null, catalog, DEFAULT_EQUIPMENT).layout, userId, hadSaved: false, unreadable: true };
  }
}

function describe(item: LayoutItem, equipment: GymEquipment, layout: GymLayout) {
  const { w } = footprintCells(equipment, item.rot);
  const band = item.row < AISLE_CELLS.from ? "后排靠墙" : "前排";
  const fromEntrance = Math.max(0, (layout.length - (item.col + w)) * CELL);
  return fromEntrance < 1 ? `${band} · 入口旁` : `${band} · 距入口约 ${fromEntrance.toFixed(1).replace(/\.0$/, "")} 米`;
}

/** exercises: library exercise ids with display names. */
export function planGymImport(ctx: GymContext, exercises: { id: number | null; name: string }[]): GymImportPlan {
  const map = catalogMap(ctx.catalog);
  const placed = new Set(ctx.layout.items.map((item) => baseId(item.id)));
  const needs = new Map<string, GymNeed>();
  const links: Record<number, string> = {};
  const unmatched: string[] = [];
  for (const exercise of exercises) {
    if (exercise.id === null) { unmatched.push(exercise.name); continue; }
    const groups = ctx.catalog.filter((g) => g.actions.some((a) => a.id === String(exercise.id)));
    if (!groups.length) { unmatched.push(exercise.name); continue; }
    // Link to the main station; a bench is "also needed" for bench presses but is not the primary link.
    const primary = groups.find((g) => g.id !== "bench") ?? groups[0];
    links[exercise.id] = primary.id;
    for (const g of groups) {
      const need = needs.get(g.id) ?? { equipmentId: g.id, name: g.name, kind: gymAsset(g.kind).label, exercises: [], status: placed.has(g.id) ? "present" : "new" };
      if (!need.exercises.includes(exercise.name)) need.exercises.push(exercise.name);
      needs.set(g.id, need);
    }
  }
  const newIds = [...needs.values()].filter((n) => n.status === "new").map((n) => n.equipmentId);
  const after = autoPlace(newIds, ctx.layout, map);
  for (const need of needs.values()) {
    if (need.status !== "new") continue;
    const item = after.items.find((i) => i.id === need.equipmentId);
    const equipment = map.get(need.equipmentId);
    if (item && equipment) { need.item = item; need.where = describe(item, equipment, after); }
    else need.status = "nospace";
  }
  const order = { new: 0, nospace: 1, present: 2 } as const;
  return { needs: [...needs.values()].sort((a, b) => order[a.status] - order[b.status]), before: ctx.layout, after, links, unmatched: [...new Set(unmatched)] };
}

export async function applyGymImport(ctx: GymContext, plan: GymImportPlan) {
  await gymLayoutStore.write(ctx.userId, serializeLayout(plan.after));
}
