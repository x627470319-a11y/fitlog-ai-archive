import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { analyzeMealText } from "@/lib/server/foodAiService";
import { getQuotaSummary, recordAiUsage } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    const text = typeof body.text === "string" ? body.text.trim() : "";

    if (text.length < 2) {
      return NextResponse.json({ error: "请输入要估算的饮食文字。" }, { status: 400 });
    }

    if (text.length > 1000) {
      return NextResponse.json({ error: "文字太长，请控制在 1000 字以内。" }, { status: 400 });
    }

    const quota = getQuotaSummary(user.id);
    if (user.role === "guest" && quota.remaining_today <= 0) {
      recordAiUsage({
        user_id: user.id,
        task_type: "text",
        image_path: null,
        mode: "mock",
        model: "",
        status: "quota_denied",
        quota_charged: false,
        error_message: "游客今日 AI 试用次数已用完。"
      });
      return NextResponse.json({ error: "游客今日 AI 试用次数已用完。注册账号后可继续使用。", quota }, { status: 429 });
    }

    const result = await analyzeMealText({ text });
    const quotaCharged = user.role === "guest" && !result.usedFallback;

    recordAiUsage({
      user_id: user.id,
      task_type: "text",
      image_path: null,
      mode: result.mode,
      model: result.model,
      status: result.usedFallback ? "fallback" : "success",
      quota_charged: quotaCharged,
      error_message: result.errorMessage
    });

    return NextResponse.json({
      analysis: result.analysis,
      quota: getQuotaSummary(user.id),
      ai_status: result.usedFallback ? "fallback" : "success",
      ai: {
        status: result.usedFallback ? "fallback" : "success",
        mode: result.mode,
        model: result.model,
        used_fallback: result.usedFallback,
        error_message: result.errorMessage ?? ""
      }
    });
  } catch (error) {
    return jsonFromError(error, "文字估算失败");
  }
}
