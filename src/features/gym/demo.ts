import { DETAILED_SIZES, type DetailedKind } from "./equipmentKinds";
import type { TrainingType } from "@/lib/shared/types";
// Scene configuration only. Actions are read from the existing exercise library.
export type MachineKind = "dumbbells" | "bench" | "squat" | "smith" | "lat" | "row" | "cable" | "treadmill" | "generic" | DetailedKind;
export type GymAction = { id: string; name: string; image?: string; timed: boolean; steps: string; trainingType: TrainingType; muscleGroup: string };
export type GymEquipment = { id: string; kind: MachineKind; name: string; note: string; size: { width: number; height: number; depth: number }; actions: GymAction[] };
export type GymMachine = GymEquipment & { x: number; z: number; rotation: number };
export type GymRoom = { width: number; depth: number; columns: number; rows: number };
export const MODEL_SIZES: Record<MachineKind, GymEquipment["size"]> = {
  ...DETAILED_SIZES,
  dumbbells: {width:2.1,height:1.05,depth:0.75}, bench: {width:0.7,height:0.5,depth:1.45},
  squat: {width:2.4,height:2.3,depth:1.7}, smith: {width:2.25,height:2.25,depth:1.6},
  lat: {width:1.3,height:2.3,depth:1.65}, row: {width:1.1,height:1.6,depth:2.15},
  cable: {width:2.9,height:2.35,depth:1.4}, treadmill: {width:0.95,height:1.5,depth:2.15},
  generic: {width:1.25,height:1.55,depth:1.5}
};
export const DEFAULT_EQUIPMENT = ["squat", "smith", "lat", "cable", "dumbbells", "bench", "row", "treadmill"];
export function arrangeGym(equipment: readonly GymEquipment[]) {
  const columns = Math.max(4, Math.ceil(Math.sqrt(equipment.length)));
  const rows = Math.max(2, Math.ceil(equipment.length / columns));
  const room: GymRoom = {width: columns * 4.4 + 2, depth: rows * 4.8 + 2, columns, rows};
  const machines: GymMachine[] = equipment.map((item, i) => ({...item,
    x: (i % columns - (columns - 1) / 2) * 4.4,
    z: (Math.floor(i / columns) - (rows - 1) / 2) * 4.8,
    rotation:0
  }));
  return {room, machines};
}
export function coachPosition(machine: GymMachine): [number, number, number] {
  // The grid reserves a front aisle for the coach, including raised arms.
  return [machine.x + 0.65, 0.025, machine.z + machine.size.depth / 2 + 0.85];
}
export type DemoSet = { id: number; machineId: string; machineName: string; actionId: string; actionName: string; timed: boolean; weight: number; reps: number; minutes: number };
