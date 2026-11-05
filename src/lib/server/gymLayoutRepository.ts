import { getDb } from "@/lib/server/db";
import { GYM_LAYOUT_MAX_ITEMS, GYM_LAYOUT_MAX_JSON_BYTES } from "@/lib/shared/gymLayoutLimits";

// QA #10/#13: saved gym layout per account + 3 named preset slots (常去健身房 / 家用·工作室 / 燃记教练专属房).
// The server only checks shape and size; placement rules stay in the client (src/features/gym/layout.ts),
// which re-validates every item against the catalog when it loads a layout.

const MAX_JSON_BYTES = GYM_LAYOUT_MAX_JSON_BYTES;
const MAX_ITEMS = GYM_LAYOUT_MAX_ITEMS;

export type GymSlotIndex = 1 | 2 | 3;

export const DEFAULT_SLOT_NAMES: Record<GymSlotIndex, string> = {
  1: "常去健身房",
  2: "家用/工作室",
  3: "燃记教练专属房",
};

type Row = { layout_json: string; updated_at: string };
type PresetRow = { slot: number; name: string; layout_json: string | null; updated_at: string };
export type StoredGymLayout = { version: 2; length: number; items: Array<{ id: string; col: number; row: number; rot: 0 | 1 | 2 | 3 }> };

export type GymPresetSlot = {
  slot: GymSlotIndex;
  name: string;
  layout: StoredGymLayout | null;
  updatedAt: string | null;
};

export class GymLayoutValidationError extends Error {}

