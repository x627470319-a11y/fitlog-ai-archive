import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getExercises } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireCurrentUser(request);
    const { searchParams } = new URL(request.url);
    const exercises = getExercises({
      muscle_group: searchParams.get("muscle_group") || undefined,
      training_type: searchParams.get("training_type") || undefined,
      equipment: searchParams.get("equipment") || undefined,
      q: searchParams.get("q") || undefined
    });

    return NextResponse.json(
      { exercises },
      { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=300" } }
    );
  } catch (error) {
    return jsonFromError(error, "动作库加载失败");
  }
}
