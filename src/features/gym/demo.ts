import type { Exercise, TrainingType } from "@/lib/shared/types";
import type { DetailedKind } from "./equipmentKinds";
// Scene configuration only. Actions are read from the existing exercise library.
export type MachineKind = "dumbbells" | "bench" | "squat" | "smith" | "lat" | "row" | "cable" | "treadmill" | "generic" | "mat" | "pullup" | DetailedKind;
/** How a set of this action is logged: load = 重量×次数, reps = 徒手次数（不填重量）, hold = 保持秒数, timed = 时长分钟. */
export type GymLogMode = "load" | "reps" | "hold" | "timed";
export type GymMuscleFilterId = "all" | "胸" | "背" | "臀腿" | "肩" | "手臂" | "核心" | "有氧" | "拉伸";
export type GymAction = {
  id: string;
  name: string;
  image?: string;
  timed: boolean;
  mode: GymLogMode;
  steps: string;
  muscleGroup?: string;
  equipment?: string;
  trainingType?: TrainingType;
  exercise?: Exercise;
};
export type GymEquipment = { id: string; kind: MachineKind; name: string; note: string; size: { width: number; height: number; depth: number }; actions: GymAction[] };
/** A piece of equipment resolved onto the shared grid (world metres, room centred at 0,0). */
export type GymMachine = GymEquipment & {
  x: number; z: number; rotation: number;
  rot: 0 | 1 | 2 | 3; col: number; row: number;
  footprint: { w: number; d: number };
  /** Unit vector of the user side in world XZ. */
  front: { x: number; z: number };
};
export type GymRoom = {
  width: number; depth: number; lengthCells: number; depthCells: number;
  aisle: { z0: number; z1: number };
  entrance: { x: number; z: number };
};
export const DEFAULT_EQUIPMENT = ["squat", "smith", "cable", "lat", "row", "dumbbells", "bench", "equipment:腿举机", "equipment:蝴蝶机", "treadmill"];
export type DemoSet = { id: number; machineId: string; machineName: string; actionId: string; actionName: string; timed: boolean; mode: GymLogMode; weight: number; reps: number; minutes: number; seconds: number };
