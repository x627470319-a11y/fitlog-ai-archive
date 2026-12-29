import type { ActivityLevel, GoalType, TrainingExperience } from "@/lib/shared/types";

export type OnboardingGoal = "减脂" | "增肌" | "变强壮" | "保持健康";
export type OnboardingLocation = "健身房" | "家里" | "都有";
export const onboardingGoals: OnboardingGoal[] = ["减脂", "增肌", "变强壮", "保持健康"];
export const onboardingLocations: OnboardingLocation[] = ["健身房", "家里", "都有"];
export const onboardingMinutes = [30, 45, 60, 75] as const;
export const onboardingDays = [2, 3, 4, 5, 6] as const;
export const onboardingConstraints = ["肩", "腰", "膝", "手腕", "脚踝", "颈"] as const;

export type OnboardingAnswers = {
  goal: OnboardingGoal;
  experience: TrainingExperience;
  days_per_week: number;
  session_minutes: number;
  location: OnboardingLocation;
  gender: "男" | "女";
  age: number;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  constraints: string[];
};

export type OnboardingStatus = "none" | "pending" | "completed" | "dismissed" | "skipped";

export type OnboardingResult = {
  program_slug: string;
  program_title: string;
  program_meta: string;
  alternatives: string[];
  reasons: string[];
  target_calories: number;
  target_protein: number;
  maintenance_calories: number;
  advice: string;
  advice_source: "ai" | "rules";
};

export const ONBOARDING_PROGRAMS: Record<string, { title: string; meta: string }> = {
  "coach-a-3split-linear": { title: "三分化 · 线性计划", meta: "每周 5 练 · 有基础" },
  "coach-a-4split-beginner": { title: "新手四分化 · 基础训练", meta: "每周 4 练 · 胸背/下肢/肩臂 · 新手友好" },
  "coach-a-fatloss-40d-2026": { title: "40 天紧急减脂 · 新版", meta: "每周 6 练 · 40 天 · 力量+爬楼有氧" },
  "ranji-fullbody-3x": { title: "新手全身 · 每周 3 练", meta: "每次约 50 分钟 · 新手友好" },
  "ranji-upper-lower-4x": { title: "上下肢分化 · 每周 4 练", meta: "每次约 60 分钟 · 有基础" },
  "ranji-ppl-6x": { title: "推 / 拉 / 腿 · 每周 6 练", meta: "每次约 70 分钟 · 进阶" },
  "ranji-5x5-strength": { title: "5×5 力量 · 线性进阶", meta: "每周 3 练 · 每次约 60 分钟" },
  "ranji-home-bodyweight-3x": { title: "居家徒手 · 每周 3 练", meta: "每次约 30 分钟 · 无器械" },
  "ranji-fatloss-circuit-3x": { title: "减脂循环 · 每周 3 练", meta: "每次约 50 分钟 · 新手友好" },
  "ranji-bodyweight-progression-3x": { title: "零器械进阶 · 每周 3 练", meta: "每次约 35 分钟 · 无器械 · 分级升级" },
  "ranji-band-fullbody-3x": { title: "弹力带全身 · 每周 3 练", meta: "每次约 35 分钟 · 一根弹力带" },
  "ranji-kettlebell-20min-3x": { title: "壶铃 20 分钟 · 每周 3 练", meta: "每次约 20 分钟 · 一只壶铃" }
};

/** 居家 3 套（零器械进阶 / 弹力带全身 / 壶铃 20 分钟），选「家里」时全部推荐。 */
export const HOME_PROGRAM_SLUGS = ["ranji-bodyweight-progression-3x", "ranji-band-fullbody-3x", "ranji-kettlebell-20min-3x"] as const;

/** Sessions per week a library program is designed for (parsed from its title/meta, e.g. "每周 3 练"). */
export function programDaysPerWeek(slug: string): number | null {
  const info = ONBOARDING_PROGRAMS[slug];
  const m = info ? `${info.title} ${info.meta}`.match(/每周\s*(\d)\s*练/) : null;
  return m ? Number(m[1]) : null;
}

/** Questionnaire goal → the 3 goal types targetPlanner understands. */
export function onboardingGoalToGoalType(goal: OnboardingGoal): GoalType {
  if (goal === "减脂") return "减脂";
  if (goal === "增肌" || goal === "变强壮") return "增肌";
  return "维持";
}

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  (typeof v === "string" && (list as readonly string[]).includes(v) ? v : fallback) as T;

export function normalizeOnboardingAnswers(input: Record<string, unknown>): OnboardingAnswers {
  const constraints = Array.isArray(input.constraints)
    ? input.constraints.filter((c): c is string => typeof c === "string" && (onboardingConstraints as readonly string[]).includes(c))
    : [];
  return {
    goal: pick(input.goal, onboardingGoals, "保持健康"),
    experience: pick(input.experience, ["新手", "有基础", "进阶"] as const, "新手"),
    days_per_week: Math.round(clamp(input.days_per_week, 1, 7, 3)),
    session_minutes: Math.round(clamp(input.session_minutes, 15, 120, 45)),
    location: pick(input.location, onboardingLocations, "健身房"),
    gender: pick(input.gender, ["男", "女"] as const, "男"),
    age: Math.round(clamp(input.age, 12, 100, 30)),
    height_cm: Math.round(clamp(input.height_cm, 120, 230, 170) * 10) / 10,
    weight_kg: Math.round(clamp(input.weight_kg, 30, 250, 65) * 10) / 10,
    activity_level: pick(input.activity_level, ["久坐", "轻度活动", "中等活动", "高活动"] as const, "轻度活动"),
    constraints: [...new Set(constraints)]
  };
}

