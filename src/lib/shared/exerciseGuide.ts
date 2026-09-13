import type { Exercise } from "@/lib/shared/types";

export type ExerciseGuideKind =
  | "press"
  | "pull"
  | "row"
  | "squat"
  | "hinge"
  | "hip"
  | "shoulder"
  | "arm"
  | "core"
  | "cardio"
  | "anaerobic"
  | "stretch";

export type ExerciseGuideFrame = {
  title: string;
  text: string;
};

export type ExerciseGuide = {
  kind: ExerciseGuideKind;
  frames: ExerciseGuideFrame[];
  cues: string[];
};

const exactGuides: Record<string, Partial<ExerciseGuide>> = {
  杠铃卧推: {
    kind: "press",
    frames: [
      { title: "起始", text: "肩胛收紧，脚踩稳，杠铃在胸上方。" },
      { title: "下放", text: "杠铃下降到胸中下部，肘部略低于肩。" },
      { title: "推起", text: "胸部发力推回，手臂接近伸直。" }
    ]
  },
  哑铃卧推: {
    kind: "press",
    frames: [
      { title: "起始", text: "哑铃在胸侧上方，肩胛后缩下沉。" },
      { title: "下放", text: "沿胸侧下放，不让肩前侧顶住。" },
      { title: "推起", text: "双侧同步推起，顶端不碰撞。" }
    ]
  },
  引体向上: {
    kind: "pull",
    frames: [
      { title: "悬垂", text: "双手抓杆，肩胛先下沉。" },
      { title: "上拉", text: "肘部向身体两侧下拉，胸靠近杆。" },
      { title: "还原", text: "控制下放，不甩腿借力。" }
    ]
  },
  深蹲: {
    kind: "squat",
    frames: [
      { title: "站稳", text: "脚距略宽于肩，核心收紧。" },
      { title: "下蹲", text: "髋膝同时弯曲，膝盖跟脚尖方向一致。" },
      { title: "站起", text: "脚跟踩地，臀腿发力回到站姿。" }
    ]
  },
  硬拉: {
    kind: "hinge",
    frames: [
      { title: "准备", text: "杠铃贴近小腿，背部保持中立。" },
      { title: "拉起", text: "髋膝同时发力，杠铃沿腿上行。" },
      { title: "锁定", text: "站直即可，不要过度后仰。" }
    ]
  },
  臀桥: {
    kind: "hip",
    frames: [
      { title: "起始", text: "上背靠凳，脚跟踩稳。" },
      { title: "顶髋", text: "髋部上推，肋骨收住。" },
      { title: "收缩", text: "顶端夹臀，再控制下放。" }
    ]
  },
  波比跳: {
    kind: "anaerobic",
    frames: [
      { title: "下撑", text: "下蹲撑地，核心收紧。" },
      { title: "后跳", text: "双脚后跳成俯卧撑位，身体成直线。" },
      { title: "起跳", text: "收脚后向上跳起或站起。" }
    ]
  },
  跑步机: {
    kind: "cardio",
    frames: [
      { title: "热身", text: "从快走或慢跑开始。" },
      { title: "主段", text: "按目标速度、坡度或心率维持。" },
      { title: "冷身", text: "降速走 3-5 分钟。" }
    ]
  },
  胸肩拉伸: {
    kind: "stretch",
    frames: [
      { title: "固定", text: "手扶门框或墙面。" },
      { title: "前移", text: "身体缓慢前移，胸肩前侧拉伸。" },
      { title: "保持", text: "保持呼吸，不要硬压。" }
    ]
  }
};

export function getExerciseGuide(exercise: Exercise): ExerciseGuide {
  const exact = exactGuides[exercise.name];

  return {
    kind: exact?.kind ?? inferGuideKind(exercise),
    frames: exact?.frames ?? buildDefaultFrames(exercise),
    cues: buildCues(exercise)
  };
}

