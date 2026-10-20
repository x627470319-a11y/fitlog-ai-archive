import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { getProgramDetail, requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = requireProgramsAccess(request);
    const { slug } = await context.params;
    const program = getProgramDetail(slug, user);
    if (!program) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ program });
  } catch (error) {
    return jsonFromError(error, "计划加载失败");
  }
}
