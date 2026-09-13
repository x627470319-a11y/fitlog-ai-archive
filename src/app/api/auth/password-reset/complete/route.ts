import { NextResponse, type NextRequest } from "next/server";
import { hashPassword } from "@/lib/server/auth";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { completePasswordReset } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = String(body.token || "").trim();
    if (!token) return jsonError("重置链接缺少令牌。", 400);

    const passwordHash = await hashPassword(String(body.password || ""));
    completePasswordReset(token, passwordHash);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "密码重置失败");
  }
}
