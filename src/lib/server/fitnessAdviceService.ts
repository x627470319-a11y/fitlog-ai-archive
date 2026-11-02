import { getAiSettings } from "@/lib/server/repository";
import { buildCoachAdviceFromRules, normalizeCoachAdvice } from "@/lib/shared/coachAdvice";
import type { AiMode, CoachAdvice, DashboardData } from "@/lib/shared/types";

type AdviceServiceResult = {
  advice: CoachAdvice;
  mode: AiMode;
  model: string;
  usedFallback: boolean;
  errorMessage?: string;
};

const advicePrompt =
  "你是燃记 AI · FitLog 的私人健身饮食记录助手。请根据用户目标、身体数据、日常活动量、训练经验、饮食偏好/忌口、伤病限制、当天饮食明细、热量差、蛋白缺口、训练记录和本周训练覆盖，生成今天的饮食和训练建议。如果 assessment_status 是 incomplete，禁止把当前摄入与全天消耗直接比较，也禁止声称已经形成全天缺口或盈余；此时应优先提醒补齐记录，并只根据摄入目标余量、蛋白缺口和已有食物给下一餐建议。如果记录完整，热量差必须按区间解释，不要给出虚假的精确值。建议必须区分减脂、维持、增肌：减脂关注适度热量缺口、蛋白质和力量保持；增肌关注轻微热量盈余、蛋白质、碳水和渐进超负荷；维持关注热量平衡、恢复和长期稳定。输出要像教练给出的具体下一步，不要泛泛而谈。必须明确：今日优先动作、下一餐重点、训练重点。若用户提供了忌口或伤病限制，建议必须主动避开对应食物或训练风险。若饮食明细里出现高糖饮料、油炸、高脂肉类、低蛋白或蔬菜不足，要直接指出并给替代建议。不要给医疗诊断，不要夸大准确性，提醒用户所有热量和营养都是估算值。只返回 JSON 对象，不要输出 Markdown。";

export async function generateDailyFitnessAdvice(data: DashboardData): Promise<AdviceServiceResult> {
  const settings = getAdviceAiSettings();

  if (!settings.api_key || settings.mode === "mock") {
    return {
      advice: buildCoachAdviceFromRules(data, settings.mode, settings.model || "mock", false),
      mode: "mock",
      model: settings.model || "mock",
      usedFallback: settings.mode !== "mock"
    };
  }

  try {
    const advice =
      settings.mode === "openai-compatible"
        ? await generateWithOpenAICompatible(data, settings)
        : await generateWithOpenAI(data, settings);

    return {
      advice: normalizeCoachAdvice(advice, settings.mode, settings.model, false),
      mode: settings.mode,
      model: settings.model,
      usedFallback: false
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "AI 建议生成失败";
    const fallbackAdvice = buildCoachAdviceFromRules(data, settings.mode, settings.model || "mock", true);
    return {
      advice: {
        ...fallbackAdvice,
        watchouts: [`${errorMessage}，已使用本地规则生成建议。`, ...fallbackAdvice.watchouts]
      },
      mode: settings.mode,
      model: settings.model,
      usedFallback: true,
      errorMessage
    };
  }
}

function getAdviceAiSettings() {
  const settings = getAiSettings();
  const mode = normalizeAiMode(settings.text_mode);

  if (settings.text_api_key && mode !== "mock") {
    return {
      mode,
      api_key: settings.text_api_key,
      base_url: settings.text_base_url || "https://api.openai.com/v1",
      model: settings.text_model || "deepseek-ai/DeepSeek-V3.2"
    };
  }

  return {
    mode,
    api_key: "",
    base_url: settings.text_base_url || "https://api.openai.com/v1",
    model: settings.text_model || "mock"
  };
}

async function generateWithOpenAICompatible(
  data: DashboardData,
  settings: { api_key: string; base_url: string; model: string }
): Promise<Partial<CoachAdvice>> {
  const baseUrl = settings.base_url.replace(/\/$/, "");
  const body = {
    model: settings.model,
    messages: [
      {
        role: "user",
        content: `${advicePrompt}\n\n用户和今日数据：\n${JSON.stringify(buildAdviceContext(data), null, 2)}\n\n返回格式：{\"title\":\"\",\"summary\":\"\",\"priority_action\":\"\",\"next_meal\":\"\",\"training_focus\":\"\",\"diet_actions\":[\"\"],\"training_actions\":[\"\"],\"watchouts\":[\"\"]}`
      }
    ],
    response_format: { type: "json_object" },
    temperature: 0.2
  };

  let response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok && (response.status === 400 || response.status === 422)) {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.api_key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ...body, response_format: undefined })
    });
  }

  if (!response.ok) {
    throw new Error(`OpenAI-compatible API ${response.status}: ${await response.text()}`);
  }

  return JSON.parse(stripJsonFence(extractChatCompletionText(await response.json()))) as Partial<CoachAdvice>;
}

