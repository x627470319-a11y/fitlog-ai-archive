import { detailedKind } from "./equipmentKinds";
import type { Exercise } from "@/lib/shared/types";
import { hasRealExerciseMedia } from "@/lib/shared/exerciseDemo";
import { type GymEquipment, type GymLogMode, type MachineKind } from "./demo";
import { gymAsset } from "./assets";

/** Equipment id of the floor mat zone (multi-instance: placements are "mat", "mat#2", …). */
export const MAT_ID = "mat";
/** Equipment id of the pull-up station (multi-instance like the mat). */
export const PULLUP_ID = "pullup";
/** Older layouts stored the bundled bodyweight card under this id; it now maps to the mat. */
export const LEGACY_IDS: Record<string, string> = { "equipment:自重": MAT_ID };
const PULLUP_STATION = new Set(["引体向上", "悬垂举腿"]);
const BENCH_BODYWEIGHT = new Set(["臂屈伸"]);

/** Bodyweight moves log reps only; holds/stretches (suggested in 秒) log seconds; cardio logs minutes. */
export function gymLogMode(exercise: Pick<Exercise, "equipment" | "training_type" | "suggested_reps">): GymLogMode {
  const suggested = exercise.suggested_reps ?? "";
  const bodyweight = exercise.equipment.trim() === "自重";
  if (/秒/.test(suggested) && !/次|分钟/.test(suggested)) return "hold";
  if (["有氧运动", "拉伸"].includes(exercise.training_type)) return "timed";
  if (bodyweight) return "reps";
  return "load";
}

const PREFERRED_FIRST: Record<string, string[]> = {
  dumbbells: ["二头弯举", "哑铃推举", "侧平举", "高脚杯深蹲", "单腿硬拉", "Y字侧平举"],
  squat: ["杠铃深蹲", "颈前深蹲", "罗马尼亚硬拉", "硬拉", "杠铃划船", "杠铃推举"],
  bench: ["杠铃卧推", "上斜卧推", "哑铃卧推", "哑铃上斜卧推", "仰卧臂屈伸", "保加利亚深蹲"],
};

export function buildGymCatalog(exercises: readonly Exercise[]): GymEquipment[] {
  const groups = new Map<string, GymEquipment>();
  function add(exercise: Exercise, id: string, name: string, kind: MachineKind) {
    let group = groups.get(id);
    if (!group) {
      group = {id, name, kind, size:gymAsset(kind).size, note:kind === "generic" ? "通用模型 · 来自训练库" : kind === "mat" ? "徒手训练 · 可摆放多块" : kind === "pullup" ? "徒手训练 · 可摆放多个" : "来自训练库", actions:[]};
      groups.set(id, group);
    }
    if (!group.actions.some(a => a.id === String(exercise.id))) group.actions.push({
      id:String(exercise.id), name:exercise.name,
      image:hasRealExerciseMedia(exercise.demo_media_url) ? exercise.demo_media_url : undefined,
      timed:["有氧运动", "拉伸"].includes(exercise.training_type), mode:gymLogMode(exercise), steps:exercise.steps
    });
  }
  for (const exercise of exercises) {
    const eq = exercise.equipment.trim();
    if (eq === "哑铃") add(exercise, "dumbbells", "哑铃架", "dumbbells");
    else if (eq === "杠铃") add(exercise, "squat", "杠铃训练架", "squat");
    else if (eq === "绳索") add(exercise, "cable", "龙门架", "cable");
    else if (eq === "史密斯机") add(exercise, "smith", "史密斯机", "smith");
    else if (eq === "跑步机") add(exercise, "treadmill", "跑步机", "treadmill");
    else if (eq === "固定器械") {
      // The older library has a broad equipment category; only map known names.
      const known: Record<string, [string, string, MachineKind]> = {
        "高位下拉":["lat", "高位下拉机", "lat"], "坐姿划船":["row", "坐姿划船机", "row"],
        "对握高位下拉":["lat", "高位下拉机", "lat"], "单臂器械划船":["row", "坐姿划船机", "row"], "开肘坐姿划船":["row", "坐姿划船机", "row"],
        "腿举":["equipment:腿举机", "腿举机", "leg-press"], "腿屈伸":["equipment:腿屈伸机", "腿屈伸机", "leg-extension"],
        "腿弯举":["equipment:腿弯举机", "腿弯举机", "leg-curl"]
      };
      const match = known[exercise.name];
      if (match) add(exercise, ...match);
      else add(exercise, `exercise:${exercise.id}`, `${exercise.name}训练位`, "generic");
    } else if (eq === "自重") {
      // Bar work belongs on the pull-up station, dips on the bench; everything else is floor work on a mat.
      if (PULLUP_STATION.has(exercise.name)) add(exercise, PULLUP_ID, "单杠站", "pullup");
      else if (BENCH_BODYWEIGHT.has(exercise.name)) add(exercise, "bench", "训练凳", "bench");
      else add(exercise, MAT_ID, "垫上训练区", "mat");
    } else add(exercise, `equipment:${eq || "未分类"}`, eq || "未分类训练位", detailedKind(eq) ?? "generic");
    // A bench is an additional entry for library actions that actually use one.
    if (["哑铃卧推", "杠铃卧推", "上斜卧推", "单臂哑铃划船", "仰卧臂屈伸", "保加利亚深蹲", "哑铃上斜卧推"].includes(exercise.name)) add(exercise, "bench", "训练凳", "bench");
  }
  for (const [id, preferred] of Object.entries(PREFERRED_FIRST)) {
    const group = groups.get(id);
    if (!group) continue;
    group.actions.sort((a, b) => {
      const ia = preferred.indexOf(a.name);
      const ib = preferred.indexOf(b.name);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
  }
  return [...groups.values()];
}
