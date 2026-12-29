import { apiPath } from "@/lib/shared/basePath";
import { todayLocalDate } from "@/lib/shared/date";
import { mealTypes, type Confidence, type MealAnalysisItem, type MealType } from "@/lib/shared/types";

export type MealContext = { date: string; mealType: MealType };
export type FoodDraft = MealContext & { imagePath: string | null; items: MealAnalysisItem[]; confidence: Confidence; note: string };
const prefix = "fitlog:food:v2:";
function key(owner: number, kind: string, context?: MealContext) {
  return `${prefix}${owner}:${kind}${context ? `:${context.date}:${context.mealType}` : ""}`;
}
function read<T>(storageKey: string): T | null {
  try { return JSON.parse(localStorage.getItem(storageKey) || "null") as T | null; } catch { return null; }
}
function write(storageKey: string, value: unknown) {
  try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
}
export async function resolveAccountId(): Promise<number> {
  const response = await fetch(apiPath("/auth/me"), { cache: "no-store" });
  const data = await response.json();
  if (!response.ok || !Number.isSafeInteger(data.user?.id) || data.user.id <= 0) throw new Error("请先登录，再恢复本账号的草稿。");
  return data.user.id;
}
export function isMealType(value: unknown): value is MealType {
  return typeof value === "string" && mealTypes.includes(value as MealType);
}
export function validContext(value: unknown): value is MealContext {
  const c = value as Partial<MealContext> | null;
  return !!c && typeof c.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && isMealType(c.mealType);
}
export function readMealContext(owner: number): MealContext {
  const c = read<MealContext>(key(owner, "context"));
  return validContext(c) ? c : { date: todayLocalDate(), mealType: "午餐" };
}
export function saveMealContext(owner: number, context: MealContext) { write(key(owner, "context"), context); }
export function readFoodDraft(owner: number, context: MealContext): FoodDraft | null {
  const d = read<FoodDraft>(key(owner, "draft", context));
  if (!d || !Array.isArray(d.items) || !d.items.every(isMealAnalysisItem)) return null;
  return { ...d, ...context };
}
export function writeFoodDraft(owner: number, draft: FoodDraft) { write(key(owner, "draft", draft), draft); }
export function clearFoodDraft(owner: number, context: MealContext) {
  try { localStorage.removeItem(key(owner, "draft", context)); } catch { /* ignore */ }
}
export function readPendingFoods(owner: number, context: MealContext): MealAnalysisItem[] {
  const value = read<MealAnalysisItem[]>(key(owner, "pending", context));
  return Array.isArray(value) ? value.filter(isMealAnalysisItem) : [];
}
export function writePendingFoods(owner: number, context: MealContext, items: MealAnalysisItem[]) { write(key(owner, "pending", context), items); }
export function clearPendingFoods(owner: number, context: MealContext) {
  try { localStorage.removeItem(key(owner, "pending", context)); } catch { /* ignore */ }
}
export function mealHref(path: "/food" | "/foods", context: MealContext) {
  return `${path}?${new URLSearchParams({ date: context.date, meal: context.mealType })}`;
}
export function isMealAnalysisItem(value: unknown): value is MealAnalysisItem {
  if (!value || typeof value !== "object") return false;
  const item = value as MealAnalysisItem;
  return typeof item.name === "string" && [item.estimated_weight_g, item.calories, item.protein, item.carbs, item.fat].every(v => typeof v === "number" && Number.isFinite(v));
}
