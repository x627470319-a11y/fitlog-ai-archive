import { NextResponse, type NextRequest } from "next/server";
import { createSession, hashPassword, normalizeEmail, setSessionCookie } from "@/lib/server/auth";
import { getClientIp, jsonError, jsonFromError } from "@/lib/server/api";
import { createUserFromInvite } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeEmail(String(body.email || ""));

    if (!email || !email.includes("@")) {
      return jsonError("请输入有效邮箱。", 400);
    }

    const inviteCode = String(body.invite_code || "");
    if (!inviteCode.trim()) {
      return jsonError("注册需要邀请码。", 400);
    }

    const passwordHash = await hashPassword(String(body.password || ""));
    const user = createUserFromInvite({
      email,
      name: String(body.name || ""),
      password_hash: passwordHash,
      invite_code: inviteCode,
      ip_address: getClientIp(request),
      user_agent: request.headers.get("user-agent") ?? "",
      settings: typeof body.settings === "object" && body.settings ? body.settings : undefined
    });

    const session = createSession(user.id, request.headers.get("user-agent") ?? "");
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, session.token, session.expiresAt);
    return response;
  } catch (error) {
    return jsonFromError(error, "注册失败");
  }
}
