"use client";
// 一键加入场馆: works out which gym equipment a program needs, where autoPlace() would put the
// missing pieces, and (after the user confirms) saves the layout to the user's account through the
// same server API the gym page uses (GET/PUT /api/gym/layout), via the GymLayoutStore adapter below.
import { apiPath } from "@/lib/shared/basePath";
import type { Exercise } from "@/lib/shared/types";
import { DEFAULT_EQUIPMENT, type GymEquipment } from "@/features/gym/demo";
import { buildGymCatalog } from "@/features/gym/catalog";
import { gymAsset } from "@/features/gym/assets";
import { AISLE_CELLS, CELL, MIN_LENGTH_CELLS, autoPlace, baseId, catalogMap, footprintCells, readStoredLayout, serializeLayout, type GymLayout, type LayoutItem } from "@/features/gym/layout";
import { gymStorageKey } from "@/features/gym/useGymLibrary";
import { GYM_LAYOUT_MAX_ITEMS, GYM_LAYOUT_MAX_JSON_BYTES } from "@/lib/shared/gymLayoutLimits";

export type GymContext = { catalog: GymEquipment[]; layout: GymLayout; userId: number; hadSaved: boolean; unreadable: boolean };

/** Storage adapter for the user's gym layout (kept as an adapter so tests can swap it). */
export type GymLayoutStore = {
  /** Raw serialized layout (serializeLayout format) or null when the user never saved one. */
  read(userId: number): Promise<string | null>;
  write(userId: number, serialized: string): Promise<void>;
  /** Shown in the confirm sheet so users know the scope of the change. */
  scopeNote: string;
};

/** Why a layout cannot be saved (server limits: 200 items / 32KB), or null when it fits. */
export function layoutLimitProblem(serialized: string) {
  const items = (JSON.parse(serialized) as { items?: unknown[] }).items?.length ?? 0;
  if (items > GYM_LAYOUT_MAX_ITEMS) return `加入后场馆会有 ${items} 件器材，超过每个账号最多 ${GYM_LAYOUT_MAX_ITEMS} 件的上限。请先在「我的训练馆」里删掉一些不用的器材，再回来加入。`;
  const bytes = new TextEncoder().encode(JSON.stringify({ layout: JSON.parse(serialized) })).length;
  if (bytes > GYM_LAYOUT_MAX_JSON_BYTES) return `加入后场馆数据约 ${Math.ceil(bytes / 1024)}KB，超过 ${GYM_LAYOUT_MAX_JSON_BYTES / 1024}KB 的上限。请先在「我的训练馆」里删掉一些器材，再回来加入。`;
  return null;
}

/** Account storage: the same per-user layout the gym page loads and saves. */
export const serverGymLayoutStore: GymLayoutStore = {
  async read(userId) {
    const res = await fetch(apiPath("/gym/layout"), { cache: "no-store" });
    if (!res.ok) throw new Error("场馆读取失败，请重试。");
    const data = await res.json().catch(() => null) as { layout?: unknown } | null;
    if (data?.layout) return JSON.stringify(data.layout);
    // Never saved to the account yet: an older version may have kept the gym in this browser only.
    // The gym page uploads it on its next visit; reading it here keeps the import consistent with it.
    try { return localStorage.getItem(gymStorageKey(userId)); } catch { return null; }
  },
  async write(_userId, serialized) {
    const problem = layoutLimitProblem(serialized);
    if (problem) throw new Error(problem);
    const res = await fetch(apiPath("/gym/layout"), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layout: JSON.parse(serialized) }) });
    if (!res.ok) {
      const message = (await res.json().catch(() => null))?.error as string | undefined;
      throw new Error(res.status === 400 && message ? `${message}请先在「我的训练馆」里整理一下再加入。` : message || "场馆保存失败，请重试。");
    }
  },
  scopeNote: "会保存到你的账号，手机、电脑和 App 打开都是同一个场馆。"
};
export let gymLayoutStore: GymLayoutStore = serverGymLayoutStore;
export function setGymLayoutStore(store: GymLayoutStore) { gymLayoutStore = store; }
export type GymNeed = { equipmentId: string; name: string; kind: string; exercises: string[]; status: "present" | "new" | "nospace"; where?: string; item?: LayoutItem };
export type GymImportPlan = { needs: GymNeed[]; before: GymLayout; after: GymLayout; links: Record<number, string>; unmatched: string[]; limitProblem: string | null };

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
export type GymImportMode = "merge" | "replace";
export function planGymImport(ctx: GymContext, exercises: { id: number | null; name: string }[], mode: GymImportMode = "merge"): GymImportPlan {
  const map = catalogMap(ctx.catalog);
  const baseLayout: GymLayout = mode === "replace" ? { length: MIN_LENGTH_CELLS, items: [] } : ctx.layout;
  const placed = new Set(baseLayout.items.map((item) => baseId(item.id)));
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
  const after = autoPlace(newIds, baseLayout, map);
  for (const need of needs.values()) {
    if (need.status !== "new") continue;
    const item = after.items.find((i) => i.id === need.equipmentId);
    const equipment = map.get(need.equipmentId);
    if (item && equipment) { need.item = item; need.where = describe(item, equipment, after); }
    else need.status = "nospace";
  }
  const order = { new: 0, nospace: 1, present: 2 } as const;
  return { needs: [...needs.values()].sort((a, b) => order[a.status] - order[b.status]), before: ctx.layout, after, links, unmatched: [...new Set(unmatched)],
    limitProblem: layoutLimitProblem(serializeLayout(after)) };
}

export async function applyGymImport(ctx: GymContext, plan: GymImportPlan) {
  if (plan.limitProblem) throw new Error(plan.limitProblem);
  await gymLayoutStore.write(ctx.userId, serializeLayout(plan.after));
}