let schemaReady = false;
function ensurePresetTables() {
  const db = getDb();
  if (!schemaReady) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS user_gym_presets (
        user_id INTEGER NOT NULL,
        slot INTEGER NOT NULL CHECK (slot IN (1, 2, 3)),
        name TEXT NOT NULL DEFAULT '',
        layout_json TEXT,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, slot)
      );
      CREATE TABLE IF NOT EXISTS user_gym_active_slot (
        user_id INTEGER PRIMARY KEY,
        active_slot INTEGER NOT NULL DEFAULT 1 CHECK (active_slot IN (1, 2, 3)),
        updated_at TEXT NOT NULL
      );
    `);
    schemaReady = true;
  }
  return db;
}

export function normalizeSlotIndex(input: unknown, fallback: GymSlotIndex = 1): GymSlotIndex {
  const n = Number(input);
  if (n === 1 || n === 2 || n === 3) return n;
  return fallback;
}

export function normalizeSlotName(input: unknown, slot: GymSlotIndex): string {
  if (typeof input !== "string") return DEFAULT_SLOT_NAMES[slot];
  const trimmed = input.trim().slice(0, 24);
  return trimmed || DEFAULT_SLOT_NAMES[slot];
}

export function normalizeGymLayout(input: unknown): StoredGymLayout {
  const raw = (input && typeof input === "object" ? input : null) as Record<string, unknown> | null;
  if (!raw || raw.version !== 2 || typeof raw.length !== "number" || !Number.isFinite(raw.length) || !Array.isArray(raw.items)) {
    throw new GymLayoutValidationError("场馆布局格式不正确。");
  }
  if (raw.items.length > MAX_ITEMS) throw new GymLayoutValidationError("场馆里的器材太多了。");
  const items = raw.items.map((item) => {
    const it = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const id = typeof it.id === "string" ? it.id.slice(0, 120) : "";
    const col = Number(it.col), row = Number(it.row), rot = Number(it.rot);
    if (!id || !Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col > 500 || row > 500 || ![0, 1, 2, 3].includes(rot)) {
      throw new GymLayoutValidationError("场馆布局里有无效的器材位置。");
    }
    return { id, col, row, rot: rot as 0 | 1 | 2 | 3 };
  });
  return { version: 2, length: Math.max(1, Math.min(500, Math.round(raw.length))), items };
}

function parseStoredLayoutSafe(json: string | null | undefined): StoredGymLayout | null {
  if (!json) return null;
  try {
    return normalizeGymLayout(JSON.parse(json));
  } catch {
    return null;
  }
}

export function getGymLayout(userId: number): {
  layout: StoredGymLayout | null;
  updatedAt: string | null;
  activeSlot: GymSlotIndex;
  presets: GymPresetSlot[];
} {
  const db = ensurePresetTables();
  const row = db.prepare("SELECT layout_json, updated_at FROM user_gym_layouts WHERE user_id = ?").get(userId) as Row | undefined;
  const activeRow = db.prepare("SELECT active_slot FROM user_gym_active_slot WHERE user_id = ?").get(userId) as { active_slot: number } | undefined;
  const activeSlot = normalizeSlotIndex(activeRow?.active_slot, 1);
  const presetRows = db.prepare("SELECT slot, name, layout_json, updated_at FROM user_gym_presets WHERE user_id = ? ORDER BY slot ASC").all(userId) as PresetRow[];

  const mainLayout = parseStoredLayoutSafe(row?.layout_json);
  const bySlot = new Map<GymSlotIndex, PresetRow>();
  for (const r of presetRows) {
    const s = normalizeSlotIndex(r.slot, 1);
    bySlot.set(s, r);
  }

  const presets: GymPresetSlot[] = ([1, 2, 3] as const).map((slot) => {
    const found = bySlot.get(slot);
    const parsed = parseStoredLayoutSafe(found?.layout_json);
    const fallbackLayout = slot === 1 && !parsed && mainLayout ? mainLayout : parsed;
    return {
      slot,
      name: normalizeSlotName(found?.name, slot),
      layout: fallbackLayout,
      updatedAt: found?.updated_at ?? (slot === 1 ? row?.updated_at ?? null : null),
    };
  });

  const activePreset = presets.find(p => p.slot === activeSlot);
  const effectiveLayout = activePreset?.layout ?? mainLayout ?? null;
  const effectiveUpdatedAt = activePreset?.updatedAt ?? row?.updated_at ?? null;

  return {
    layout: effectiveLayout,
    updatedAt: effectiveUpdatedAt,
    activeSlot,
    presets,
  };
}

export function saveGymLayout(
  userId: number,
  input: unknown,
  options?: { slot?: unknown; name?: unknown }
) {
  const db = ensurePresetTables();
  const layout = normalizeGymLayout(input);
  const json = JSON.stringify(layout);
  if (Buffer.byteLength(json) > MAX_JSON_BYTES) throw new GymLayoutValidationError("场馆布局太大，无法保存。");
  const updatedAt = new Date().toISOString();

  const activeRow = db.prepare("SELECT active_slot FROM user_gym_active_slot WHERE user_id = ?").get(userId) as { active_slot: number } | undefined;
  const currentActive = normalizeSlotIndex(activeRow?.active_slot, 1);
  const slot = options?.slot !== undefined ? normalizeSlotIndex(options.slot, currentActive) : currentActive;

  const existingPreset = db.prepare("SELECT name FROM user_gym_presets WHERE user_id = ? AND slot = ?").get(userId, slot) as { name: string } | undefined;
  const slotName = options?.name !== undefined
    ? normalizeSlotName(options.name, slot)
    : normalizeSlotName(existingPreset?.name, slot);

  db.prepare(
    `INSERT INTO user_gym_layouts (user_id, layout_json, updated_at) VALUES (@user_id, @layout_json, @updated_at)
     ON CONFLICT(user_id) DO UPDATE SET layout_json = excluded.layout_json, updated_at = excluded.updated_at`
  ).run({ user_id: userId, layout_json: json, updated_at: updatedAt });

  db.prepare(
    `INSERT INTO user_gym_presets (user_id, slot, name, layout_json, updated_at)
     VALUES (@user_id, @slot, @name, @layout_json, @updated_at)
     ON CONFLICT(user_id, slot) DO UPDATE SET
       name = excluded.name,
       layout_json = excluded.layout_json,
       updated_at = excluded.updated_at`
  ).run({ user_id: userId, slot, name: slotName, layout_json: json, updated_at: updatedAt });

  db.prepare(
    `INSERT INTO user_gym_active_slot (user_id, active_slot, updated_at)
     VALUES (@user_id, @active_slot, @updated_at)
     ON CONFLICT(user_id) DO UPDATE SET active_slot = excluded.active_slot, updated_at = excluded.updated_at`
  ).run({ user_id: userId, active_slot: slot, updated_at: updatedAt });

  const full = getGymLayout(userId);
  return { layout, updatedAt, activeSlot: full.activeSlot, presets: full.presets };
}

export function renameGymPresetSlot(userId: number, rawSlot: unknown, rawName: unknown) {
  const db = ensurePresetTables();
  const slot = normalizeSlotIndex(rawSlot, 1);
  const name = normalizeSlotName(rawName, slot);
  const updatedAt = new Date().toISOString();

  const existing = db.prepare("SELECT layout_json FROM user_gym_presets WHERE user_id = ? AND slot = ?").get(userId, slot) as { layout_json: string | null } | undefined;
  db.prepare(
    `INSERT INTO user_gym_presets (user_id, slot, name, layout_json, updated_at)
     VALUES (@user_id, @slot, @name, @layout_json, @updated_at)
     ON CONFLICT(user_id, slot) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at`
  ).run({
    user_id: userId,
    slot,
    name,
    layout_json: existing?.layout_json ?? null,
    updated_at: updatedAt,
  });

  return getGymLayout(userId);
}

export function activateGymPresetSlot(userId: number, rawSlot: unknown, fallbackLayout?: unknown) {
  const db = ensurePresetTables();
  const slot = normalizeSlotIndex(rawSlot, 1);
  const updatedAt = new Date().toISOString();

  const existing = db.prepare("SELECT name, layout_json FROM user_gym_presets WHERE user_id = ? AND slot = ?").get(userId, slot) as { name: string; layout_json: string | null } | undefined;
  let layoutJson = existing?.layout_json ?? null;
  if (!layoutJson && fallbackLayout) {
    const normalized = normalizeGymLayout(fallbackLayout);
    layoutJson = JSON.stringify(normalized);
    if (Buffer.byteLength(layoutJson) > MAX_JSON_BYTES) throw new GymLayoutValidationError("场馆布局太大，无法保存。");
    db.prepare(
      `INSERT INTO user_gym_presets (user_id, slot, name, layout_json, updated_at)
       VALUES (@user_id, @slot, @name, @layout_json, @updated_at)
       ON CONFLICT(user_id, slot) DO UPDATE SET layout_json = excluded.layout_json, updated_at = excluded.updated_at`
    ).run({
      user_id: userId,
      slot,
      name: normalizeSlotName(existing?.name, slot),
      layout_json: layoutJson,
      updated_at: updatedAt,
    });
  }

  db.prepare(
    `INSERT INTO user_gym_active_slot (user_id, active_slot, updated_at)
     VALUES (@user_id, @active_slot, @updated_at)
     ON CONFLICT(user_id) DO UPDATE SET active_slot = excluded.active_slot, updated_at = excluded.updated_at`
  ).run({ user_id: userId, active_slot: slot, updated_at: updatedAt });

  if (layoutJson) {
    db.prepare(
      `INSERT INTO user_gym_layouts (user_id, layout_json, updated_at) VALUES (@user_id, @layout_json, @updated_at)
       ON CONFLICT(user_id) DO UPDATE SET layout_json = excluded.layout_json, updated_at = excluded.updated_at`
    ).run({ user_id: userId, layout_json: layoutJson, updated_at: updatedAt });
  }

  return getGymLayout(userId);
}
