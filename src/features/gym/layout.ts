// Grid layout shared by the 2D map and the 3D scene.
// Coordinates: a long, narrow room. X runs along its length (left → right, entrance on the right),
// Z runs from the back wall (0) to the open front edge. One cell is 0.5 m.
import { gymAsset } from "./assets";
import type { GymEquipment, GymMachine, GymRoom } from "./demo";
import { LEGACY_IDS } from "./catalog";

export const CELL = 0.5;
export const ROOM_DEPTH_CELLS = 15;             // 7.5 m wide room
export const AISLE_CELLS = { from: 6, to: 9 };  // 1.5 m central walkway kept free (3.0–4.5 m)
export const SPACING_CELLS = 1;                 // fixed 0.5 m minimum gap between footprints
export const MIN_LENGTH_CELLS = 30;             // 15 m
export const MAX_LENGTH_CELLS = 96;             // 48 m
export type Rot = 0 | 1 | 2 | 3;
export type LayoutItem = { id: string; col: number; row: number; rot: Rot };
export type GymLayout = { length: number; items: LayoutItem[] };
export type PlacementProblem = "bounds" | "aisle" | "spacing" | null;

type Rect = { col: number; row: number; w: number; d: number };
export function footprintCells(equipment: GymEquipment, rot: Rot) {
  const { w, d } = gymAsset(equipment.kind).footprint;
  const cw = Math.round(w / CELL), cd = Math.round(d / CELL);
  return rot % 2 ? { w: cd, d: cw } : { w: cw, d: cd };
}
function rectOf(item: LayoutItem, catalog: ReadonlyMap<string, GymEquipment>): Rect | null {
  const equipment = catalog.get(item.id); if (!equipment) return null;
  return { col: item.col, row: item.row, ...footprintCells(equipment, item.rot) };
}
function overlaps(a: Rect, b: Rect, gap: number) {
  return a.col < b.col + b.w + gap && b.col < a.col + a.w + gap && a.row < b.row + b.d + gap && b.row < a.row + a.d + gap;
}
export function placementProblem(item: LayoutItem, layout: GymLayout, catalog: ReadonlyMap<string, GymEquipment>): PlacementProblem {
  const rect = rectOf(item, catalog); if (!rect) return "bounds";
  if (rect.col < 0 || rect.row < 0 || rect.col + rect.w > layout.length || rect.row + rect.d > ROOM_DEPTH_CELLS) return "bounds";
  if (rect.row < AISLE_CELLS.to && rect.row + rect.d > AISLE_CELLS.from) return "aisle";
  for (const other of layout.items) {
    if (other.id === item.id) continue;
    const o = rectOf(other, catalog);
    if (o && overlaps(rect, o, SPACING_CELLS)) return "spacing";
  }
  return null;
}
export const PROBLEM_TEXT: Record<Exclude<PlacementProblem, null>, string> = {
  bounds: "超出场地范围",
  aisle: "会占用中间通道",
  spacing: "与相邻器材间距不足 0.5 米",
};

function rowFor(band: "back" | "front", d: number) {
  return band === "back" ? 1 : ROOM_DEPTH_CELLS - 1 - d; // 0.5 m from the wall / front edge
}
/** Finds a snapped free spot, preferring the asset's wall row, then the other row, then anywhere. */
function findSpot(id: string, equipment: GymEquipment, layout: GymLayout, catalog: ReadonlyMap<string, GymEquipment>): LayoutItem | null {
  const asset = gymAsset(equipment.kind);
  const bands = asset.band === "back" ? ["back", "front"] as const : ["front", "back"] as const;
  for (const band of bands) {
    const rot: Rot = band === "back" ? 0 : 2;
    for (const r of [rot, (rot + 1) % 4 as Rot]) {
      const { d } = footprintCells(equipment, r);
      const row = rowFor(band, d);
      for (let col = 1; col < layout.length; col++) {
        const item = { id, col, row, rot: r };
        if (!placementProblem(item, layout, catalog)) return item;
      }
    }
  }
  return null;
}
/** Placement ids of multi-instance assets are "<equipment id>#<n>"; single assets use the equipment id itself. */
export function baseId(id: string) { const i = id.indexOf("#"); return i < 0 ? id : id.slice(0, i); }
export function instanceNumber(id: string) { const i = id.indexOf("#"); return i < 0 ? 1 : Number(id.slice(i + 1)) || 1; }
/** Catalog lookup that also resolves instance ids of multi-instance assets (mat#2 → mat). */
export class CatalogMap extends Map<string, GymEquipment> {
  override get(id: string) {
    const direct = super.get(id); if (direct) return direct;
    const base = super.get(baseId(id));
    return base && gymAsset(base.kind).multi && /#\d+$/.test(id) && instanceNumber(id) >= 2 ? base : undefined;
  }
  override has(id: string) { return this.get(id) !== undefined; }
}
export function catalogMap(catalog: readonly GymEquipment[]) { return new CatalogMap(catalog.map(item => [item.id, item])); }
/** Next free placement id for an equipment: its own id first, then id#2, id#3 … for multi-instance assets. */
export function nextInstanceId(equipment: GymEquipment, placed: readonly string[]) {
  if (!placed.includes(equipment.id)) return equipment.id;
  if (!gymAsset(equipment.kind).multi) return null;
  for (let n = 2; ; n++) if (!placed.includes(`${equipment.id}#${n}`)) return `${equipment.id}#${n}`;
}

