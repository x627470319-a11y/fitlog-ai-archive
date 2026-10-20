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
    case "reps": return `${log.sets} 组 × ${log.reps} 次 · 徒手${log.weight_kg > 0 ? ` +${log.weight_kg} kg` : ""}${minutes}`;
    default: return `${log.sets} 组 × ${log.reps} 次 · ${log.weight_kg} kg${minutes}`;
  }
}
