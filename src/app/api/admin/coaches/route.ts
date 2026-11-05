import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { adminListCoaches, adminSaveCoach } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ coaches: adminListCoaches() });
  } catch (error) {
    return jsonFromError(error, "燃记教练列表加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    requireAdminUser(request);
    const id = adminSaveCoach(await request.json());
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "创建燃记教练失败");
  }
}
