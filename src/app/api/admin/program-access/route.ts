import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { grantFeatureAccess, listFeatureAccess, revokeFeatureAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Allowlist of non-admin test users who may see 燃记教练计划. */
export async function POST(request: NextRequest) {
  try {
    const admin = requireAdminUser(request);
    const body = await request.json();
    const userId = Number(body.user_id);
    if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: "请填写用户 ID。" }, { status: 400 });
    grantFeatureAccess(userId, typeof body.note === "string" ? body.note : "", admin.id);
    return NextResponse.json({ access: listFeatureAccess() });
  } catch (error) {
    return jsonFromError(error, "添加失败");
  }
}

export function DELETE(request: NextRequest) {
  try {
    requireAdminUser(request);
    revokeFeatureAccess(Number(request.nextUrl.searchParams.get("user_id")));
    return NextResponse.json({ access: listFeatureAccess() });
  } catch (error) {
    return jsonFromError(error, "移除失败");
  }
}
