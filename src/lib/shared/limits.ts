import { formatLocalDate } from "@/lib/shared/date";

/** Sanity limits shared by the forms (client) and the API routes (server). QA2 #1/#2. */
export const TRAINING_LIMITS = {
  weight_kg: { min: 0, max: 500, label: "重量", unit: "kg" },
  sets: { min: 0, max: 50, label: "组数", unit: "组" },
  reps: { min: 0, max: 1000, label: "次数/秒数", unit: "" },
  duration_minutes: { min: 0, max: 600, label: "时长", unit: "分钟" }
} as const;
export const TRAINING_TEXT_LIMITS = { exercise_name: 40, note: 500, template_name: 40 } as const;

export const FOOD_ITEM_LIMITS = {
  estimated_weight_g: { min: 0, max: 5000, label: "重量", unit: "g" },
  calories: { min: 0, max: 10000, label: "热量", unit: "kcal" },
  protein: { min: 0, max: 1000, label: "蛋白质", unit: "g" },
  carbs: { min: 0, max: 1500, label: "碳水", unit: "g" },
  fat: { min: 0, max: 1000, label: "脂肪", unit: "g" }
} as const;
export const FOOD_TEXT_LIMITS = { name: 40, note: 500, max_items: 50 } as const;

export type Limit = { min: number; max: number; label: string; unit: string };

/** Returns a Chinese error message when the value is out of range, otherwise null. */
export function rangeError(value: unknown, limit: Limit, prefix = ""): string | null {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return `${prefix}${limit.label}不是有效数字。`;
  if (n < limit.min || n > limit.max) return `${prefix}${limit.label}需要在 ${limit.min}–${limit.max}${limit.unit ? (/^[a-z]/i.test(limit.unit) ? " " : "") + limit.unit : ""} 之间。`;
  return null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** A record date must be a real YYYY-MM-DD, not before 2000 and not later than tomorrow (time-zone slack). */
export function recordDateError(value: unknown): string | null {
  if (typeof value !== "string" || !DATE_RE.test(value)) return "日期格式不正确（应为 YYYY-MM-DD）。";
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime()) || formatLocalDate(d) !== value) return "日期不存在。";
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  if (value > formatLocalDate(tomorrow)) return "不能记录未来日期。";
  if (value < "2000-01-01") return "日期太早了。";
  return null;
}

export function textLengthError(value: unknown, max: number, label: string): string | null {
  return typeof value === "string" && value.trim().length > max ? `${label}最多 ${max} 个字。` : null;
}

export function validateTrainingInput(input: { date?: unknown; exercise_name?: unknown; note?: unknown; template_name?: unknown; weight_kg?: unknown; sets?: unknown; reps?: unknown; duration_minutes?: unknown }): string | null {
  return recordDateError(input.date)
    ?? textLengthError(input.exercise_name, TRAINING_TEXT_LIMITS.exercise_name, "动作名")
    ?? textLengthError(input.note, TRAINING_TEXT_LIMITS.note, "备注")
    ?? textLengthError(input.template_name, TRAINING_TEXT_LIMITS.template_name, "模板名称")
    ?? rangeError(input.weight_kg, TRAINING_LIMITS.weight_kg)
    ?? rangeError(input.sets, TRAINING_LIMITS.sets)
    ?? rangeError(input.reps, TRAINING_LIMITS.reps)
    ?? rangeError(input.duration_minutes, TRAINING_LIMITS.duration_minutes);
}

export function validateFoodItems(items: Array<Record<string, unknown>>): string | null {
  if (items.length > FOOD_TEXT_LIMITS.max_items) return `一餐最多 ${FOOD_TEXT_LIMITS.max_items} 个食物。`;
  for (const [index, item] of items.entries()) {
    const name = typeof item.name === "string" && item.name.trim() ? item.name.trim() : `第 ${index + 1} 个食物`;
    const err = textLengthError(item.name, FOOD_TEXT_LIMITS.name, "食物名称");
    if (err) return err;
    for (const key of Object.keys(FOOD_ITEM_LIMITS) as Array<keyof typeof FOOD_ITEM_LIMITS>) {
      const e = rangeError(item[key], FOOD_ITEM_LIMITS[key], `${name}：`);
      if (e) return e;
    }
  }
  return null;
}

/** QA2 #9: body-settings ranges (match the server clamps in repository.normalizeUserSettingsInput). */
export const SETTINGS_LIMITS = {
  height_cm: { min: 120, max: 230, label: "身高", unit: "cm" },
  weight_kg: { min: 30, max: 250, label: "当前体重", unit: "kg" },
  age: { min: 12, max: 100, label: "年龄", unit: "岁" },
  target_weight_kg: { min: 30, max: 250, label: "目标体重", unit: "kg" },
  training_days_per_week: { min: 0, max: 7, label: "每周训练天数", unit: "天" },
  target_calories: { min: 800, max: 6000, label: "每日目标热量", unit: "kcal" },
  target_protein: { min: 20, max: 400, label: "每日蛋白", unit: "g" }
} as const;

export function validateSettingsInput(input: Record<string, unknown>): string | null {
  for (const key of Object.keys(SETTINGS_LIMITS) as Array<keyof typeof SETTINGS_LIMITS>) {
    if (input[key] === undefined || input[key] === null || input[key] === "") continue;
    // target_weight_kg 0 means "not set / auto".
    if (key === "target_weight_kg" && Number(input[key]) === 0) continue;
    const e = rangeError(input[key], SETTINGS_LIMITS[key]);
    if (e) return e;
  }
  return null;
}
