import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireCurrentUser } from "@/lib/server/auth";
import { jsonFromError } from "@/lib/server/api";
import { getDashboardData } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json(getDashboardData(user.id, request.nextUrl.searchParams.get("timeZone") || undefined));
  } catch (error) {
    return jsonFromError(error, "Dashboard 加载失败");
  }
}
