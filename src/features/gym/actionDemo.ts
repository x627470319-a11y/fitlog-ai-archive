import type { MachineKind } from "./demo";
import type { DemoName } from "./demos";
import { gymAsset } from "./assets";

/**
 * Picks an exercise demo that matches the selected action on a multi-purpose station,
 * ensuring the coach always sits/stands/lies on the machine station and never defaults
 * to an off-station hallway pose.
 */
export function demoForAction(
  kind: MachineKind,
  fallbackOrAction?: DemoName | string,
  maybeAction?: string,
): DemoName {
  const fallback = gymAsset(kind).demo;
  const rawAction = arguments.length >= 3 ? maybeAction : fallbackOrAction;
  const a = (rawAction ?? "").trim();
  if (!a) return fallback;

  if (kind === "mat") {
    if (/俯卧撑/.test(a)) return "push-up";
    if (/卷腹|转体|死虫|仰卧|臀桥/.test(a)) return "crunch";
    if (/平板|支撑|侧桥/.test(a)) return "plank";
    if (/波比|登山/.test(a)) return "burpee";
    if (/深蹲|开合跳/.test(a)) return "bodyweight-squat";
    if (/放松|泡沫轴|拉伸|猫牛|瑜伽|活动/.test(a)) return "stretch";
    return "push-up";
  }

  if (kind === "dumbbells") {
    if (/弯举|二头|锤式/.test(a)) return "dumbbell-curl";
    if (/推举|肩推|阿诺德|卧推|臂屈伸/.test(a)) return "dumbbell-press";
    if (/平举|飞鸟|耸肩/.test(a)) return "lateral-raise";
    if (/深蹲|箭步|分腿/.test(a)) return "goblet-squat";
    if (/硬拉|划船|农夫/.test(a)) return "dumbbell-rdl";
    return "dumbbell-curl";
  }

  if (kind === "bench") {
    if (/分腿|深蹲|箭步/.test(a)) return "split-squat";
    return "bench-press";
  }

  if (kind === "squat") {
    if (/硬拉|划船/.test(a)) return "barbell-deadlift";
    if (/推举|卧推/.test(a)) return "barbell-press";
    return "barbell-squat";
  }

  if (kind === "smith") return "smith-squat";
  if (kind === "lat") return "lat-pulldown";
  if (kind === "row") return "seated-row";

  if (kind === "cable") {
    if (/夹胸|飞鸟/.test(a)) return "cable-fly";
    if (/面拉|下拉|直臂/.test(a)) return "cable-pull";
    if (/弯举/.test(a)) return "cable-curl";
    if (/下压|三头|卷腹|砍伐/.test(a)) return "triceps-pushdown";
    return "cable-fly";
  }

  if (kind === "leg-press") return "leg-press";
  if (kind === "pec-deck") return /反向|后束/.test(a) ? "rear-delt" : "pec-deck";

  if (kind === "pullup") {
    if (/举腿|悬垂/.test(a)) return "hanging-raise";
    if (/双杠|臂屈伸/.test(a)) return "dip-station";
    return "pull-up";
  }

  if (kind === "treadmill") return "treadmill-run";

  return fallback;
}
