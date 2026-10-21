import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { createFoodLog, getFoodLogs } from "@/lib/server/repository";
import { todayLocalDate } from "@/lib/shared/date";
import { round1 } from "@/lib/shared/number";
import { recordDateError, validateFoodItems } from "@/lib/shared/limits";
import type { Confidence, MealAnalysisItem, MealType } from "@/lib/shared/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ logs: getFoodLogs(user.id, 30) });
  } catch (error) {
    return jsonFromError(error, "饮食记录加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    // QA2 #2: range-check raw items before normalising (normalising used to silently zero negatives).
    const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    const date = typeof body.date === "string" && body.date ? body.date : todayLocalDate();
    const invalid = recordDateError(date) ?? validateFoodItems(rawItems);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }
    const items = normalizeItems(body.items);
    const totals = items.reduce(
      (sum, item) => ({
        calories: sum.calories + item.calories,
        protein: sum.protein + item.protein,
        carbs: sum.carbs + item.carbs,
        fat: sum.fat + item.fat
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    if (!items.length) {
      return NextResponse.json({ error: "请至少保留一个食物条目。" }, { status: 400 });
    }

    const log = createFoodLog(user.id, {
      date,
      meal_type: normalizeMealType(body.meal_type),
      image_path: typeof body.image_path === "string" ? body.image_path : null,
      total_calories: round1(totals.calories),
      total_protein: round1(totals.protein),
      total_carbs: round1(totals.carbs),
      total_fat: round1(totals.fat),
      confidence: normalizeConfidence(body.confidence),
      note: typeof body.note === "string" ? body.note : "图片估算存在误差，建议根据实际重量手动修正。",
      items
    });

    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}

function normalizeItems(items: unknown): MealAnalysisItem[] {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item) => {
    const row = item as Partial<MealAnalysisItem>;
    return {
      name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : "未命名食物",
      estimated_weight_g: cleanNumber(row.estimated_weight_g),
      calories: cleanNumber(row.calories),
      protein: cleanNumber(row.protein),
      carbs: cleanNumber(row.carbs),
      fat: cleanNumber(row.fat)
    };
  });
}

function cleanNumber(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? round1(numeric) : 0;
}

function normalizeMealType(value: unknown): MealType {
  return ["早餐", "午餐", "晚餐", "加餐"].includes(String(value)) ? (value as MealType) : "午餐";
}

function normalizeConfidence(value: unknown): Confidence {
  return ["low", "medium", "high"].includes(String(value)) ? (value as Confidence) : "medium";
}
