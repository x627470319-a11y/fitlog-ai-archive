import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { listVisiblePrograms, requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireProgramsAccess(request);
    return NextResponse.json(listVisiblePrograms());
  } catch (error) {
    return jsonFromError(error, "计划加载失败");
  }
}
