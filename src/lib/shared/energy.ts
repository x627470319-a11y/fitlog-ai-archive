import type { TrainingType, UserSettings } from "@/lib/shared/types";

export const activityLevels = ["久坐", "轻度活动", "中等活动", "高活动"] as const;

export type ActivityLevel = (typeof activityLevels)[number];

const activityMultipliers: Record<ActivityLevel, number> = {
  久坐: 1.2,
  轻度活动: 1.3,
  中等活动: 1.4,
  高活动: 1.55
};

const trainingMet: Record<TrainingType, number> = {
  力量训练: 5,
  有氧运动: 7,
  无氧运动: 8,
  拉伸: 2.3
};

export function normalizeActivityLevel(value: unknown): ActivityLevel {
  return activityLevels.includes(value as ActivityLevel) ? (value as ActivityLevel) : "轻度活动";
}

export function getActivityMultiplier(value: unknown) {
  return activityMultipliers[normalizeActivityLevel(value)];
}

export function calculateBmr(settings: Pick<UserSettings, "weight_kg" | "height_cm" | "age" | "gender">) {
  const sexAdjustment = settings.gender === "女" ? -161 : settings.gender === "男" ? 5 : -78;
  return 10 * settings.weight_kg + 6.25 * settings.height_cm - 5 * settings.age + sexAdjustment;
}

export function calculateDailyActivityCalories(settings: Pick<UserSettings, "weight_kg" | "height_cm" | "age" | "gender" | "activity_level">) {
  const bmr = calculateBmr(settings);
  return bmr * getActivityMultiplier(settings.activity_level);
}

export function estimateTrainingCalories(input: {
  training_type: TrainingType | string;
  duration_minutes: number;
  weight_kg: number;
}) {
  const met = trainingMet[input.training_type as TrainingType] ?? 5;
  // 日常活动估算已经覆盖静息消耗，这里只叠加训练带来的净消耗。
  return (Math.max(1, met - 1) * 3.5 * input.weight_kg * input.duration_minutes) / 200;
}

export function getLocalDayProgress(now = new Date(), timeZone = "Asia/Shanghai") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return Math.min(1, Math.max(0, (hour * 60 + minute) / (24 * 60)));
}

export function estimateBurnRange(totalBurn: number) {
  return {
    low: totalBurn * 0.88,
    high: totalBurn * 1.12
  };
}
