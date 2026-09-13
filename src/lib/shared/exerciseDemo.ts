import type { Exercise } from "@/lib/shared/types";

type DemoExercise = Pick<Exercise, "muscle_group" | "training_type">;

export function getDefaultExerciseDemoMedia(exercise: DemoExercise) {
  if (exercise.training_type === "有氧运动") return "/exercise-demos/cardio.svg";
  if (exercise.training_type === "无氧运动") return "/exercise-demos/anaerobic.svg";
  if (exercise.training_type === "拉伸") return "/exercise-demos/stretch.svg";
  if (exercise.muscle_group === "背") return "/exercise-demos/strength-pull.svg";
  if (exercise.muscle_group === "腿") return "/exercise-demos/strength-leg.svg";
  if (exercise.muscle_group === "臀") return "/exercise-demos/strength-hip.svg";
  if (exercise.muscle_group === "核心") return "/exercise-demos/core.svg";
  if (["二头", "三头", "手臂"].includes(exercise.muscle_group)) return "/exercise-demos/strength-arm.svg";
  return "/exercise-demos/strength-push.svg";
}

export function hasRealExerciseMedia(url: string | null | undefined) {
  return Boolean(url && url.startsWith("/exercise-media/"));
}
