import { detailedKind } from "./equipmentKinds";
import type { Exercise } from "@/lib/shared/types";
import { hasRealExerciseMedia } from "@/lib/shared/exerciseDemo";
import { MODEL_SIZES, type GymEquipment, type MachineKind } from "./demo";

export function buildGymCatalog(exercises: readonly Exercise[]): GymEquipment[] {
  const groups = new Map<string, GymEquipment>();
  function add(exercise: Exercise, id: string, name: string, kind: MachineKind) {
    let group = groups.get(id);
    if (!group) {
      group = {id, name, kind, size:MODEL_SIZES[kind], note:kind === "generic" ? "通用模型 · 来自训练库" : "来自训练库", actions:[]};
      groups.set(id, group);
    }
    if (!group.actions.some(a => a.id === String(exercise.id))) group.actions.push({
      id:String(exercise.id), name:exercise.name,
      image:hasRealExerciseMedia(exercise.demo_media_url) ? exercise.demo_media_url : undefined,
      timed:["有氧运动", "拉伸"].includes(exercise.training_type), steps:exercise.steps,
      trainingType: exercise.training_type as GymEquipment["actions"][number]["trainingType"],
      muscleGroup: exercise.muscle_group || "全身"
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
        "腿举":["equipment:腿举机", "腿举机", "leg-press"], "腿屈伸":["equipment:腿屈伸机", "腿屈伸机", "leg-extension"],
        "腿弯举":["equipment:腿弯举机", "腿弯举机", "leg-curl"]
      };
      const match = known[exercise.name];
      if (match) add(exercise, ...match);
      else add(exercise, `exercise:${exercise.id}`, `${exercise.name}训练位`, "generic");
    } else add(exercise, `equipment:${eq || "未分类"}`, eq === "自重" ? "自重训练区" : eq || "未分类训练位", detailedKind(eq) ?? "generic");
    // A bench is an additional entry for library actions that actually use one.
    if (["哑铃卧推", "杠铃卧推", "上斜卧推", "单臂哑铃划船"].includes(exercise.name)) add(exercise, "bench", "训练凳", "bench");
  }
  return [...groups.values()];
}
export function readGymSelection(raw: string | null, catalog: readonly GymEquipment[], defaults: readonly string[]): string[] {
  if (raw === null) return defaults.filter(id => catalog.some(item => item.id === id));
  const stored: unknown = JSON.parse(raw);
  if (!stored || typeof stored !== "object" || !("version" in stored) || stored.version !== 1 || !("ids" in stored) || !Array.isArray(stored.ids) || !stored.ids.every(id => typeof id === "string")) throw new Error("Invalid gym configuration");
  const available = new Set(catalog.map(item => item.id));
  return [...new Set(stored.ids as string[])].filter(id => available.has(id));
}
