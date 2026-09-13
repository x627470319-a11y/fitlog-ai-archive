import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { revokeInviteCode } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const params = await context.params;
    revokeInviteCode(Number(params.id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "撤销邀请码失败");
  }
}
