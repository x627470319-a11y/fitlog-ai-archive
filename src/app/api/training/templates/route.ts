import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getTrainingTemplates } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    return NextResponse.json({ templates: getTrainingTemplates(user.id, 24) });
  } catch (error) {
    return jsonFromError(error, "训练模板加载失败");
  }
}