/** Adds equipment ids that are not yet placed, extending the room when both rows are full. */
export function autoPlace(ids: readonly string[], base: GymLayout, catalog: ReadonlyMap<string, GymEquipment>): GymLayout {
  let layout: GymLayout = { length: Math.max(MIN_LENGTH_CELLS, base.length), items: [...base.items] };
  for (const id of ids) {
    const equipment = catalog.get(id);
    if (!equipment || layout.items.some(item => item.id === id)) continue;
    let spot = findSpot(id, equipment, layout, catalog);
    while (!spot && layout.length < MAX_LENGTH_CELLS) {
      layout = { ...layout, length: Math.min(MAX_LENGTH_CELLS, layout.length + 4) };
      spot = findSpot(id, equipment, layout, catalog);
    }
    if (spot) layout = { ...layout, items: [...layout.items, spot] };
  }
  return layout;
}
/** Re-flows everything with the fixed spacing and trims the room length. */
export function tidyLayout(layout: GymLayout, catalog: ReadonlyMap<string, GymEquipment>): GymLayout {
  const order = [...layout.items].sort((a, b) => a.row - b.row || a.col - b.col).map(item => item.id);
  const packed = autoPlace(order, { length: MIN_LENGTH_CELLS, items: [] }, catalog);
  const used = Math.max(0, ...packed.items.map(item => { const r = rectOf(item, catalog); return r ? r.col + r.w : 0; }));
  return { ...packed, length: Math.max(MIN_LENGTH_CELLS, used + 3) };
}

export function readStoredLayout(raw: string | null, catalog: readonly GymEquipment[], defaults: readonly string[]): { layout: GymLayout; migrated: boolean } {
  const map = catalogMap(catalog);
  const empty: GymLayout = { length: MIN_LENGTH_CELLS, items: [] };
  if (raw === null) return { layout: autoPlace(defaults, empty, map), migrated: false };
  const stored: unknown = JSON.parse(raw);
  if (!stored || typeof stored !== "object" || !("version" in stored)) throw new Error("Invalid gym configuration");
  if (stored.version === 1) {
    // v1 kept only an ordered list of equipment ids; place them on the new grid.
    if (!("ids" in stored) || !Array.isArray(stored.ids) || !stored.ids.every(id => typeof id === "string")) throw new Error("Invalid gym configuration");
    return { layout: autoPlace([...new Set((stored.ids as string[]).map(id => LEGACY_IDS[id] ?? id))], empty, map), migrated: true };
  }
  if (stored.version !== 2 || !("items" in stored) || !Array.isArray(stored.items) || !("length" in stored) || typeof stored.length !== "number") throw new Error("Invalid gym configuration");
  let layout: GymLayout = { length: Math.min(MAX_LENGTH_CELLS, Math.max(MIN_LENGTH_CELLS, Math.round(stored.length))), items: [] };
  const misplaced: string[] = [];
  for (const raw of stored.items as unknown[]) {
    if (!raw || typeof raw !== "object") continue;
    const { id, col, row, rot } = raw as Record<string, unknown>;
    // Retired ids (the old bundled bodyweight card) are re-placed as their replacement asset.
    if (typeof id === "string" && LEGACY_IDS[id]) { if (map.has(LEGACY_IDS[id])) misplaced.push(LEGACY_IDS[id]); continue; }
    if (typeof id !== "string" || !map.has(id) || layout.items.some(item => item.id === id)) continue;
    const item: LayoutItem = { id, col: Number(col), row: Number(row), rot: ([0, 1, 2, 3].includes(Number(rot)) ? Number(rot) : 0) as Rot };
    if (Number.isInteger(item.col) && Number.isInteger(item.row) && !placementProblem(item, layout, map)) layout = { ...layout, items: [...layout.items, item] };
    else misplaced.push(id);
  }
  return { layout: autoPlace(misplaced, layout, map), migrated: misplaced.length > 0 };
}
export function serializeLayout(layout: GymLayout) {
  return JSON.stringify({ version: 2, length: layout.length, items: layout.items.map(({ id, col, row, rot }) => ({ id, col, row, rot })) });
}

export function roomOf(layout: GymLayout): GymRoom {
  const width = layout.length * CELL, depth = ROOM_DEPTH_CELLS * CELL;
  return { width, depth, lengthCells: layout.length, depthCells: ROOM_DEPTH_CELLS,
    aisle: { z0: AISLE_CELLS.from * CELL - depth / 2, z1: AISLE_CELLS.to * CELL - depth / 2 },
    entrance: { x: width / 2, z: ((AISLE_CELLS.from + AISLE_CELLS.to) / 2) * CELL - depth / 2 } };
}
/** Resolves layout items into world-space machines (metres, centred on the room). */
export function placeLayout(layout: GymLayout, catalog: readonly GymEquipment[]) {
  const map = catalogMap(catalog), room = roomOf(layout);
  const machines: GymMachine[] = layout.items.flatMap(item => {
    const equipment = map.get(item.id); if (!equipment) return [];
    const n = instanceNumber(item.id);
    const cells = footprintCells(equipment, item.rot);
    const x = (item.col + cells.w / 2) * CELL - room.width / 2, z = (item.row + cells.d / 2) * CELL - room.depth / 2;
    const angle = -item.rot * Math.PI / 2;
    return [{ ...equipment, id: item.id, name: n > 1 ? `${equipment.name} ${n}` : equipment.name, x, z, rotation: angle, rot: item.rot, col: item.col, row: item.row,
      footprint: { w: cells.w * CELL, d: cells.d * CELL },
      front: { x: Math.round(Math.sin(angle)) || 0, z: Math.round(Math.cos(angle)) || 0 } }];
  });
  return { room, machines };
}
/** Converts a point in the machine's local frame (+Z = user side) to world XZ. */
export function localToWorld(machine: Pick<GymMachine, "x" | "z" | "rotation">, lx: number, lz: number) {
  const c = Math.cos(machine.rotation), s = Math.sin(machine.rotation);
  return { x: machine.x + lx * c + lz * s, z: machine.z - lx * s + lz * c };
}
