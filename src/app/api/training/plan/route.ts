import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { generateAiEnhancedTrainingPlan } from "@/lib/server/trainingPlanAiService";
import {
  getExercises,
  getQuotaSummary,
  getSavedTrainingPlan,
  getSettings,
  getTrainingLogs,
  recordAiUsage,
  saveTrainingPlan
} from "@/lib/server/repository";
import { buildRuleBasedTrainingPlan, buildTrainingPlanSettingsSignature, withLiveRecentTraining } from "@/lib/shared/trainingPlan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const savedPlan = getSavedTrainingPlan(user.id);
    const settings = getSettings(user.id);
    if (savedPlan && savedPlan.settings_signature === buildTrainingPlanSettingsSignature(settings)) {
      return NextResponse.json({ user_id: user.id, plan: withLiveRecentTraining(savedPlan, getTrainingLogs(user.id, 90)), quota: getQuotaSummary(user.id) });
    }

    const plan = saveTrainingPlan(user.id, buildRulePlan(user.id));
    return NextResponse.json({
      user_id: user.id, plan,
      quota: getQuotaSummary(user.id),
      refreshed_due_to_settings_change: Boolean(savedPlan)
    });
  } catch (error) {
    return jsonFromError(error, "训练计划生成失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const quota = getQuotaSummary(user.id);

    if (user.role === "guest" && quota.remaining_today <= 0) {
      recordAiUsage({
        user_id: user.id,
        task_type: "training_plan",
        image_path: null,
        mode: "mock",
        model: "",
        status: "quota_denied",
        quota_charged: false,
        error_message: "游客今日 AI 试用次数已用完。"
      });
      // QA2 #8: the plan itself is rule-based, so regenerate locally instead of refusing with 429.
      const plan = saveTrainingPlan(user.id, buildRulePlan(user.id));
      return NextResponse.json({ user_id: user.id, plan, quota, ai_skipped: true, notice: "今日 AI 试用次数已用完，已按本地规则重新生成计划（不消耗额度）。" });
    }

    const settings = getSettings(user.id);
    const exercises = getExercises();
    const recentLogs = getTrainingLogs(user.id, 90);
    const rulePlan = buildRuleBasedTrainingPlan({ settings, exercises, recentLogs });
    const result = await generateAiEnhancedTrainingPlan({ rulePlan, settings, exercises, recentLogs });
    const quotaCharged = user.role === "guest" && result.plan.generated_by === "ai" && !result.usedFallback;
    const plan = saveTrainingPlan(user.id, result.plan);

    recordAiUsage({
      user_id: user.id,
      task_type: "training_plan",
      image_path: null,
      mode: result.mode,
      model: result.model,
      status: result.usedFallback ? "fallback" : "success",
      quota_charged: quotaCharged,
      error_message: result.errorMessage
    });

    return NextResponse.json({ user_id: user.id, plan, quota: getQuotaSummary(user.id) });
  } catch (error) {
    return jsonFromError(error, "训练计划生成失败");
  }
}

function buildRulePlan(userId: number) {
  const settings = getSettings(userId);
  const exercises = getExercises();
  const recentLogs = getTrainingLogs(userId, 90);
  return buildRuleBasedTrainingPlan({ settings, exercises, recentLogs });
}
