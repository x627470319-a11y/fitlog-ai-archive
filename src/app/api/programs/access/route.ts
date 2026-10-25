import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { canViewCoachRealVideo, requireProgramsAccess } from "@/lib/server/programRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireProgramsAccess(request);
    return NextResponse.json({
      enabled: true,
      canViewCoachRealVideo: canViewCoachRealVideo(user)
    });
  } catch (error) {
    return jsonFromError(error, "Not found");
  }
}
