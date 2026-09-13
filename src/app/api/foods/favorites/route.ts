import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getFavoriteFoods, saveFavoriteFood } from "@/lib/server/repository";
import { round1 } from "@/lib/shared/number";
import type { MealAnalysisItem } from "@/lib/shared/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ foods: getFavoriteFoods(user.id, 24) });
  } catch (error) {
    return jsonFromError(error, "常用食物加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    const food = normalizeFavoriteFood(body);
    const saved = saveFavoriteFood(user.id, food);

    return NextResponse.json({ food: saved, foods: getFavoriteFoods(user.id, 24) }, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "保存常用食物失败");
  }
}

function normalizeFavoriteFood(body: unknown): MealAnalysisItem {
  const row = body as Partial<MealAnalysisItem>;
  const name = typeof row.name === "string" ? row.name.trim() : "";
  if (!name) {
    throw new Error("食物名称不能为空。");
  }

  return {
    name: name.slice(0, 80),
    estimated_weight_g: cleanNumber(row.estimated_weight_g),
    calories: cleanNumber(row.calories),
    protein: cleanNumber(row.protein),
    carbs: cleanNumber(row.carbs),
    fat: cleanNumber(row.fat)
  };
}

function cleanNumber(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? round1(numeric) : 0;
}
