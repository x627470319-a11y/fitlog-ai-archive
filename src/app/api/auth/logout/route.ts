import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, destroySession, sessionCookieName } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  destroySession(request.cookies.get(sessionCookieName())?.value);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
