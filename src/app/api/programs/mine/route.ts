import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { copyProgramToUser, readUserPrograms, selectUserProgram, requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireProgramsAccess(request);
    const owner = request.headers.get("X-Fitlog-Owner");
    if (owner && owner !== String(user.id)) return NextResponse.json({ error: "账号已切换，请刷新。" }, { status: 409 });
    const { tag, data } = readUserPrograms(user.id, request.headers.get("If-None-Match"));
    const headers = { "X-Fitlog-Owner": String(user.id), "Cache-Control": "private, no-store", ETag: tag };
    return data ? NextResponse.json(data, { headers }) : new NextResponse(null, { status: 304, headers });
  } catch (error) {
    return jsonFromError(error, "我的计划加载失败");
  }
}

/** 一键加入我的训练: copies a library program into the user's own editable plan. */
export async function POST(request: NextRequest) {
  try {
    const user = requireProgramsAccess(request);
    const body = await request.json().catch(() => ({}));
    if (typeof body.slug !== "string") return NextResponse.json({ error: "缺少计划。" }, { status: 400 });
    const result = copyProgramToUser(user, body.slug, body.force === true);
    return NextResponse.json(result, { status: result.existed ? 200 : 201 });
  } catch (error) {
    return jsonFromError(error, "加入失败");
  }
}


export async function PATCH(request: NextRequest) {
  try {
    const user = requireProgramsAccess(request);
    const body = await request.json();
    if (body.user_id !== undefined && body.user_id !== user.id) {
      return NextResponse.json({ error: "账号已切换，请刷新。" }, { status: 409 });
    }
    return NextResponse.json(selectUserProgram(user.id, body.program_id, body.only_if_unset === true));
  } catch (error) {
    return jsonFromError(error, "切换计划失败");
  }
}
