import { formatLocalDate } from "@/lib/shared/date";
import type {
  Exercise,
  GoalType,
  TrainingLog,
  TrainingPlan,
  TrainingPlanDay,
  TrainingPlanExercise,
  TrainingType,
  UserSettings
} from "@/lib/shared/types";

export const trainingPlanDraftStorageKey = "fitlog.training_plan_draft.v1";

type PlanTemplate = {
  focus: string;
  muscleGroups: string[];
  intensity: string;
  cardio: string;
};

type BuildTrainingPlanInput = {
  settings: UserSettings;
  exercises: Exercise[];
  recentLogs: TrainingLog[];
};

const dayLabels = ["第 1 天", "第 2 天", "第 3 天", "第 4 天", "第 5 天", "第 6 天"];

export function buildTrainingPlanSettingsSignature(settings: Pick<UserSettings, "goal" | "goal_detail" | "activity_level" | "training_experience" | "training_days_per_week" | "injury_note">) {
  return JSON.stringify({
    goal: settings.goal,
    goal_detail: normalizeSignatureText(settings.goal_detail),
    activity_level: settings.activity_level,
    training_experience: settings.training_experience,
    training_days_per_week: clampDays(settings.training_days_per_week || defaultTrainingDays(settings.goal)),
    injury_note: normalizeSignatureText(settings.injury_note)
  });
}

export function buildRuleBasedTrainingPlan({ settings, exercises, recentLogs }: BuildTrainingPlanInput): TrainingPlan {
  const daysPerWeek = clampDays(settings.training_days_per_week || defaultTrainingDays(settings.goal));
  const templates = buildTemplates(settings.goal, daysPerWeek);
  const recentTrainingCount = countRecentTrainingDays(recentLogs);
  const usedNames = new Set<string>();
  const watchouts = buildWatchouts(settings);

  const days = templates.slice(0, daysPerWeek).map((template, index) =>
    buildPlanDay({
      template,
      index,
      settings,
      exercises,
      usedNames
    })
  );

  return {
    title: `${settings.goal} · ${daysPerWeek} 天训练计划`,
    summary: buildSummary(settings, daysPerWeek, recentTrainingCount),
    goal: settings.goal,
    activity_level: settings.activity_level,
    experience: settings.training_experience,
    training_days_per_week: daysPerWeek,
    recent_training_count: recentTrainingCount,
    days,
    watchouts,
    settings_signature: buildTrainingPlanSettingsSignature(settings),
    generated_by: "rules",
    model: "local-rules",
    used_fallback: false,
    generated_at: new Date().toISOString()
  };
}

function normalizeSignatureText(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 300);
}

function buildPlanDay({
  template,
  index,
  settings,
  exercises,
  usedNames
}: {
  template: PlanTemplate;
  index: number;
  settings: UserSettings;
  exercises: Exercise[];
  usedNames: Set<string>;
}): TrainingPlanDay {
  const targetCount = settings.training_experience === "进阶" ? 6 : settings.training_experience === "有基础" ? 5 : 4;
  const picked: TrainingPlanExercise[] = [];

  for (const muscleGroup of template.muscleGroups) {
    const exercise = pickExercise(exercises, muscleGroup, "力量训练", settings.injury_note, usedNames);
    if (exercise) {
      picked.push(toPlanExercise(exercise, settings, template.intensity));
      usedNames.add(exercise.name);
    }
  }

  for (const muscleGroup of template.muscleGroups) {
    if (picked.length >= targetCount) break;
    const exercise = pickExercise(exercises, muscleGroup, "力量训练", settings.injury_note, usedNames);
    if (exercise) {
      picked.push(toPlanExercise(exercise, settings, template.intensity));
      usedNames.add(exercise.name);
    }
  }

  if (settings.goal === "减脂" && picked.length < targetCount) {
    const cardio = pickExercise(exercises, "全身", "有氧运动", settings.injury_note, usedNames);
    if (cardio) {
      picked.push(toPlanExercise(cardio, settings, "中等强度"));
      usedNames.add(cardio.name);
    }
  }

  return {
    day_index: index + 1,
    day_label: dayLabels[index] ?? `第 ${index + 1} 天`,
    focus: template.focus,
    muscle_groups: template.muscleGroups,
    duration_minutes: picked.reduce((sum, exercise) => sum + exercise.duration_minutes, 0),
    intensity: template.intensity,
    exercises: picked,
    cardio: template.cardio,
    tips: buildDayTips(settings, template)
  };
}

