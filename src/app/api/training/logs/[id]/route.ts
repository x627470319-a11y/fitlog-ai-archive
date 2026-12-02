import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { deleteTrainingLog } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = requireCurrentUser(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请重新加载记录。" }, { status: 409 });
    const params = await context.params;
    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "训练记录不存在。" }, { status: 400 });
    }

    const deleted = deleteTrainingLog(user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "训练记录不存在或无权删除。" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, date: deleted.date });
  } catch (error) {
    return jsonFromError(error, "删除训练记录失败");
  }
}
