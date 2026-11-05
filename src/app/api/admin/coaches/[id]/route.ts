import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { adminSaveCoach } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const id = adminSaveCoach(await request.json(), Number((await context.params).id));
    return NextResponse.json({ id });
  } catch (error) {
    return jsonFromError(error, "保存燃记教练失败");
  }
}