async function generateWithOpenAI(
  data: DashboardData,
  settings: { api_key: string; model: string }
): Promise<Partial<CoachAdvice>> {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: settings.model || "gpt-4.1-mini",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `${advicePrompt}\n\n用户和今日数据：\n${JSON.stringify(buildAdviceContext(data), null, 2)}`
            }
          ]
        }
      ],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API ${response.status}: ${await response.text()}`);
  }

  return JSON.parse(stripJsonFence(extractResponseText(await response.json()))) as Partial<CoachAdvice>;
}

function buildAdviceContext(data: DashboardData) {
  // QA2 #6: sessions = training days, so "4 exercises today" is not "4 of 3 planned sessions done".
  const weeklyTrainingCount = data.weekly_training_sessions ?? 0;
  const calorieBalance = Math.round(data.energy_balance.calorie_balance);
  const calorieDeficit = Math.round(data.energy_balance.calorie_deficit);
  const proteinGap = Math.max(0, Math.round(data.energy_balance.protein_gap));
  return {
    user_goal: {
      goal: data.settings.goal,
      goal_detail: data.settings.goal_detail,
      height_cm: data.settings.height_cm,
      weight_kg: data.settings.weight_kg,
      target_weight_kg: data.settings.target_weight_kg || data.settings.weight_kg,
      age: data.settings.age,
      gender: data.settings.gender,
      activity_level: data.settings.activity_level,
      training_experience: data.settings.training_experience,
      training_days_per_week: data.settings.training_days_per_week,
      dietary_preference: data.settings.dietary_preference,
      injury_note: data.settings.injury_note
    },
    targets: {
      calories: data.settings.target_calories,
      protein_g: data.settings.target_protein
    },
    today: {
      calories: data.today.calories,
      protein_g: data.today.protein,
      carbs_g: data.today.carbs,
      fat_g: data.today.fat,
      training_count: data.today.training_count,
      training_minutes: data.today.training_minutes,
      muscles: data.today.muscles,
      assessment_status: data.energy_balance.assessment_status,
      logged_main_meals: data.energy_balance.logged_main_meals,
      expected_main_meals: data.energy_balance.expected_main_meals,
      meal_completion_percent: data.energy_balance.meal_completion_percent,
      remaining_to_intake_target: data.energy_balance.remaining_to_target,
      calorie_balance: calorieBalance,
      calorie_balance_formula: "摄入热量 - 预计总消耗；正数为盈余，负数为缺口",
      calorie_balance_range: {
        low: data.energy_balance.calorie_balance_low,
        high: data.energy_balance.calorie_balance_high
      },
      calorie_deficit: calorieDeficit,
      protein_gap_g: proteinGap,
      goal_interpretation: interpretGoalStatus(data.settings.goal, calorieBalance, calorieDeficit, proteinGap),
      estimated_bmr: data.energy_balance.bmr,
      estimated_lifestyle_activity: data.energy_balance.lifestyle_activity_calories,
      estimated_non_exercise_burn: data.energy_balance.non_exercise_burn,
      estimated_exercise_burn: data.energy_balance.exercise_calories,
      estimated_total_burn: data.energy_balance.total_burn,
      food_logs: data.recent_food_logs.map((log) => ({
        date: log.date,
        meal_type: log.meal_type,
        calories: log.total_calories,
        protein_g: log.total_protein,
        carbs_g: log.total_carbs,
        fat_g: log.total_fat,
        items: log.items.map((item) => ({
          name: item.name,
          estimated_weight_g: item.estimated_weight_g,
          calories: item.calories,
          protein_g: item.protein,
          carbs_g: item.carbs,
          fat_g: item.fat
        }))
      })),
      training_logs: data.recent_training_logs.map((log) => ({
        date: log.date,
        training_type: log.training_type,
        muscle_group: log.muscle_group,
        exercise_name: log.exercise_name,
        duration_minutes: log.duration_minutes,
        sets: log.sets,
        reps: log.reps,
        weight_kg: log.weight_kg
      }))
    },
    week: {
      training_count: weeklyTrainingCount,
      muscle_coverage: data.weekly_training,
      planned_training_days: data.settings.training_days_per_week,
      remaining_training_sessions: Math.max(0, data.settings.training_days_per_week - weeklyTrainingCount)
    }
  };
}

function interpretGoalStatus(goal: string, calorieBalance: number, calorieDeficit: number, proteinGap: number) {
  const proteinText = proteinGap > 0 ? `蛋白还差约 ${proteinGap}g` : "蛋白基本达标";
  if (goal === "增肌") {
    const surplusGap = Math.max(0, 250 - calorieBalance);
    return surplusGap > 0
      ? `距离温和增肌盈余还差约 ${surplusGap} kcal，${proteinText}`
      : `已达到或接近增肌盈余，${proteinText}`;
  }
  if (goal === "维持") {
    return Math.abs(calorieBalance) <= 200
      ? `接近维持区间，${proteinText}`
      : `热量差约 ${calorieBalance} kcal，下一餐小幅修正，${proteinText}`;
  }
  if (calorieDeficit > 900) return `减脂缺口约 ${calorieDeficit} kcal，缺口偏大，${proteinText}`;
  if (calorieDeficit >= 300) return `减脂缺口约 ${calorieDeficit} kcal，方向合适，${proteinText}`;
  if (calorieBalance > 0) return `当前热量盈余约 ${calorieBalance} kcal，需要控油控糖，${proteinText}`;
  return `减脂缺口还不明显，${proteinText}`;
}

function normalizeAiMode(mode: string): AiMode {
  if (mode === "openai" || mode === "openai-compatible") return mode;
  if (mode === "compatible") return "openai-compatible";
  return "mock";
}

function stripJsonFence(text: string) {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractChatCompletionText(payload: unknown) {
  const data = payload as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((part) => part.text ?? "").join("");
  throw new Error("AI 返回内容为空");
}

function extractResponseText(payload: unknown) {
  const data = payload as {
    output_text?: string;
    output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  };

  if (typeof data.output_text === "string") return data.output_text;

  for (const output of data.output ?? []) {
    for (const content of output.content ?? []) {
      if (content.type === "output_text" && typeof content.text === "string") {
        return content.text;
      }
    }
  }

  throw new Error("AI 返回内容为空");
}

/**
 * One-line tip for the onboarding result page. `context` must already be desensitized
 * (no name/email, bucketed numbers) — see buildOnboardingAiContext.
 */
export async function generateOnboardingTip(context: Record<string, unknown>, fallback: string, accept: (tip: string) => boolean = () => true): Promise<{ tip: string; usedFallback: boolean; mode: AiMode; model: string }> {
  const settings = getAdviceAiSettings();
  if (!settings.api_key || settings.mode === "mock") {
    return { tip: fallback, usedFallback: settings.mode !== "mock", mode: "mock", model: settings.model || "mock" };
  }
  const prompt =
    "你是燃记 AI · FitLog 的健身教练。用户刚完成入门问卷，下面是脱敏后的概况和系统推荐的计划。请用一句中文（不超过 50 字）给出最重要的第一步建议，具体可执行，避开用户不适部位相关风险，不做医疗诊断。训练频率以 program_days_per_week（推荐计划的每周练次）为准，不要提出其他频次；若 available_days_per_week 更少，就建议按训练日顺序往下排、不用补练。只返回 JSON：{\"tip\":\"\"}";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let text = "";
    try {
      if (settings.mode === "openai-compatible") {
        const res = await fetch(`${settings.base_url.replace(/\/$/, "")}/chat/completions`, {
          method: "POST",
          signal: controller.signal,
          headers: { Authorization: `Bearer ${settings.api_key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: settings.model, temperature: 0.3, messages: [{ role: "user", content: `${prompt}\n\n${JSON.stringify(context)}` }] })
        });
        if (!res.ok) throw new Error(`API ${res.status}`);
        text = extractChatCompletionText(await res.json());
      } else {
        const res = await fetch("https://api.openai.com/v1/responses", {
          method: "POST",
          signal: controller.signal,
          headers: { Authorization: `Bearer ${settings.api_key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: settings.model || "gpt-4.1-mini", input: [{ role: "user", content: [{ type: "input_text", text: `${prompt}\n\n${JSON.stringify(context)}` }] }] })
        });
        if (!res.ok) throw new Error(`API ${res.status}`);
        text = extractResponseText(await res.json());
      }
    } finally {
      clearTimeout(timer);
    }
    let tip = "";
    try { tip = String((JSON.parse(stripJsonFence(text)) as { tip?: unknown }).tip ?? ""); } catch { tip = stripJsonFence(text); }
    tip = tip.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!tip) throw new Error("empty tip");
    if (!accept(tip)) throw new Error("tip contradicts plan");
    return { tip, usedFallback: false, mode: settings.mode, model: settings.model };
  } catch {
    return { tip: fallback, usedFallback: true, mode: settings.mode, model: settings.model };
  }
}
