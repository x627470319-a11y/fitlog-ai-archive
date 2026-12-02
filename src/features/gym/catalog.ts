import { detailedKind } from "./equipmentKinds";
import { trainingTypes, type Exercise } from "@/lib/shared/types";
import { hasRealExerciseMedia, reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import { type GymAction, type GymEquipment, type GymLogMode, type GymMuscleFilterId, type MachineKind } from "./demo";
import { gymAsset } from "./assets";

/** Equipment id of the floor mat zone (multi-instance: placements are "mat", "mat#2", …). */
export const MAT_ID = "mat";
/** Equipment id of the pull-up station (multi-instance like the mat). */
export const PULLUP_ID = "pullup";
/** Older layouts stored the bundled bodyweight card under this id; it now maps to the mat. */
export const LEGACY_IDS: Record<string, string> = { "equipment:自重": MAT_ID };
const PULLUP_STATION = new Set(["引体向上", "悬垂举腿"]);
const BENCH_BODYWEIGHT = new Set(["臂屈伸"]);

export type SubMuscleDef = {
  id: string;
  parent: Exclude<GymMuscleFilterId, "all">;
  label: string;
  shortLabel: string;
  anatomicalSide: "front" | "back" | "both";
};

export const GYM_MUSCLE_FILTERS: ReadonlyArray<{
  id: GymMuscleFilterId;
  label: string;
  fullLabel: string;
  defaultSide: "front" | "back";
  zoomZone: "upper-front" | "upper-back" | "lower-front" | "lower-back" | "full";
}> = [
  { id: "all", label: "全部部位", fullLabel: "全部", defaultSide: "front", zoomZone: "full" },
  { id: "胸", label: "胸", fullLabel: "胸部", defaultSide: "front", zoomZone: "upper-front" },
  { id: "背", label: "背", fullLabel: "背部", defaultSide: "back", zoomZone: "upper-back" },
  { id: "肩", label: "肩", fullLabel: "肩部", defaultSide: "front", zoomZone: "upper-front" },
  { id: "臀腿", label: "臀腿", fullLabel: "臀腿", defaultSide: "front", zoomZone: "lower-front" },
  { id: "手臂", label: "手臂", fullLabel: "手臂", defaultSide: "front", zoomZone: "upper-front" },
  { id: "核心", label: "核心", fullLabel: "核心", defaultSide: "front", zoomZone: "upper-front" },
  { id: "有氧", label: "有氧", fullLabel: "有氧", defaultSide: "front", zoomZone: "full" },
  { id: "拉伸", label: "热身/拉伸", fullLabel: "热身/拉伸/放松", defaultSide: "front", zoomZone: "full" },
];

export const GYM_SUB_MUSCLES: Record<Exclude<GymMuscleFilterId, "all">, ReadonlyArray<SubMuscleDef>> = {
  "胸": [
    { id: "all", parent: "胸", label: "全部胸部", shortLabel: "全部胸", anatomicalSide: "front" },
    { id: "chest-upper", parent: "胸", label: "上胸（锁骨部）", shortLabel: "上胸", anatomicalSide: "front" },
    { id: "chest-mid", parent: "胸", label: "中胸（胸骨部）", shortLabel: "中胸", anatomicalSide: "front" },
    { id: "chest-inner-lower", parent: "胸", label: "下胸 & 中缝", shortLabel: "下胸/中缝", anatomicalSide: "front" },
  ],
  "背": [
    { id: "all", parent: "背", label: "全部背部", shortLabel: "全部背", anatomicalSide: "back" },
    { id: "back-lats", parent: "背", label: "背阔肌（宽度/倒三角）", shortLabel: "背阔肌", anatomicalSide: "back" },
    { id: "back-upper", parent: "背", label: "上背 & 斜方肌（厚度）", shortLabel: "上背厚度", anatomicalSide: "back" },
    { id: "back-lower", parent: "背", label: "下背 / 竖脊肌", shortLabel: "下背/竖脊", anatomicalSide: "back" },
  ],
  "肩": [
    { id: "all", parent: "肩", label: "全部肩部", shortLabel: "全部肩", anatomicalSide: "front" },
    { id: "shoulder-front", parent: "肩", label: "三角肌前束", shortLabel: "肩前束", anatomicalSide: "front" },
    { id: "shoulder-side", parent: "肩", label: "三角肌中束（宽度）", shortLabel: "肩中束", anatomicalSide: "front" },
    { id: "shoulder-rear", parent: "肩", label: "三角肌后束", shortLabel: "肩后束", anatomicalSide: "back" },
  ],
  "臀腿": [
    { id: "all", parent: "臀腿", label: "全部臀腿", shortLabel: "全部臀腿", anatomicalSide: "both" },
    { id: "leg-quads", parent: "臀腿", label: "股四头肌（大腿前侧）", shortLabel: "股四头肌", anatomicalSide: "front" },
    { id: "leg-glutes", parent: "臀腿", label: "臀大肌 / 臀中肌", shortLabel: "臀大/臀中", anatomicalSide: "back" },
    { id: "leg-hamstrings", parent: "臀腿", label: "腘绳肌（大腿后侧）", shortLabel: "腘绳肌", anatomicalSide: "back" },
    { id: "leg-calves-adductors", parent: "臀腿", label: "内收肌 / 小腿", shortLabel: "内收/小腿", anatomicalSide: "both" },
  ],
  "手臂": [
    { id: "all", parent: "手臂", label: "全部手臂", shortLabel: "全部手臂", anatomicalSide: "both" },
    { id: "arm-biceps", parent: "手臂", label: "肱二头肌", shortLabel: "二头肌", anatomicalSide: "front" },
    { id: "arm-triceps", parent: "手臂", label: "肱三头肌", shortLabel: "三头肌", anatomicalSide: "back" },
    { id: "arm-forearm", parent: "手臂", label: "前臂 / 握力", shortLabel: "前臂/握力", anatomicalSide: "front" },
  ],
  "核心": [
    { id: "all", parent: "核心", label: "全部核心", shortLabel: "全部核心", anatomicalSide: "front" },
    { id: "core-upper", parent: "核心", label: "上腹 / 腹直肌", shortLabel: "腹直肌", anatomicalSide: "front" },
    { id: "core-lower", parent: "核心", label: "下腹 / 屈髋核心", shortLabel: "下腹", anatomicalSide: "front" },
    { id: "core-oblique-stability", parent: "核心", label: "腹斜肌 / 核心抗旋", shortLabel: "腹斜/稳定", anatomicalSide: "front" },
  ],
  "有氧": [
    { id: "all", parent: "有氧", label: "全部有氧/体能", shortLabel: "全部有氧", anatomicalSide: "both" },
    { id: "cardio-run-step", parent: "有氧", label: "跑步 / 爬坡燃脂", shortLabel: "跑步/爬坡", anatomicalSide: "both" },
    { id: "cardio-hiit", parent: "有氧", label: "全身爆发 / 划船骑行", shortLabel: "划船/爆发", anatomicalSide: "both" },
  ],
  "拉伸": [
    { id: "all", parent: "拉伸", label: "全部热身/拉伸/放松", shortLabel: "全部拉伸", anatomicalSide: "both" },
    { id: "stretch-warmup", parent: "拉伸", label: "热身 / 关节活动", shortLabel: "热身活动", anatomicalSide: "both" },
    { id: "stretch-static", parent: "拉伸", label: "静态拉伸 / 训练后放松", shortLabel: "静态拉伸", anatomicalSide: "both" },
    { id: "stretch-yoga-pilates", parent: "拉伸", label: "瑜伽 / 普拉提", shortLabel: "瑜伽/普拉提", anatomicalSide: "both" },
  ],
};

export function resolveSubMuscle(
  actionName: string,
  muscleGroup?: string,
  trainingType?: string,
): { subMuscleId: string; subMuscleLabel: string; category: Exclude<GymMuscleFilterId, "all"> } {
  const cat = normalizeMuscleCategory(muscleGroup, trainingType);
  const name = (actionName ?? "").trim();
  const rawMuscle = (muscleGroup ?? "").trim();

  if (cat === "拉伸") {
    if (/瑜伽|普拉提|桥式|坐姿前屈|蝴蝶/.test(name)) {
      return { subMuscleId: "stretch-yoga-pilates", subMuscleLabel: "瑜伽/普拉提", category: "拉伸" };
    }
    if (/绕环|旋转|热身|激活/.test(name)) return { subMuscleId: "stretch-warmup", subMuscleLabel: "热身活动", category: "拉伸" };
    return { subMuscleId: "stretch-static", subMuscleLabel: "静态拉伸", category: "拉伸" };
  }
  if (cat === "胸") {
    if (/上斜/.test(name)) return { subMuscleId: "chest-upper", subMuscleLabel: "上胸", category: "胸" };
    if (/夹胸|飞鸟|下斜|双杠/.test(name)) return { subMuscleId: "chest-inner-lower", subMuscleLabel: "下胸/中缝", category: "胸" };
    return { subMuscleId: "chest-mid", subMuscleLabel: "中胸", category: "胸" };
  }
  if (cat === "背") {
    if (/硬拉|挺身|罗马椅|早安/.test(name)) return { subMuscleId: "back-lower", subMuscleLabel: "下背/竖脊", category: "背" };
    if (/坐姿划船|开肘|杠铃划船|胸托划船|T杠|反向蝴蝶|面拉/.test(name)) {
      return { subMuscleId: "back-upper", subMuscleLabel: "上背厚度", category: "背" };
    }
    return { subMuscleId: "back-lats", subMuscleLabel: "背阔肌", category: "背" };
  }
  if (cat === "肩") {
    if (/后束|俯身|面拉|反向蝴蝶/.test(name)) return { subMuscleId: "shoulder-rear", subMuscleLabel: "肩后束", category: "肩" };
    if (/侧平举|直立划船/.test(name)) return { subMuscleId: "shoulder-side", subMuscleLabel: "肩中束", category: "肩" };
    return { subMuscleId: "shoulder-front", subMuscleLabel: "肩前束", category: "肩" };
  }
  if (cat === "臀腿") {
    if (/提踵|小腿|内收/.test(name)) return { subMuscleId: "leg-calves-adductors", subMuscleLabel: "内收/小腿", category: "臀腿" };
    if (rawMuscle === "臀" || /臀|髋外展|蚌式|后踢/.test(name)) {
      return { subMuscleId: "leg-glutes", subMuscleLabel: "臀大/臀中", category: "臀腿" };
    }
    if (/罗马尼亚|单腿硬拉|腿弯举|GHD|北欧/.test(name)) {
      return { subMuscleId: "leg-hamstrings", subMuscleLabel: "腘绳肌", category: "臀腿" };
    }
    return { subMuscleId: "leg-quads", subMuscleLabel: "股四头肌", category: "臀腿" };
  }
  if (cat === "手臂") {
    if (/农夫|腕|前臂|握/.test(name)) return { subMuscleId: "arm-forearm", subMuscleLabel: "前臂/握力", category: "手臂" };
    if (rawMuscle === "三头" || /三头|下压|臂屈伸/.test(name)) {
      return { subMuscleId: "arm-triceps", subMuscleLabel: "三头肌", category: "手臂" };
    }
    return { subMuscleId: "arm-biceps", subMuscleLabel: "二头肌", category: "手臂" };
  }
  if (cat === "核心") {
    if (/举腿|反向卷腹|登山/.test(name)) return { subMuscleId: "core-lower", subMuscleLabel: "下腹", category: "核心" };
    if (/支撑|转体|健腹轮|死虫|鸟狗|药球/.test(name)) {
      return { subMuscleId: "core-oblique-stability", subMuscleLabel: "腹斜/稳定", category: "核心" };
    }
    return { subMuscleId: "core-upper", subMuscleLabel: "腹直肌", category: "核心" };
  }
  if (/跑步|快走|爬楼|椭圆/.test(name)) {
    return { subMuscleId: "cardio-run-step", subMuscleLabel: "跑步/爬坡", category: "有氧" };
  }
  return { subMuscleId: "cardio-hiit", subMuscleLabel: "划船/爆发", category: "有氧" };
}

export type EquipmentCategoryId = "all" | "free" | "machine" | "cable" | "bodyweight" | "band" | "kettlebell";

export const EXERCISE_EQUIPMENT_CATEGORIES: ReadonlyArray<{
  id: EquipmentCategoryId;
  label: string;
  shortLabel: string;
}> = [
  { id: "all", label: "全部器械", shortLabel: "全部器械" },
  { id: "free", label: "自由重量(杠铃/哑铃)", shortLabel: "自由重量" },
  { id: "machine", label: "固定器械", shortLabel: "固定器械" },
  { id: "cable", label: "绳索/龙门架", shortLabel: "绳索/龙门架" },
  { id: "bodyweight", label: "自重", shortLabel: "自重" },
  { id: "band", label: "弹力带", shortLabel: "弹力带" },
  { id: "kettlebell", label: "壶铃", shortLabel: "壶铃" },
];

export function normalizeMuscleCategory(
  muscleGroup?: string,
  trainingType?: string,
): Exclude<GymMuscleFilterId, "all"> {
  const m = (muscleGroup ?? "").trim();
  const t = (trainingType ?? "").trim();
  if (t === "拉伸" || m === "拉伸") return "拉伸";
  if (t === "有氧运动" || m === "全身" || m === "有氧") return "有氧";
  if (m === "胸" || m === "胸部") return "胸";
  if (m === "背" || m === "背部") return "背";
  if (m === "腿" || m === "臀" || m === "臀腿" || m === "腿部" || m === "臀部") return "臀腿";
  if (m === "肩" || m === "肩部") return "肩";
  if (m === "二头" || m === "三头" || m === "手臂") return "手臂";
  if (m === "核心" || m === "腹部") return "核心";
  return "有氧";
}

export function actionMatchesMuscleFilter(
  action: Pick<GymAction, "name" | "muscleGroup" | "trainingType" | "timed">,
  filter: GymMuscleFilterId,
  subMuscleFilter: string = "all",
): boolean {
  if (filter === "all") return true;
  const sub = resolveSubMuscle(
    action.name,
    action.muscleGroup,
    action.trainingType ?? (action.timed ? "有氧运动" : undefined),
  );
  if (sub.category !== filter) return false;
  if (subMuscleFilter !== "all" && sub.subMuscleId !== subMuscleFilter) return false;
  return true;
}

export function normalizeEquipmentCategory(equipment?: string): Exclude<EquipmentCategoryId, "all"> {
  const eq = (equipment ?? "").trim();
  if (["杠铃", "哑铃", "地雷架", "药球", "沙袋"].includes(eq)) return "free";
  if (eq === "绳索") return "cable";
  if (eq === "弹力带") return "band";
  if (eq === "壶铃") return "kettlebell";
  if (["自重", "双杠/引体站"].includes(eq)) return "bodyweight";
  return "machine";
}

const KNOWN_FIXED_MACHINE_MAP: Record<string, [string, string, MachineKind]> = {
  "高位下拉": ["lat", "高位下拉机", "lat"],
  "坐姿划船": ["row", "坐姿划船机", "row"],
  "对握高位下拉": ["lat", "高位下拉机", "lat"],
  "单臂器械划船": ["row", "坐姿划船机", "row"],
  "开肘坐姿划船": ["row", "坐姿划船机", "row"],
  "腿举": ["equipment:腿举机", "腿举机", "leg-press"],
  "腿屈伸": ["equipment:腿屈伸机", "腿屈伸机", "leg-extension"],
  "腿弯举": ["equipment:腿弯举机", "腿弯举机", "leg-curl"],
};

export function resolveExerciseGymMachine(
  exercise: Pick<Exercise, "id" | "name" | "equipment">,
): { machineId: string; machineName: string; kind: MachineKind } {
  const eq = exercise.equipment.trim();
  if (eq === "哑铃") return { machineId: "dumbbells", machineName: "哑铃架", kind: "dumbbells" };
  if (eq === "杠铃") return { machineId: "squat", machineName: "杠铃训练架", kind: "squat" };
  if (eq === "绳索") return { machineId: "cable", machineName: "龙门架", kind: "cable" };
  if (eq === "史密斯机") return { machineId: "smith", machineName: "史密斯机", kind: "smith" };
  if (eq === "跑步机") return { machineId: "treadmill", machineName: "跑步机", kind: "treadmill" };
  if (eq === "固定器械") {
    const match = KNOWN_FIXED_MACHINE_MAP[exercise.name];
    if (match) return { machineId: match[0], machineName: match[1], kind: match[2] };
    return { machineId: `exercise:${exercise.id}`, machineName: `${exercise.name}训练位`, kind: "generic" };
  }
  if (eq === "自重") {
    if (PULLUP_STATION.has(exercise.name)) return { machineId: PULLUP_ID, machineName: "单杠站", kind: "pullup" };
    if (BENCH_BODYWEIGHT.has(exercise.name)) return { machineId: "bench", machineName: "训练凳", kind: "bench" };
    return { machineId: MAT_ID, machineName: "垫上训练区", kind: "mat" };
  }
  return {
    machineId: `equipment:${eq || "未分类"}`,
    machineName: eq || "未分类训练位",
    kind: detailedKind(eq) ?? "generic",
  };
}

/** Bodyweight moves log reps only; holds/stretches (suggested in 秒) log seconds; cardio logs minutes. */
export function gymLogMode(exercise: Pick<Exercise, "equipment" | "training_type" | "suggested_reps">): GymLogMode {
  const suggested = exercise.suggested_reps ?? "";
  const bodyweight = exercise.equipment.trim() === "自重";
  if (/秒/.test(suggested) && !/次|分钟/.test(suggested)) return "hold";
  if (["有氧运动", "无氧运动", "拉伸"].includes(exercise.training_type)) return "timed";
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
      group = {
        id,
        name,
        kind,
        size: gymAsset(kind).size,
        note:
          kind === "generic"
            ? "通用模型 · 来自训练库"
            : kind === "mat"
              ? "徒手训练 · 可摆放多块"
              : kind === "pullup"
                ? "徒手训练 · 可摆放多个"
                : "来自训练库",
        actions: [],
      };
      groups.set(id, group);
    }
    if (!group.actions.some((a) => a.id === String(exercise.id))) {
      const card = reviewedDemoCard(exercise.name) ?? exercise.demo_media_url;
      group.actions.push({
        id: String(exercise.id),
        name: exercise.name,
        image: hasRealExerciseMedia(card) ? card : undefined,
        timed: ["有氧运动", "无氧运动", "拉伸"].includes(exercise.training_type),
        mode: gymLogMode(exercise),
        steps: exercise.steps,
        muscleGroup: exercise.muscle_group,
        equipment: exercise.equipment,
        trainingType: trainingTypes.find(type => type === exercise.training_type),
        exercise,
      });
    }
  }
  for (const exercise of exercises) {
    const resolved = resolveExerciseGymMachine(exercise);
    add(exercise, resolved.machineId, resolved.machineName, resolved.kind);
    // A bench is an additional entry for library actions that actually use one.
    if (
      ["哑铃卧推", "杠铃卧推", "上斜卧推", "单臂哑铃划船", "仰卧臂屈伸", "保加利亚深蹲", "哑铃上斜卧推"].includes(
        exercise.name,
      )
    ) {
      add(exercise, "bench", "训练凳", "bench");
    }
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
