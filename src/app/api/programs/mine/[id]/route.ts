import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { deleteUserProgram, getUserProgram, requireProgramsAccess, updateUserProgram } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };
async function idOf(context: RouteContext) { const id = Number((await context.params).id); return Number.isInteger(id) && id > 0 ? id : 0; }

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = requireProgramsAccess(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请刷新。" }, { status: 409 });
    const program = getUserProgram(user.id, await idOf(context));
    if (!program) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ program, user_id: user.id }, { headers: { "X-Fitlog-Owner": String(user.id), "Cache-Control": "private, no-store" } });
  } catch (error) {
    return jsonFromError(error, "计划加载失败");
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = requireProgramsAccess(request);
    const body = await request.json();
    return NextResponse.json({ program: updateUserProgram(user.id, await idOf(context), body) });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = requireProgramsAccess(request);
    const fallbackId = deleteUserProgram(user.id, await idOf(context));
    return NextResponse.json({ ok: true, user_id: user.id, fallback_program_id: fallbackId });
  } catch (error) {
    return jsonFromError(error, "删除失败");
  }
}