function inferGuideKind(exercise: Exercise): ExerciseGuideKind {
  const name = exercise.name;

  if (exercise.training_type === "有氧运动") return "cardio";
  if (exercise.training_type === "无氧运动") return "anaerobic";
  if (exercise.training_type === "拉伸") return "stretch";
  if (name.includes("划船")) return "row";
  if (name.includes("引体") || name.includes("下拉") || name.includes("面拉")) return "pull";
  if (name.includes("深蹲") || name.includes("腿举") || name.includes("腿屈伸") || name.includes("腿弯举") || name.includes("箭步") || name.includes("小腿提踵")) return "squat";
  if (name.includes("硬拉") || name.includes("背伸")) return "hinge";
  if (name.includes("臀桥") || name.includes("臀推") || name.includes("髋外展") || name.includes("髋内收")) return "hip";
  if (name.includes("反向蝴蝶")) return "shoulder";
  if (name.includes("推举") || name.includes("平举")) return "shoulder";
  if (name.includes("弯举") || name.includes("下压") || name.includes("臂屈伸")) return "arm";
  if (name.includes("卷腹") || name.includes("平板") || name.includes("转体") || name.includes("举腿")) return "core";
  if (name.includes("胸推") || name.includes("夹胸")) return "press";
  return "press";
}

function buildDefaultFrames(exercise: Exercise): ExerciseGuideFrame[] {
  const steps = splitText(exercise.steps);
  const fallback = getFallbackFrames(inferGuideKind(exercise));

  return [
    { title: "起始", text: steps[0] ?? fallback[0] },
    { title: "发力", text: steps[1] ?? fallback[1] },
    { title: "还原", text: steps[2] ?? fallback[2] }
  ];
}

function buildCues(exercise: Exercise) {
  const cues = [
    `目标：${exercise.muscle_group}`,
    `器械：${exercise.equipment}`,
    splitText(exercise.tips)[0] ?? "",
    splitText(exercise.common_mistakes)[0] ? `避错：${splitText(exercise.common_mistakes)[0]}` : ""
  ].filter(Boolean);

  return cues.slice(0, 4);
}

function splitText(value: string) {
  return value
    .split(/[；;。]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getFallbackFrames(kind: ExerciseGuideKind) {
  const frames: Record<ExerciseGuideKind, [string, string, string]> = {
    press: ["肩胛稳定，器械在胸侧上方。", "控制下放或靠近胸部。", "向上或向前推回起始位。"],
    pull: ["肩胛下沉，手臂伸展。", "肘部向下或向后拉。", "控制回到拉伸位。"],
    row: ["背部中立，手臂向前伸。", "肘部向后拉，肩胛夹紧。", "慢速还原，不圆背。"],
    squat: ["脚踩稳，核心收紧。", "髋膝同时弯曲，膝盖跟脚尖同向。", "臀腿发力站起。"],
    hinge: ["髋部后移，背部中立。", "沿身体轨迹拉起或伸髋。", "站直后控制还原。"],
    hip: ["上背稳定，脚跟踩稳。", "髋部向上伸展。", "顶端夹臀，控制下放。"],
    shoulder: ["核心收紧，肩部稳定。", "按目标轨迹上推或抬起。", "慢速下放，避免耸肩。"],
    arm: ["肘部固定，手腕中立。", "前臂完成弯举或伸肘。", "控制还原，避免借力。"],
    core: ["骨盆和肋骨稳定。", "腹部发力完成卷起或抗旋。", "慢速还原，保持呼吸。"],
    cardio: ["先热身，找到稳定节奏。", "保持目标强度和呼吸。", "降强度冷身。"],
    anaerobic: ["准备姿势稳定。", "快速完成主动作。", "控制落地或恢复。"],
    stretch: ["固定身体和支撑点。", "缓慢进入拉伸位置。", "保持呼吸，避免疼痛。"]
  };

  return frames[kind];
}
