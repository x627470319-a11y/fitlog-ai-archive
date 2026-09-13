import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { deleteWeightLog } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ date: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = requireCurrentUser(request);
    const params = await context.params;
    const date = decodeURIComponent(params.date);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "体重记录日期无效。" }, { status: 400 });
    }

    const deleted = deleteWeightLog(user.id, date);
    if (!deleted) {
      return NextResponse.json({ error: "体重记录不存在或无权删除。" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "删除体重记录失败");
  }
}
