import { getAiSettings } from "@/lib/server/repository";
import type { AiMode, Exercise, TrainingLog, TrainingPlan, TrainingType, UserSettings } from "@/lib/shared/types";

type TrainingPlanServiceResult = {
  plan: TrainingPlan;
  mode: AiMode;
  model: string;
  usedFallback: boolean;
  errorMessage?: string;
};

type AiPlanPatch = {
  title?: string;
  summary?: string;
  watchouts?: string[];
  days?: Array<{
    day_index?: number;
    focus?: string;
    intensity?: string;
    cardio?: string;
    tips?: string[];
    exercises?: Array<{
      name?: string;
      replacement_name?: string;
      sets?: number;
      reps?: number;
      reps_label?: string;
      duration_minutes?: number;
      rest_seconds?: number;
      note?: string;
    }>;
  }>;
};

const trainingPlanPrompt =
  "你是燃记 AI · FitLog 的私人健身教练。请基于给定的本地规则训练计划做个性化增强，不要凭空创造动作。你可以改标题、摘要、训练日重点、提示、组数次数建议、休息时间和备注；如果必须替换动作，只能使用 allowed_exercises 里的动作名，并写在 replacement_name。必须考虑用户目标：减脂重视力量保肌肉和适量有氧；增肌重视渐进超负荷、训练容量和恢复；维持重视稳定频率。必须考虑训练经验、每周训练天数、伤病备注和最近训练记录。不要给医疗诊断。只返回 JSON 对象，不要 Markdown。";
const aiRequestTimeoutMs = 18_000;

