import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { grantEntitlement } from "@/lib/server/repository";
import { toNumber } from "@/lib/shared/number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const admin = requireAdminUser(request);
    const params = await context.params;
    const body = await request.json().catch(() => ({}));
    const entitlement = grantEntitlement({
      user_id: Number(params.id),
      days: Math.max(0, Math.round(toNumber(body.days, 365))),
      created_by_user_id: admin.id
    });

    return NextResponse.json({ entitlement }, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "授予 Pro 失败");
  }
}
