import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getSettings, saveSettings } from "@/lib/server/repository";
import { normalizeActivityLevel } from "@/lib/shared/energy";
import { validatedTimeZone } from "@/lib/shared/date";
import { toNumber } from "@/lib/shared/number";
import { validateSettingsInput } from "@/lib/shared/limits";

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
    const raw = (await request.json()) as Record<string, unknown>;
    // QA2 #9: out-of-range values are rejected with a message instead of being clamped silently.
    const timeZone = validatedTimeZone(raw.timeZone);
    const invalid = validateSettingsInput(raw);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }
    // QA2 #9: a partial PUT only changes the fields it sends; the rest keep their saved values.
    const current = getSettings(user.id) as unknown as Record<string, unknown>;
    const body: Record<string, unknown> = { ...current };
    for (const [key, value] of Object.entries(raw)) if (value !== undefined && value !== null) body[key] = value;
    const settings = saveSettings(user.id, {
      height_cm: toNumber(body.height_cm as number, 182),
      weight_kg: toNumber(body.weight_kg as number, 92.5),
      age: Math.round(toNumber(body.age as number, 38)),
      gender: typeof body.gender === "string" && body.gender.trim() ? body.gender.trim() : "男",
      goal: ["减脂", "维持", "增肌"].includes(String(body.goal)) ? String(body.goal) : "减脂",
      goal_detail: typeof body.goal_detail === "string" ? body.goal_detail : "",
      target_weight_kg: toNumber(body.target_weight_kg as number, 0),
      activity_level: normalizeActivityLevel(body.activity_level),
      training_experience: typeof body.training_experience === "string" ? body.training_experience : "新手",
      training_days_per_week: Math.round(toNumber(body.training_days_per_week as number, 3)),
      dietary_preference: typeof body.dietary_preference === "string" ? body.dietary_preference : "",
      injury_note: typeof body.injury_note === "string" ? body.injury_note : "",
      target_calories: Math.round(toNumber(body.target_calories as number, 2100)),
      target_protein: Math.round(toNumber(body.target_protein as number, 160))
    }, timeZone);

    return NextResponse.json({ settings });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}
