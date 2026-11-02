import type { Exercise, TrainingType } from "@/lib/shared/types";

/** Which fields a training log needs (QA #7). Matches the gym demo panel's GymLogMode. */
export type TrainingLogMode = "load" | "reps" | "hold" | "timed";

export function trainingLogMode(trainingType: TrainingType, exercise: Pick<Exercise, "equipment" | "suggested_reps"> | null | undefined): TrainingLogMode {
  if (trainingType === "有氧运动" || trainingType === "无氧运动") return "timed";
  if (trainingType === "拉伸") return "hold";
  if (!exercise) return "load";
  if (/秒/.test(exercise.suggested_reps || "")) return "hold";
  if ((exercise.equipment || "").trim() === "自重") return "reps";
  return "load";
}

export function formatTrainingAmount(mode: TrainingLogMode, log: { sets: number; reps: number; weight_kg: number; duration_minutes: number }) {
  const minutes = log.duration_minutes > 0 ? ` · ${log.duration_minutes} 分钟` : "";
  switch (mode) {
    case "timed": return log.duration_minutes > 0 ? `${log.duration_minutes} 分钟` : `${log.sets} 组`;
    case "hold": return `${log.sets} 组 × ${log.reps} 秒${minutes}`;
    case "reps": return `${log.sets} 组 · ${formatSetLoad(log.weight_kg, log.reps, "reps")}${minutes}`;
    default: return log.weight_kg > 0
      ? `${log.sets} 组 × ${log.reps} 次 · ${log.weight_kg} kg${minutes}`
      : `${log.sets} 组 · ${formatSetLoad(0, log.reps, "reps")}${minutes}`;
  }
}

/**
 * One set's dose for cards, buttons and history pills.
 * Bodyweight sets are stored with weight 0 but read as「自重 × 15 次」instead of「0kg × 15次」;
 * a weighted bodyweight move (e.g. 负重引体) reads「自重 +10 kg × 8 次」.
 */
export function formatSetLoad(weightKg: number, amount: number, mode: TrainingLogMode = "load"): string {
  const w = Number(weightKg) || 0;
  switch (mode) {
    case "hold": return `${amount} 秒`;
    case "timed": return `${amount} 分钟`;
    case "reps": return w > 0 ? `自重 +${w} kg × ${amount} 次` : `自重 × ${amount} 次`;
    default: return w > 0 ? `${w} kg × ${amount} 次` : `自重 × ${amount} 次`;
  }
}

/** Starting dial amount for a set: hold → plan seconds (fallback 30), timed → plan minutes (fallback 5), else 10 reps. */
export function defaultAmountForMode(mode: string, programReps?: number | null): number {
  if (mode === "hold") return programReps && programReps >= 5 ? programReps : 30;
  if (mode === "timed") return programReps && programReps > 0 ? programReps : 5;
  return 10;
}
