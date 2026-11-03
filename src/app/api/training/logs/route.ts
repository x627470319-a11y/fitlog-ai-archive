import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { createTrainingLog, getTrainingLogs } from "@/lib/server/repository";
import { todayLocalDate } from "@/lib/shared/date";
import { toNumber } from "@/lib/shared/number";
import { validateTrainingInput } from "@/lib/shared/limits";
import type { TrainingType } from "@/lib/shared/types";
import { normalizeClientId } from "@/lib/server/offlineSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ logs: getTrainingLogs(user.id, 60) });
  } catch (error) {
    return jsonFromError(error, "训练记录加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    const exerciseName = typeof body.exercise_name === "string" ? body.exercise_name.trim() : "";

    if (!exerciseName) {
      return NextResponse.json({ error: "请选择或填写训练动作。" }, { status: 400 });
    }

    const date = typeof body.date === "string" && body.date ? body.date : todayLocalDate();
    // QA2 #1: reject impossible values instead of storing them (they skewed weekly volume and the AI advice).
    const invalid = validateTrainingInput({ ...body, date, exercise_name: exerciseName });
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    const log = createTrainingLog(user.id, {
      date,
      training_type: normalizeTrainingType(body.training_type),
      muscle_group: typeof body.muscle_group === "string" && body.muscle_group ? body.muscle_group : "全身",
      exercise_name: exerciseName,
      sets: Math.max(0, Math.round(toNumber(body.sets, 0))),
      reps: Math.max(0, Math.round(toNumber(body.reps, 0))),
      weight_kg: Math.max(0, toNumber(body.weight_kg, 0)),
      duration_minutes: Math.max(0, Math.round(toNumber(body.duration_minutes, 0))),
      note: typeof body.note === "string" ? body.note.trim() : "",
      save_template: Boolean(body.save_template),
      template_name: typeof body.template_name === "string" ? body.template_name.trim() : "",
      client_id: normalizeClientId(body.client_id)
    });

    const { deduped, ...stored } = log;
    return NextResponse.json({ log: stored, deduped: Boolean(deduped) }, { status: deduped ? 200 : 201 });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}

function normalizeTrainingType(value: unknown): TrainingType {
  return ["力量训练", "有氧运动", "无氧运动", "拉伸"].includes(String(value))
    ? (value as TrainingType)
    : "力量训练";
}
