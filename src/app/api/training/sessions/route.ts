import { NextResponse, type NextRequest } from "next/server";
import { requireCurrentUser } from "@/lib/server/auth";
import { jsonFromError } from "@/lib/server/api";
import { saveWorkoutSession } from "@/lib/server/workoutSessions";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请切回原账号后同步。" }, { status: 409 });
    const result = saveWorkoutSession(user.id, await request.json());
    return NextResponse.json(result, { status: result.deduped ? 200 : 201 });
  } catch (error) { return jsonFromError(error, "训练计时保存失败"); }
}
