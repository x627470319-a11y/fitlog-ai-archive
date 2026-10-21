import { getDb } from "@/lib/server/db";
import { GYM_LAYOUT_MAX_ITEMS, GYM_LAYOUT_MAX_JSON_BYTES } from "@/lib/shared/gymLayoutLimits";

// QA #10/#13: one saved gym layout per account (was browser-only localStorage).
// The server only checks shape and size; placement rules stay in the client (src/features/gym/layout.ts),
// which re-validates every item against the catalog when it loads a layout.

const MAX_JSON_BYTES = GYM_LAYOUT_MAX_JSON_BYTES;
const MAX_ITEMS = GYM_LAYOUT_MAX_ITEMS;

type Row = { layout_json: string; updated_at: string };
export type StoredGymLayout = { version: 2; length: number; items: Array<{ id: string; col: number; row: number; rot: 0 | 1 | 2 | 3 }> };

export class GymLayoutValidationError extends Error {}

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

export function getGymLayout(userId: number): { layout: StoredGymLayout | null; updatedAt: string | null } {
  const row = getDb().prepare("SELECT layout_json, updated_at FROM user_gym_layouts WHERE user_id = ?").get(userId) as Row | undefined;
  if (!row) return { layout: null, updatedAt: null };
  try {
    return { layout: normalizeGymLayout(JSON.parse(row.layout_json)), updatedAt: row.updated_at };
  } catch {
    return { layout: null, updatedAt: row.updated_at };
  }
}

export function saveGymLayout(userId: number, input: unknown) {
  const layout = normalizeGymLayout(input);
  const json = JSON.stringify(layout);
  if (Buffer.byteLength(json) > MAX_JSON_BYTES) throw new GymLayoutValidationError("场馆布局太大，无法保存。");
  const updatedAt = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO user_gym_layouts (user_id, layout_json, updated_at) VALUES (@user_id, @layout_json, @updated_at)
       ON CONFLICT(user_id) DO UPDATE SET layout_json = excluded.layout_json, updated_at = excluded.updated_at`
    )
    .run({ user_id: userId, layout_json: json, updated_at: updatedAt });
  return { layout, updatedAt };
}