export async function generateAiEnhancedTrainingPlan(input: {
  rulePlan: TrainingPlan;
  settings: UserSettings;
  exercises: Exercise[];
  recentLogs: TrainingLog[];
}): Promise<TrainingPlanServiceResult> {
  const settings = getTrainingPlanAiSettings();
  const basePlan = {
    ...input.rulePlan,
    generated_at: new Date().toISOString()
  };

  if (!settings.api_key || settings.mode === "mock") {
    return {
      plan: markFallback(basePlan, settings.model || "local-rules"),
      mode: settings.mode,
      model: settings.model || "local-rules",
      usedFallback: true,
      errorMessage: "文本 AI 未配置，已使用本地规则生成训练计划。"
    };
  }

  try {
    const patch =
      settings.mode === "openai-compatible"
        ? await generateWithOpenAICompatible(input, settings)
        : await generateWithOpenAI(input, settings);
    const plan = applyAiPlanPatch(input.rulePlan, patch, input.exercises, settings.model);

    return {
      plan,
      mode: settings.mode,
      model: settings.model,
      usedFallback: false
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "AI 训练计划生成失败";
    return {
      plan: {
        ...markFallback(basePlan, settings.model || "local-rules"),
        watchouts: [`${errorMessage}，已使用本地规则生成训练计划。`, ...basePlan.watchouts]
      },
      mode: settings.mode,
      model: settings.model || "local-rules",
      usedFallback: true,
      errorMessage
    };
  }
}

function getTrainingPlanAiSettings() {
  const settings = getAiSettings();
  const mode = normalizeAiMode(settings.text_mode);

  return {
    mode,
    api_key: mode !== "mock" ? settings.text_api_key : "",
    base_url: settings.text_base_url || "https://api.openai.com/v1",
    model: settings.text_model || (mode === "openai" ? "gpt-4.1-mini" : "mock")
  };
}

async function generateWithOpenAICompatible(
  input: { rulePlan: TrainingPlan; settings: UserSettings; exercises: Exercise[]; recentLogs: TrainingLog[] },
  settings: { api_key: string; base_url: string; model: string }
) {
  const baseUrl = settings.base_url.replace(/\/$/, "");
  const body = {
    model: settings.model,
    messages: [
      {
        role: "user",
        content: `${trainingPlanPrompt}\n\n上下文：\n${JSON.stringify(buildTrainingPlanContext(input), null, 2)}\n\n返回格式：{\"title\":\"\",\"summary\":\"\",\"days\":[{\"day_index\":1,\"focus\":\"\",\"intensity\":\"\",\"cardio\":\"\",\"tips\":[\"\"],\"exercises\":[{\"name\":\"原动作名\",\"replacement_name\":\"可选，必须来自 allowed_exercises\",\"sets\":3,\"reps\":12,\"reps_label\":\"10-15 次\",\"duration_minutes\":8,\"rest_seconds\":90,\"note\":\"\"}]}],\"watchouts\":[\"\"]}`
      }
    ],
    response_format: { type: "json_object" },
    temperature: 0.2
  };

  let response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok && (response.status === 400 || response.status === 422)) {
    response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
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

  return JSON.parse(stripJsonFence(extractChatCompletionText(await response.json()))) as AiPlanPatch;
}

async function generateWithOpenAI(
  input: { rulePlan: TrainingPlan; settings: UserSettings; exercises: Exercise[]; recentLogs: TrainingLog[] },
  settings: { api_key: string; model: string }
) {
  const response = await fetchWithTimeout("https://api.openai.com/v1/responses", {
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
              text: `${trainingPlanPrompt}\n\n上下文：\n${JSON.stringify(buildTrainingPlanContext(input), null, 2)}`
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

  return JSON.parse(stripJsonFence(extractResponseText(await response.json()))) as AiPlanPatch;
}

function buildTrainingPlanContext({
  rulePlan,
  settings,
  exercises,
  recentLogs
}: {
  rulePlan: TrainingPlan;
  settings: UserSettings;
  exercises: Exercise[];
  recentLogs: TrainingLog[];
}) {
  const plannedMuscles = new Set(rulePlan.days.flatMap((day) => day.muscle_groups));
  return {
    user: {
      goal: settings.goal,
      goal_detail: settings.goal_detail,
      height_cm: settings.height_cm,
      weight_kg: settings.weight_kg,
      age: settings.age,
      gender: settings.gender,
      activity_level: settings.activity_level,
      training_experience: settings.training_experience,
      training_days_per_week: settings.training_days_per_week,
      dietary_preference: settings.dietary_preference,
      injury_note: settings.injury_note
    },
    current_rule_plan: rulePlan,
    recent_training_logs: recentLogs.slice(0, 20).map((log) => ({
      date: log.date,
      training_type: log.training_type,
      muscle_group: log.muscle_group,
      exercise_name: log.exercise_name,
      sets: log.sets,
      reps: log.reps,
      weight_kg: log.weight_kg,
      duration_minutes: log.duration_minutes
    })),
    allowed_exercises: exercises
      .filter((exercise) => plannedMuscles.has(exercise.muscle_group) || exercise.muscle_group === "全身")
      .slice(0, 120)
      .map((exercise) => ({
        name: exercise.name,
        muscle_group: exercise.muscle_group,
        training_type: exercise.training_type,
        equipment: exercise.equipment,
        difficulty: exercise.difficulty,
        tips: exercise.tips
      }))
  };
}

function applyAiPlanPatch(rulePlan: TrainingPlan, patch: AiPlanPatch, exercises: Exercise[], model: string): TrainingPlan {
  const exerciseByName = new Map(exercises.map((exercise) => [exercise.name, exercise]));
  const usedNames = new Set<string>();
  const patchedDays = rulePlan.days.map((day) => {
    const dayPatch = patch.days?.find((candidate) => candidate.day_index === day.day_index);
    const exercisePatches = dayPatch?.exercises ?? [];
    const nextExercises = day.exercises.map((exercise) => {
      const exercisePatch = exercisePatches.find((candidate) => candidate.name === exercise.name);
      const replacementName = cleanText(exercisePatch?.replacement_name, 80);
      const replacement = replacementName ? exerciseByName.get(replacementName) : null;
      const canReplace = replacement && !usedNames.has(replacement.name);
      const baseExercise = canReplace
        ? {
            ...exercise,
            name: replacement.name,
            muscle_group: replacement.muscle_group,
            training_type: normalizeTrainingType(replacement.training_type),
            equipment: replacement.equipment
          }
        : exercise;
      usedNames.add(baseExercise.name);

      return {
        ...baseExercise,
        sets: clampInteger(exercisePatch?.sets, baseExercise.sets, 1, 6),
        reps: clampInteger(exercisePatch?.reps, baseExercise.reps, 1, 30),
        reps_label: cleanText(exercisePatch?.reps_label, 24) || baseExercise.reps_label,
        duration_minutes: clampInteger(exercisePatch?.duration_minutes, baseExercise.duration_minutes, 3, 60),
        rest_seconds: clampInteger(exercisePatch?.rest_seconds, baseExercise.rest_seconds, 0, 240),
        note: cleanText(exercisePatch?.note, 220) || baseExercise.note
      };
    });

    return {
      ...day,
      focus: cleanText(dayPatch?.focus, 80) || day.focus,
      intensity: cleanText(dayPatch?.intensity, 40) || day.intensity,
      cardio: cleanText(dayPatch?.cardio, 100) || day.cardio,
      exercises: nextExercises,
      duration_minutes: nextExercises.reduce((sum, exercise) => sum + exercise.duration_minutes, 0),
      tips: cleanList(dayPatch?.tips, 6, 120, day.tips)
    };
  });

  return {
    ...rulePlan,
    title: cleanText(patch.title, 80) || rulePlan.title,
    summary: cleanText(patch.summary, 500) || rulePlan.summary,
    days: patchedDays,
    watchouts: cleanList(patch.watchouts, 8, 160, rulePlan.watchouts),
    generated_by: "ai",
    model,
    used_fallback: false,
    generated_at: new Date().toISOString()
  };
}

function markFallback(plan: TrainingPlan, model: string): TrainingPlan {
  return {
    ...plan,
    generated_by: "rules",
    model: model || "local-rules",
    used_fallback: true,
    generated_at: new Date().toISOString()
  };
}

function cleanList(value: unknown, maxItems: number, maxLength: number, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const next = value
    .map((item) => cleanText(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
  return next.length ? next : fallback;
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength) : "";
}

function clampInteger(value: unknown, fallback: number, min: number, max: number) {
  const next = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(next)) return fallback;
  return Math.max(min, Math.min(max, Math.round(next)));
}

function normalizeTrainingType(value: string): TrainingType {
  return ["力量训练", "有氧运动", "无氧运动", "拉伸"].includes(value) ? (value as TrainingType) : "力量训练";
}

function normalizeAiMode(mode: string): AiMode {
  if (mode === "openai" || mode === "openai-compatible") return mode;
  if (mode === "compatible") return "openai-compatible";
  return "mock";
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), aiRequestTimeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("AI 训练计划生成超时");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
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
