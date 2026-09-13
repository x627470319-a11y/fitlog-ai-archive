import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { revokeEntitlement } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const params = await context.params;
    revokeEntitlement(Number(params.id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "撤销 Pro 失败");
  }
}
