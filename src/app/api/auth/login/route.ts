import { NextResponse, type NextRequest } from "next/server";
import {
  createSession,
  getUserByEmail,
  publicUserFromRow,
  setSessionCookie,
  verifyPassword
} from "@/lib/server/auth";
import { jsonError, jsonFromError } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const userRow = getUserByEmail(String(body.email || ""));

    if (!userRow || !(await verifyPassword(String(body.password || ""), userRow.password_hash))) {
      return jsonError("邮箱或密码不正确。", 401);
    }

    if (userRow.status !== "active") {
      return jsonError("账号已停用。", 403);
    }

    const user = publicUserFromRow(userRow);
    const session = createSession(user.id, request.headers.get("user-agent") ?? "");
    const response = NextResponse.json({ user });
    setSessionCookie(response, session.token, session.expiresAt);
    return response;
  } catch (error) {
    return jsonFromError(error, "登录失败");
  }
}