function pickExercise(
  exercises: Exercise[],
  muscleGroup: string,
  trainingType: TrainingType,
  injuryNote: string,
  usedNames: Set<string>
) {
  const candidates = exercises
    .filter((exercise) => normalizeTrainingType(exercise.training_type) === trainingType)
    .filter((exercise) => matchesMuscleGroup(exercise.muscle_group, muscleGroup))
    .filter((exercise) => !usedNames.has(exercise.name))
    .filter((exercise) => !shouldAvoidForInjury(exercise.name, injuryNote));

  if (candidates.length) return candidates[0];

  const fallback = exercises
    .filter((exercise) => matchesMuscleGroup(exercise.muscle_group, muscleGroup))
    .filter((exercise) => !usedNames.has(exercise.name))
    .filter((exercise) => !shouldAvoidForInjury(exercise.name, injuryNote));

  if (fallback.length) return fallback[0];

  return exercises.find((exercise) => !usedNames.has(exercise.name)) ?? null;
}

function toPlanExercise(exercise: Exercise, settings: UserSettings, intensity: string): TrainingPlanExercise {
  const trainingType = normalizeTrainingType(exercise.training_type);
  const isCardio = trainingType === "有氧运动";
  const sets = isCardio ? 1 : settings.training_experience === "进阶" ? 4 : 3;
  const reps = isCardio ? 1 : settings.goal === "增肌" ? 10 : 12;
  const restSeconds = isCardio ? 0 : intensity === "偏重强度" ? 120 : intensity === "中等强度" ? 90 : 60;

  return {
    name: exercise.name,
    muscle_group: exercise.muscle_group,
    training_type: trainingType,
    equipment: exercise.equipment,
    sets,
    reps,
    reps_label: isCardio ? "20-30 分钟" : settings.goal === "增肌" ? "8-12 次" : "10-15 次",
    duration_minutes: isCardio ? 25 : 8,
    rest_seconds: restSeconds,
    note: buildExerciseNote(exercise, settings, restSeconds)
  };
}

function buildExerciseNote(exercise: Exercise, settings: UserSettings, restSeconds: number) {
  const restText = restSeconds ? `组间休息 ${restSeconds} 秒。` : "保持可以完整说短句的有氧强度。";
  const goalText =
    settings.goal === "增肌"
      ? "动作质量稳定后再逐步加重量。"
      : settings.goal === "减脂"
        ? "控制节奏，不要为了消耗热量牺牲动作质量。"
        : "保持稳定训练量，优先动作标准。";

  return `计划推荐：${exercise.tips || exercise.precautions || "保持动作稳定。"} ${restText}${goalText}`;
}

function buildTemplates(goal: GoalType, daysPerWeek: number): PlanTemplate[] {
  const cardioForCut = goal === "减脂" ? "训练后快走或椭圆机 15-25 分钟。" : "可选 10-15 分钟低强度有氧收尾。";

  if (daysPerWeek <= 1) {
    return [{ focus: "全身基础力量", muscleGroups: ["胸", "背", "腿", "核心"], intensity: "中等强度", cardio: cardioForCut }];
  }

  if (daysPerWeek === 2) {
    return [
      { focus: "上肢力量", muscleGroups: ["胸", "背", "肩", "手臂"], intensity: "中等强度", cardio: cardioForCut },
      { focus: "下肢臀腿 + 核心", muscleGroups: ["腿", "臀", "核心"], intensity: "中等强度", cardio: cardioForCut }
    ];
  }

  if (daysPerWeek === 3) {
    return goal === "减脂"
      ? [
          { focus: "全身力量 A", muscleGroups: ["胸", "背", "腿", "核心"], intensity: "中等强度", cardio: "训练后快走 20-30 分钟。" },
          { focus: "上肢 + 有氧", muscleGroups: ["背", "肩", "手臂", "核心"], intensity: "中等强度", cardio: "训练后椭圆机 20 分钟。" },
          { focus: "臀腿 + 核心", muscleGroups: ["腿", "臀", "核心"], intensity: "中等强度", cardio: "训练后坡度走 15-20 分钟。" }
        ]
      : [
          { focus: "推：胸肩三头", muscleGroups: ["胸", "肩", "三头"], intensity: "偏重强度", cardio: "可选 10 分钟轻有氧热身。" },
          { focus: "拉：背二头", muscleGroups: ["背", "二头"], intensity: "偏重强度", cardio: "可选 10 分钟轻有氧热身。" },
          { focus: "腿臀 + 核心", muscleGroups: ["腿", "臀", "核心"], intensity: "偏重强度", cardio: "训练后拉伸 8-10 分钟。" }
        ];
  }

  if (daysPerWeek === 4) {
    return [
      { focus: "胸 + 三头", muscleGroups: ["胸", "三头"], intensity: "偏重强度", cardio: cardioForCut },
      { focus: "背 + 二头", muscleGroups: ["背", "二头"], intensity: "偏重强度", cardio: cardioForCut },
      { focus: "腿臀", muscleGroups: ["腿", "臀"], intensity: "偏重强度", cardio: "训练后拉伸 8-10 分钟。" },
      { focus: "肩 + 核心", muscleGroups: ["肩", "核心"], intensity: "中等强度", cardio: cardioForCut }
    ];
  }

  return [
    { focus: "胸部主训练", muscleGroups: ["胸", "三头"], intensity: "偏重强度", cardio: cardioForCut },
    { focus: "背部主训练", muscleGroups: ["背", "二头"], intensity: "偏重强度", cardio: cardioForCut },
    { focus: "腿臀主训练", muscleGroups: ["腿", "臀"], intensity: "偏重强度", cardio: "训练后拉伸 8-10 分钟。" },
    { focus: "肩 + 手臂", muscleGroups: ["肩", "二头", "三头"], intensity: "中等强度", cardio: cardioForCut },
    { focus: "核心 + 有氧恢复", muscleGroups: ["核心", "全身"], intensity: "轻中等强度", cardio: "低强度有氧 25-35 分钟。" },
    { focus: "弱项补充", muscleGroups: ["背", "臀", "核心"], intensity: "轻中等强度", cardio: "训练后拉伸 10 分钟。" }
  ];
}

