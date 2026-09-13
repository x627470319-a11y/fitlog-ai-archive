import { NextResponse, type NextRequest } from "next/server";
import { buildPasswordResetUrl, jsonError, jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { issuePasswordResetToken } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireAdminUser(request);
    const { id } = await context.params;
    const requestId = Number(id);
    if (!Number.isInteger(requestId) || requestId <= 0) return jsonError("申请编号无效。", 400);

    const issued = issuePasswordResetToken(requestId, admin.id);
    return NextResponse.json({
      reset_url: buildPasswordResetUrl(request, issued.token),
      expires_at: issued.expires_at
    });
  } catch (error) {
    return jsonFromError(error, "重置链接生成失败");
  }
}
