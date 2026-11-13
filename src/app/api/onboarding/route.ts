import { NextResponse, type NextRequest } from "next/server";
import { jsonError, jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { recordAiUsage } from "@/lib/server/repository";
import { completeOnboarding, getOnboardingState, markOnboarding } from "@/lib/server/onboardingRepository";
import { ONBOARDING_PROGRAMS } from "@/lib/shared/onboarding";
import { validatedTimeZone } from "@/lib/shared/date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const state = getOnboardingState(user.id);
    return NextResponse.json({ ...state, is_guest: user.role === "guest", programs: ONBOARDING_PROGRAMS });
  } catch (error) {
    return jsonFromError(error, "加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    if (user.role === "guest") return jsonError("注册账号后可以做入门问卷。", 403);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { answers, result, ai } = await completeOnboarding(user.id, (body.answers ?? {}) as Record<string, unknown>, validatedTimeZone(body.timeZone));
    if (ai.mode !== "mock") {
      recordAiUsage({ user_id: user.id, task_type: "advice", image_path: null, mode: ai.mode, model: ai.model, status: ai.usedFallback ? "fallback" : "success", quota_charged: false });
    }
    return NextResponse.json({ status: "completed", answers, result });
  } catch (error) {
    return jsonFromError(error, "提交失败");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action !== "skip" && body.action !== "dismiss") return jsonError("未知操作。", 400);
    markOnboarding(user.id, body.action === "skip" ? "skipped" : "dismissed");
    return NextResponse.json(getOnboardingState(user.id));
  } catch (error) {
    return jsonFromError(error, "保存失败");
  }
}
