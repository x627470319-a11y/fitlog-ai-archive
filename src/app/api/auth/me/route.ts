import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { hasAnyUsers } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const user = getCurrentUser(request);
  return NextResponse.json({
    user,
    has_users: hasAnyUsers()
  });
}
