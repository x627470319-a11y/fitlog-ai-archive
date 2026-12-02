import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { deleteTrainingTemplate } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = requireCurrentUser(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请刷新后重试。" }, { status: 409 });
    const params = await context.params;
    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "训练模板不存在。" }, { status: 400 });
    }

    const deleted = deleteTrainingTemplate(user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "训练模板不存在或无权删除。" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "删除训练模板失败");
  }
}
