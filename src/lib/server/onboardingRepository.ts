import { getDb } from "@/lib/server/db";
import { getSettings, saveSettings } from "@/lib/server/repository";
import { estimateDailyTargets } from "@/lib/shared/targetPlanner";
import { buildOnboardingTip, tipFrequencyConflicts } from "@/lib/shared/coachAdvice";
import {
  ONBOARDING_PROGRAMS,
  buildOnboardingAiContext,
  programDaysPerWeek,
  normalizeOnboardingAnswers,
  onboardingGoalToGoalType,
  recommendPrograms,
  type OnboardingAnswers,
  type OnboardingResult,
  type OnboardingStatus
} from "@/lib/shared/onboarding";
import { generateOnboardingTip } from "@/lib/server/fitnessAdviceService";

type Row = { user_id: number; status: string; answers_json: string; result_json: string; program_slug: string; completed_at: string | null };

export function getOnboardingState(userId: number): { status: OnboardingStatus; answers: OnboardingAnswers | null; result: OnboardingResult | null } {
  const row = getDb().prepare("SELECT * FROM user_onboarding WHERE user_id = ?").get(userId) as Row | undefined;
  if (!row) return { status: "none", answers: null, result: null };
  const parse = <T,>(s: string): T | null => { try { const v = JSON.parse(s); return v && Object.keys(v).length ? (v as T) : null; } catch { return null; } };
  return { status: row.status as OnboardingStatus, answers: parse<OnboardingAnswers>(row.answers_json), result: parse<OnboardingResult>(row.result_json) };
}

/** skip (new user pressed 跳过) / dismiss (existing user closed the one-time offer). Never downgrades a completed row. */
export function markOnboarding(userId: number, status: "skipped" | "dismissed") {
  const now = new Date().toISOString();
  getDb().prepare(`INSERT INTO user_onboarding (user_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET status = CASE WHEN user_onboarding.status = 'completed' THEN 'completed' ELSE excluded.status END, updated_at = excluded.updated_at`)
    .run(userId, status, now, now);
}

export async function completeOnboarding(userId: number, rawAnswers: Record<string, unknown>, timeZone?: string) {
  const answers = normalizeOnboardingAnswers(rawAnswers);
  const goal = onboardingGoalToGoalType(answers.goal);
  const targets = estimateDailyTargets({ height_cm: answers.height_cm, weight_kg: answers.weight_kg, age: answers.age, gender: answers.gender, activity_level: answers.activity_level, goal });
  const { slugs, reasons } = recommendPrograms(answers);
  const primary = slugs[0];
  const info = ONBOARDING_PROGRAMS[primary];
  const planDays = programDaysPerWeek(primary);
  const fallback = buildOnboardingTip({ goal: answers.goal, experience: answers.experience, days_per_week: answers.days_per_week, constraints: answers.constraints, target_protein: targets.target_protein, program_days_per_week: planDays });
  const allowedDays = [planDays ?? answers.days_per_week, answers.days_per_week];
  const ai = await generateOnboardingTip(buildOnboardingAiContext(answers, info.title, targets.target_calories, targets.target_protein, planDays), fallback, (tip) => !tipFrequencyConflicts(tip, allowedDays));

  const current = getSettings(userId);
  saveSettings(userId, {
    ...current,
    height_cm: answers.height_cm,
    weight_kg: answers.weight_kg,
    age: answers.age,
    gender: answers.gender,
    goal,
    goal_detail: current.goal_detail || `问卷目标：${answers.goal}`,
    target_weight_kg: targets.target_weight_kg,
    activity_level: answers.activity_level,
    training_experience: answers.experience,
    training_days_per_week: answers.days_per_week,
    injury_note: answers.constraints.length ? `不适部位：${answers.constraints.join("、")}` : current.injury_note,
    target_calories: targets.target_calories,
    target_protein: targets.target_protein
  }, timeZone);

  const result: OnboardingResult = {
    program_slug: primary,
    program_title: info.title,
    program_meta: info.meta,
    alternatives: slugs.slice(1),
    reasons,
    target_calories: targets.target_calories,
    target_protein: targets.target_protein,
    maintenance_calories: targets.maintenance_calories,
    advice: ai.tip,
    advice_source: ai.usedFallback || ai.mode === "mock" ? "rules" : "ai"
  };
  const now = new Date().toISOString();
  getDb().prepare(`INSERT INTO user_onboarding (user_id, status, answers_json, result_json, program_slug, created_at, updated_at, completed_at)
    VALUES (@u, 'completed', @a, @r, @p, @now, @now, @now)
    ON CONFLICT(user_id) DO UPDATE SET status = 'completed', answers_json = @a, result_json = @r, program_slug = @p, updated_at = @now, completed_at = @now`)
    .run({ u: userId, a: JSON.stringify(answers), r: JSON.stringify(result), p: primary, now });
  return { answers, result, ai };
}
