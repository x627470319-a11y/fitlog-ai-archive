import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getTrainingTemplates } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请刷新后重试。" }, { status: 409 });
    return NextResponse.json({ user_id: user.id, templates: getTrainingTemplates(user.id, 24) }, {
      headers: { "Cache-Control": "private, no-store", "X-Fitlog-Owner": String(user.id) }
    });
  } catch (error) {
    return jsonFromError(error, "训练模板加载失败");
  }
}
