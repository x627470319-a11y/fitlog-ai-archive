import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { adminDeleteProgram, adminExportProgram, adminSetProgramStatus } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const program = adminExportProgram(Number((await context.params).id));
    if (!program) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ program });
  } catch (error) {
    return jsonFromError(error, "计划加载失败");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    return NextResponse.json(adminSetProgramStatus(Number((await context.params).id), await request.json()));
  } catch (error) {
    return jsonFromError(error, "更新失败");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    adminDeleteProgram(Number((await context.params).id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "删除失败");
  }
}
