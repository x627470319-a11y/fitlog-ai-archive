import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getQuotaSummary } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ user_id: user.id, quota: getQuotaSummary(user.id) });
  } catch (error) {
    return jsonFromError(error, "额度加载失败");
  }
}
