import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { analyzeMealImage } from "@/lib/server/foodAiService";
import { recordAiUsage } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = requireAdminUser(request);
    const startedAt = Date.now();
    const result = await analyzeMealImage({
      filePath: path.join(process.cwd(), "public", "food-media", "staples", "white-rice.webp"),
      mimeType: "image/webp"
    });
    const durationMs = Date.now() - startedAt;
    const status = result.usedFallback ? "fallback" : "success";

    recordAiUsage({
      user_id: user.id,
      task_type: "image",
      image_path: null,
      mode: result.mode,
      model: result.model,
      status,
      quota_charged: false,
      error_message: result.errorMessage ? `管理员视觉模型自测：${result.errorMessage}` : "管理员视觉模型自测"
    });

    return NextResponse.json({
      ai: {
        status,
        mode: result.mode,
        model: result.model,
        used_fallback: result.usedFallback,
        error_message: result.errorMessage ?? "",
        duration_ms: durationMs
      },
      analysis: result.analysis
    });
  } catch (error) {
    return jsonFromError(error, "AI 自测失败");
  }
}
