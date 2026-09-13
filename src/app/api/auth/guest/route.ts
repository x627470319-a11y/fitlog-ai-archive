import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSession,
  guestDeviceCookieName,
  hashSessionToken,
  setGuestDeviceCookie,
  setSessionCookie
} from "@/lib/server/auth";
import { jsonFromError } from "@/lib/server/api";
import { createOrGetGuestUser, hasAnyUsers } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (!hasAnyUsers()) {
      return NextResponse.json({ error: "请先完成管理员初始化。" }, { status: 403 });
    }

    const cookieToken = request.cookies.get(guestDeviceCookieName())?.value;
    const deviceToken = cookieToken && /^[A-Za-z0-9_-]{32,128}$/.test(cookieToken)
      ? cookieToken
      : randomBytes(32).toString("base64url");
    const { user, created } = createOrGetGuestUser(hashSessionToken(deviceToken));
    const session = createSession(user.id, request.headers.get("user-agent") ?? "");
    const response = NextResponse.json({ user, resumed: !created });
    setSessionCookie(response, session.token, session.expiresAt);
    setGuestDeviceCookie(response, deviceToken);
    return response;
  } catch (error) {
    return jsonFromError(error, "游客登录失败");
  }
}
