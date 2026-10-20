import { NextResponse, type NextRequest } from "next/server";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getGymLayout, GymLayoutValidationError, saveGymLayout } from "@/lib/server/gymLayoutRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json(getGymLayout(user.id));
  } catch (error) {
    return jsonFromError(error, "场馆布局加载失败");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json().catch(() => null);
    return NextResponse.json(saveGymLayout(user.id, body?.layout ?? body));
  } catch (error) {
    if (error instanceof GymLayoutValidationError) return jsonError(error.message, 400);
    return jsonFromError(error, "场馆布局保存失败");
  }
}
