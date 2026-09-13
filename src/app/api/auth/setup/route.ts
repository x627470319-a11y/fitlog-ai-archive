import { NextResponse, type NextRequest } from "next/server";
import { createSession, hashPassword, normalizeEmail, setSessionCookie } from "@/lib/server/auth";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { createUser, grantEntitlement, hasAnyUsers } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (hasAnyUsers()) {
      return jsonError("初始化已完成。", 409);
    }

    const setupToken = process.env.FITLOG_SETUP_TOKEN;
    const body = await request.json();

    if (setupToken && body.setup_token !== setupToken) {
      return jsonError("初始化码不正确。", 403);
    }

    const email = normalizeEmail(String(body.email || ""));
    if (!email || !email.includes("@")) {
      return jsonError("请输入有效邮箱。", 400);
    }

    const passwordHash = await hashPassword(String(body.password || ""));
    const user = createUser({
      email,
      name: String(body.name || "管理员"),
      password_hash: passwordHash,
      role: "admin"
    });
    grantEntitlement({ user_id: user.id, days: 0, created_by_user_id: user.id });

    const session = createSession(user.id, request.headers.get("user-agent") ?? "");
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, session.token, session.expiresAt);
    return response;
  } catch (error) {
    return jsonFromError(error, "初始化失败");
  }
}
