import { NextResponse, type NextRequest } from "next/server";
import {
  clearGuestDeviceCookie,
  hashPassword,
  normalizeEmail,
  requireCurrentUser
} from "@/lib/server/auth";
import { getClientIp, jsonError, jsonFromError } from "@/lib/server/api";
import { convertGuestUserFromInvite } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const currentUser = requireCurrentUser(request);
    if (currentUser.role !== "guest") {
      return jsonError("当前账号不是游客，无需重复创建账号。", 403);
    }

    const body = await request.json();
    const email = normalizeEmail(String(body.email || ""));
    if (!email || !email.includes("@")) return jsonError("请输入有效邮箱。", 400);

    const inviteCode = String(body.invite_code || "");
    if (!inviteCode.trim()) return jsonError("保存游客记录需要邀请码。", 400);

    const passwordHash = await hashPassword(String(body.password || ""));
    const user = convertGuestUserFromInvite({
      user_id: currentUser.id,
      email,
      name: String(body.name || ""),
      password_hash: passwordHash,
      invite_code: inviteCode,
      ip_address: getClientIp(request),
      user_agent: request.headers.get("user-agent") ?? ""
    });

    const response = NextResponse.json({ user });
    clearGuestDeviceCookie(response);
    return response;
  } catch (error) {
    return jsonFromError(error, "账号创建失败");
  }
}
