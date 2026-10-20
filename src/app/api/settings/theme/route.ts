import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getThemePreference, saveThemePreference } from "@/lib/server/themeRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ theme: getThemePreference(user.id) });
  } catch (error) {
    return jsonFromError(error, "主题加载失败");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json().catch(() => ({}));
    return NextResponse.json({ theme: saveThemePreference(user.id, body) });
  } catch (error) {
    return jsonFromError(error, "主题保存失败");
  }
}