function buildSummary(settings: UserSettings, daysPerWeek: number, recentTrainingCount: number) {
  const goalText =
    settings.goal === "增肌"
      ? "以渐进超负荷和充足恢复为主"
      : settings.goal === "减脂"
        ? "以力量保肌肉，配合中低强度有氧扩大热量缺口"
        : "以稳定训练频率和动作质量为主";

  return `按你的目标「${settings.goal}」、${settings.training_experience}水平和每周 ${daysPerWeek} 天训练安排：${goalText}。${recentTrainingSentence(recentTrainingCount)}`;
}

function recentTrainingSentence(count: number) {
  return `最近 7 天已有 ${count} 天训练记录，计划可以按疲劳程度前后调换。`;
}

/** QA2 #8: a saved plan keeps its exercises, but "最近 7 天 N 天" must reflect today's logs, not generation time. */
export function withLiveRecentTraining<T extends { summary: string; recent_training_count: number }>(plan: T, logs: TrainingLog[]): T {
  const count = countRecentTrainingDays(logs);
  if (count === plan.recent_training_count) return plan;
  return { ...plan, recent_training_count: count, summary: plan.summary.replace(/最近 7 天已有 \d+ 天训练记录，计划可以按疲劳程度前后调换。/, recentTrainingSentence(count)) };
}

function buildWatchouts(settings: UserSettings) {
  const watchouts = [
    "每次训练前热身 5-10 分钟，第一组用轻重量找动作轨迹。",
    "训练记录里的重量先保守填写，动作稳定后再逐步增加。",
    "如果出现锐痛、麻木或关节不适，停止该动作并调整。"
  ];

  if (settings.injury_note.trim()) {
    watchouts.push(`已记录伤病/忌口备注：${settings.injury_note.trim()}。涉及不适部位的动作先降重量或替换。`);
  }

  if (settings.goal === "增肌") {
    watchouts.push("增肌期优先保证蛋白质和睡眠，不建议连续两天高强度训练同一肌群。");
  }

  if (settings.goal === "减脂") {
    watchouts.push("减脂期不要只加有氧，力量训练用于保留肌肉和基础代谢。");
  }

  return watchouts;
}

function buildDayTips(settings: UserSettings, template: PlanTemplate) {
  const tips = [`目标部位：${template.muscleGroups.join("、")}。`, `训练强度：${template.intensity}。`];
  if (template.cardio) tips.push(template.cardio);
  if (settings.goal === "增肌") tips.push("主动作最后 1-2 组保留 1-2 次余力。");
  if (settings.goal === "减脂") tips.push("组间休息不要过长，保持心率但不要动作变形。");
  return tips;
}

function matchesMuscleGroup(actual: string, target: string) {
  if (target === "全身") return actual === "全身" || actual === "核心";
  if (target === "手臂") return ["手臂", "二头", "三头"].includes(actual);
  if (target === "腿臀") return ["腿", "臀"].includes(actual);
  return actual === target;
}

function shouldAvoidForInjury(exerciseName: string, injuryNote: string) {
  const note = injuryNote.toLowerCase();
  if (!note) return false;

  if (/(膝|knee)/i.test(note) && /(深蹲|箭步|腿举|哈克|跳)/.test(exerciseName)) return true;
  if (/(腰|腰椎|下背|lower back)/i.test(note) && /(硬拉|杠铃划船|深蹲)/.test(exerciseName)) return true;
  if (/(肩|shoulder)/i.test(note) && /(推举|前平举|上斜|面拉)/.test(exerciseName)) return true;
  return false;
}

export function countRecentTrainingDays(logs: TrainingLog[]) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 6);
  const cutoffText = formatLocalDate(cutoff); // QA2 #12: local date, not UTC
  return new Set(logs.filter((log) => log.date >= cutoffText).map((log) => log.date)).size;
}

function normalizeTrainingType(value: string): TrainingType {
  return ["力量训练", "有氧运动", "无氧运动", "拉伸"].includes(value) ? (value as TrainingType) : "力量训练";
}

function clampDays(value: number) {
  return Math.max(1, Math.min(6, Math.round(value || 3)));
}

function defaultTrainingDays(goal: GoalType) {
  return goal === "增肌" ? 4 : 3;
}
