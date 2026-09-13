import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { generateDailyFitnessAdvice } from "@/lib/server/fitnessAdviceService";
import { getDashboardData, getQuotaSummary, recordAiUsage } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const quota = getQuotaSummary(user.id);
    if (user.role === "guest" && quota.remaining_today <= 0) {
      recordAiUsage({
        user_id: user.id,
        task_type: "advice",
        image_path: null,
        mode: "mock",
        model: "",
        status: "quota_denied",
        quota_charged: false,
        error_message: "游客今日 AI 试用次数已用完。"
      });
      return NextResponse.json({ error: "游客今日 AI 试用次数已用完。注册账号后可继续使用。", quota }, { status: 429 });
    }

    const dashboard = getDashboardData(user.id);
    const result = await generateDailyFitnessAdvice(dashboard);
    const quotaCharged = user.role === "guest" && !result.usedFallback;

    recordAiUsage({
      user_id: user.id,
      task_type: "advice",
      image_path: null,
      mode: result.mode,
      model: result.model,
      status: result.usedFallback ? "fallback" : "success",
      quota_charged: quotaCharged,
      error_message: result.errorMessage
    });

    return NextResponse.json({ advice: result.advice, quota: getQuotaSummary(user.id) });
  } catch (error) {
    return jsonFromError(error, "生成建议失败");
  }
}
