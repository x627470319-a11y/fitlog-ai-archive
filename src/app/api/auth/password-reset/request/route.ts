import { NextResponse, type NextRequest } from "next/server";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { normalizeEmail } from "@/lib/server/auth";
import { requestPasswordReset } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeEmail(String(body.email || ""));
    if (!email || !email.includes("@")) return jsonError("请输入有效邮箱。", 400);

    requestPasswordReset(email);
    return NextResponse.json({
      ok: true,
      message: "申请已提交。如果账号存在，请联系管理员获取一次性重置链接。"
    });
  } catch (error) {
    return jsonFromError(error, "申请提交失败");
  }
}
