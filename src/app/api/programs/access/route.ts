import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 200 for the internal test group, 404 for everyone else (the entry stays hidden). */
export function GET(request: NextRequest) {
  try {
    requireProgramsAccess(request);
    return NextResponse.json({ enabled: true });
  } catch (error) {
    return jsonFromError(error, "Not found");
  }
}
