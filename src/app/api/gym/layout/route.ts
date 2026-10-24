import { NextResponse, type NextRequest } from "next/server";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import {
  activateGymPresetSlot,
  getGymLayout,
  GymLayoutValidationError,
  renameGymPresetSlot,
  saveGymLayout,
} from "@/lib/server/gymLayoutRepository";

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
    if (body && typeof body === "object" && "action" in body) {
      if (body.action === "rename") {
        return NextResponse.json(renameGymPresetSlot(user.id, body.slot, body.name));
      }
      if (body.action === "activate") {
        return NextResponse.json(activateGymPresetSlot(user.id, body.slot, body.layout));
      }
    }
    return NextResponse.json(
      saveGymLayout(user.id, body?.layout ?? body, {
        slot: body?.slot,
        name: body?.name,
      })
    );
  } catch (error) {
    if (error instanceof GymLayoutValidationError) return jsonError(error.message, 400);
    return jsonFromError(error, "场馆布局保存失败");
  }
}
