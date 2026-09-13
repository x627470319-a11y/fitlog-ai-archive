import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { getPublicAiSettings, saveAiSettings } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ ai_settings: getPublicAiSettings() });
  } catch (error) {
    return jsonFromError(error, "AI 设置加载失败");
  }
}

export async function PUT(request: NextRequest) {
  try {
    requireAdminUser(request);
    const body = await request.json();
    const aiSettings = saveAiSettings({
      mode: typeof body.mode === "string" ? body.mode : "mock",
      base_url: typeof body.base_url === "string" ? body.base_url : "",
      model: typeof body.model === "string" ? body.model : "",
      api_key: typeof body.api_key === "string" ? body.api_key : undefined,
      clear_api_key: Boolean(body.clear_api_key),
      text_mode: typeof body.text_mode === "string" ? body.text_mode : undefined,
      text_base_url: typeof body.text_base_url === "string" ? body.text_base_url : undefined,
      text_model: typeof body.text_model === "string" ? body.text_model : undefined,
      text_api_key: typeof body.text_api_key === "string" ? body.text_api_key : undefined,
      text_clear_api_key: Boolean(body.text_clear_api_key)
    });

    return NextResponse.json({ ai_settings: aiSettings });
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}
