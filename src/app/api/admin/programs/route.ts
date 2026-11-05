import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { adminListCoaches, adminListPrograms, adminSaveProgram, listFeatureAccess, programsFeatureDisabled } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ programs: adminListPrograms(), coaches: adminListCoaches(), access: listFeatureAccess(), feature_disabled: programsFeatureDisabled() });
  } catch (error) {
    return jsonFromError(error, "燃记教练计划后台加载失败");
  }
}

/** Create or replace a program from JSON (same shape as GET /api/admin/programs/:id). */
export async function POST(request: NextRequest) {
  try {
    requireAdminUser(request);
    const result = adminSaveProgram(await request.json());
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "保存计划失败");
  }
}
