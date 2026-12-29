import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { copyProgramToUser, listUserPrograms, requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireProgramsAccess(request);
    return NextResponse.json({ programs: listUserPrograms(user.id), user_id: user.id });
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
