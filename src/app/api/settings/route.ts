import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getSettings, saveSettings } from "@/lib/server/repository";
import { normalizeActivityLevel } from "@/lib/shared/energy";
import { toNumber } from "@/lib/shared/number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ settings: getSettings(user.id) });
  } catch (error) {
    return jsonFromError(error, "设置加载失败");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    const settings = saveSettings(user.id, {
      height_cm: toNumber(body.height_cm, 182),
      weight_kg: toNumber(body.weight_kg, 92.5),
      age: Math.round(toNumber(body.age, 38)),
      gender: typeof body.gender === "string" && body.gender.trim() ? body.gender.trim() : "男",
      goal: ["减脂", "维持", "增肌"].includes(String(body.goal)) ? String(body.goal) : "减脂",
      goal_detail: typeof body.goal_detail === "string" ? body.goal_detail : "",
      target_weight_kg: toNumber(body.target_weight_kg, 0),
      activity_level: normalizeActivityLevel(body.activity_level),
      training_experience: typeof body.training_experience === "string" ? body.training_experience : "新手",
      training_days_per_week: Math.round(toNumber(body.training_days_per_week, 3)),
      dietary_preference: typeof body.dietary_preference === "string" ? body.dietary_preference : "",
      injury_note: typeof body.injury_note === "string" ? body.injury_note : "",
      target_calories: Math.round(toNumber(body.target_calories, 2100)),
      target_protein: Math.round(toNumber(body.target_protein, 160))
    });

    return NextResponse.json({ settings });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}
