import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { deleteFavoriteFood } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = requireCurrentUser(request);
    const params = await context.params;
    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "常用食物不存在。" }, { status: 400 });
    }

    const deleted = deleteFavoriteFood(user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "常用食物不存在或无权删除。" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "删除常用食物失败");
  }
}
