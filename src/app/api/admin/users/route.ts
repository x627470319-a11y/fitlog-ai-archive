import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { listAdminUsers } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ users: listAdminUsers() });
  } catch (error) {
    return jsonFromError(error, "用户列表加载失败");
  }
}