/** Rule-based mapping of answers to the 9 library programs. First entry is the recommendation. */
export function recommendPrograms(a: OnboardingAnswers): { slugs: string[]; reasons: string[] } {
  const reasons: string[] = [];
  const out: string[] = [];
  const push = (...s: string[]) => s.forEach((x) => { if (!out.includes(x)) out.push(x); });
  const d = a.days_per_week;
  const lowBack = a.constraints.includes("腰") || a.constraints.includes("膝");

  if (a.location === "家里") {
    if (a.goal === "减脂") { reasons.push("在家减脂，一只壶铃 20 分钟就能练完"); push("ranji-kettlebell-20min-3x"); }
    else if (a.goal === "增肌") { reasons.push("在家增肌，弹力带能给到持续阻力"); push("ranji-band-fullbody-3x"); }
    else if (a.goal === "变强壮") { reasons.push("在家变强，零器械分级进阶，达标就升级"); push("ranji-bodyweight-progression-3x"); }
    else { reasons.push("只在家练，优先无器械方案"); push("ranji-home-bodyweight-3x"); }
    push(...HOME_PROGRAM_SLUGS);
    reasons.push("另外两套居家计划也适合你：没有器械就选零器械进阶");
  } else if (a.goal === "减脂") {
    if (a.experience === "新手" || d <= 4) { reasons.push("减脂 + 每周 3–4 练，循环训练最容易坚持"); push("ranji-fatloss-circuit-3x", "coach-a-fatloss-40d-2026"); }
    else { reasons.push("有基础且能练 5 天以上，用新版 40 天紧急减脂计划"); push("coach-a-fatloss-40d-2026", "ranji-fatloss-circuit-3x"); }
  } else if (a.goal === "增肌") {
    if (a.experience === "新手") {
      reasons.push("新手增肌，先用动作精简的新手四分化或全身方案打好基础");
      if (d >= 4 && a.session_minutes >= 45) push("coach-a-4split-beginner", "ranji-fullbody-3x"); else push("ranji-fullbody-3x", "coach-a-4split-beginner");
    } else if (a.experience === "进阶" && d >= 6) { reasons.push("进阶且每周 6 练，推拉腿高频"); push("ranji-ppl-6x", "coach-a-3split-linear"); }
    else if (d >= 5) { reasons.push("每周 5 练以上，三分化线性进阶"); push("coach-a-3split-linear", "ranji-upper-lower-4x"); }
    else if (d === 4) { reasons.push("每周 4 练，上下肢分化最均衡"); push("ranji-upper-lower-4x", "coach-a-3split-linear"); }
    else { reasons.push("每周 3 练以内，全身训练效率最高"); push("ranji-fullbody-3x", "ranji-upper-lower-4x"); }
  } else if (a.goal === "变强壮") {
    if (a.experience === "新手" || lowBack) { reasons.push(lowBack ? "腰/膝不适，先避开大重量杠铃方案" : "新手先打好动作基础"); push("ranji-fullbody-3x", "ranji-5x5-strength"); }
    else { reasons.push("力量目标，5×5 线性进阶"); push("ranji-5x5-strength", "ranji-upper-lower-4x"); }
  } else {
    if (a.experience !== "新手" && d >= 4) { reasons.push("保持健康，每周 4 练上下肢分化"); push("ranji-upper-lower-4x", "ranji-fullbody-3x"); }
    else { reasons.push("保持健康，每周 3 次全身训练就够"); push("ranji-fullbody-3x", "ranji-home-bodyweight-3x"); }
  }

  if (a.location === "都有") push("ranji-bodyweight-progression-3x", "ranji-home-bodyweight-3x");
  if (lowBack && out[0] === "ranji-5x5-strength") { out.shift(); out.push("ranji-5x5-strength"); }
  if (a.session_minutes <= 30 && a.location !== "家里" && out[0] !== "ranji-home-bodyweight-3x") {
    reasons.push("每次只有 30 分钟，可以先用居家徒手方案过渡");
    push("ranji-home-bodyweight-3x");
  }
  push("ranji-fullbody-3x");
  return { slugs: out.slice(0, 4), reasons };
}

/** Desensitized context for the model: no name/email; numbers bucketed. */
export function buildOnboardingAiContext(a: OnboardingAnswers, programTitle: string, kcal: number, protein: number, programDays: number | null = null) {
  return {
    goal: a.goal,
    experience: a.experience,
    available_days_per_week: a.days_per_week,
    program_days_per_week: programDays ?? a.days_per_week,
    session_minutes: a.session_minutes,
    location: a.location,
    gender: a.gender,
    age_range: `${Math.floor(a.age / 10) * 10}多岁`,
    height_cm_approx: Math.round(a.height_cm / 5) * 5,
    weight_kg_approx: Math.round(a.weight_kg / 5) * 5,
    activity_level: a.activity_level,
    constraints: a.constraints,
    program: programTitle,
    target_calories_approx: Math.round(kcal / 50) * 50,
    target_protein_approx: Math.round(protein / 5) * 5
  };
}
