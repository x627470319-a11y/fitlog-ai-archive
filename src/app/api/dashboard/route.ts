import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireCurrentUser } from "@/lib/server/auth";
import { jsonFromError } from "@/lib/server/api";
import { getDashboardData } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请重新加载首页。" }, { status: 409 });
    const dashboard = getDashboardData(user.id, request.nextUrl.searchParams.get("timeZone") || undefined);
    return NextResponse.json({ ...dashboard, user_id: user.id }, { headers: { "X-Fitlog-Owner": String(user.id), "Cache-Control": "private, no-store" } });
  } catch (error) {
    return jsonFromError(error, "Dashboard 加载失败");
  }
}
