import type { DemoName } from "./demos";
import type { MachineKind } from "./demo";

/**
 * QA2 #3: the coach demo follows the exercise picked in the panel, not just the equipment.
 * A machine's own demo is used only for actions of the same family; mat moves map to push-up / plank /
 * crunch; anything without a matching animation gets the neutral stance — never a wrong exercise.
 */
const FAMILY: Partial<Record<DemoName, RegExp>> = {
  "dumbbell-curl": /弯举/,
  "bench-press": /卧推/,
  "barbell-squat": /深蹲/,
  "smith-squat": /深蹲/,
  "lat-pulldown": /下拉/,
  "seated-row": /划船/,
  "cable-fly": /夹胸|飞鸟/,
  "pec-deck": /夹胸|飞鸟|蝴蝶/,
  "treadmill-run": /跑|快走|慢走|步行/,
  "leg-press": /腿举|倒蹬|蹬腿/,
  "pull-up": /引体/,
  "push-up": /俯卧撑/,
  plank: /平板支撑|平板撑|侧桥|平板/,
  crunch: /卷腹|仰卧起坐|俄罗斯转体|举腿|死虫/,
};
const FLOOR_FAMILIES: DemoName[] = ["plank", "push-up", "crunch"];

export function demoForAction(kind: MachineKind, machineDemo: DemoName, actionName: string | undefined): DemoName {
  if (!actionName) return machineDemo;
  if (machineDemo === "generic") return "generic"; // already labelled "通用讲解示范"
  if (kind === "mat") return FLOOR_FAMILIES.find(d => FAMILY[d]!.test(actionName)) ?? "neutral";
  return FAMILY[machineDemo]?.test(actionName) ? machineDemo : "neutral";
}
