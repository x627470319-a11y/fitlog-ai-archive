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

// An empty card means the library has only written instructions for this variation.
// This also protects older saved plans that carry the URL of a different exercise.
const cardsWithoutMatchingVideo = new Map<string, string>();
for (const [names, card] of [
  [["上斜卧推", "杠铃上斜卧推", "上斜杠铃卧推"], "chest/incline-bench-press"],
  [["夹胸", "绳索夹胸", "龙门架夹胸", "绳索飞鸟"], ""],
  [["史密斯上斜卧推", "史密斯肩推", "史密斯下拉"], ""],
  [["绳索后踢", "杠铃臀推", "坐姿腿弯举", "站姿提踵", "单腿站姿提踵", "杠铃提拉", "俯身杠铃提拉", "颈后绳索臂屈伸", "单手绳索颈后臂屈伸", "直臂下压", "健腹轮", "凳上反向臂屈伸"], ""],
  [["钟摆深蹲"], "machines/pendulum-squat"],
  [["腰带深蹲"], "machines/belt-squat"],
  [["史密斯深蹲"], "machines/smith-machine-squat"],
  [["徒手深蹲"], "machines/bodyweight-squat"],
  [["器械侧平举"], "machines/machine-lateral-raise"],
  [["辅助双杠臂屈伸"], "machines/assisted-dip"],
  [["辅助引体向上"], "machines/assisted-pull-up"],
  [["沙袋弓步走"], "machines/sandbag-lunges"],
  [["腹肌卷腹机"], "machines/ab-crunch-machine"],
  [["GHD背伸"], "machines/ghd-back-extension"],
  [["胸托划船机"], "machines/chest-supported-row"]
] as const) {
  for (const name of names) cardsWithoutMatchingVideo.set(name, card ? `/exercise-media/${card}.png` : "");
}

export function reviewedDemoCard(name?: string | null) {
  return name ? cardsWithoutMatchingVideo.get(name.trim()) : undefined;
}
