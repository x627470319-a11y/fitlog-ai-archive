// Prototype data only. No account data or persistence belongs in this module.
export type MachineKind = "dumbbells" | "bench" | "squat" | "smith" | "lat" | "row" | "cable" | "treadmill";
export type GymAction = { id: string; name: string; image?: string };
export type GymMachine = {
  id: MachineKind;
  name: string;
  note: string;
  x: number;
  z: number;
  rotation: number;
  // Approximate metre-scale proportions for the prototype, not venue measurements.
  size: { width: number; height: number; depth: number };
  actions: readonly GymAction[];
};
export const ROOM = { width: 12, depth: 8.5 } as const;
export const MACHINES: readonly GymMachine[] = [
  { id: "dumbbells", name: "哑铃架", note: "自由力量区", x: -4, z: 1.7, rotation: 0, size: { width: 2.1, height: 1.05, depth: 0.75 }, actions: [
    { id: "dumbbell-press", name: "哑铃卧推" }, { id: "dumbbell-curl", name: "哑铃弯举" }
  ] },
  { id: "bench", name: "训练凳", note: "自由力量区", x: -2.1, z: 2, rotation: 0, size: { width: 0.7, height: 0.5, depth: 1.45 }, actions: [
    { id: "bench-press", name: "哑铃卧推" }, { id: "bench-row", name: "单臂哑铃划船" }
  ] },
  { id: "squat", name: "深蹲架", note: "后排力量区", x: -3.8, z: -1.9, rotation: 0, size: { width: 2.4, height: 2.3, depth: 1.7 }, actions: [
    { id: "barbell-squat", name: "杠铃深蹲" }, { id: "barbell-press", name: "站姿推举" }
  ] },
  { id: "smith", name: "史密斯机", note: "后排力量区", x: -0.9, z: -1.9, rotation: 0, size: { width: 2.25, height: 2.25, depth: 1.6 }, actions: [
    { id: "smith-squat", name: "史密斯深蹲", image: "/exercise-media/machines/smith-machine-squat.png" },
    { id: "smith-press", name: "史密斯卧推" }
  ] },
  { id: "lat", name: "高位下拉机", note: "靠窗这台", x: 2, z: -2, rotation: 0, size: { width: 1.3, height: 2.3, depth: 1.65 }, actions: [
    { id: "lat-wide", name: "宽握下拉", image: "/exercise-media/back/lat-pulldown.png" },
    { id: "lat-close", name: "窄握下拉" }
  ] },
  { id: "row", name: "坐姿划船机", note: "中央训练区", x: 0.1, z: 1.8, rotation: 0, size: { width: 1.1, height: 1.6, depth: 2.15 }, actions: [
    { id: "row-close", name: "坐姿绳索划船", image: "/exercise-media/back/seated-row.png" },
    { id: "row-wide", name: "宽握划船" }
  ] },
  { id: "cable", name: "龙门架", note: "多功能训练区", x: 2.7, z: 1.6, rotation: 0, size: { width: 2.9, height: 2.35, depth: 1.4 }, actions: [
    { id: "cable-fly", name: "绳索夹胸" }, { id: "cable-pushdown", name: "绳索下压" }
  ] },
  { id: "treadmill", name: "跑步机", note: "有氧区", x: 4.6, z: -0.2, rotation: 0, size: { width: 0.95, height: 1.5, depth: 2.15 }, actions: [
    { id: "treadmill-walk", name: "跑步机步行" }, { id: "treadmill-run", name: "跑步机慢跑" }
  ] }
];

export type DemoSet = { id: number; machineId: MachineKind; actionId: string; actionName: string; weight: number; reps: number; minutes: number };

export function coachPosition(machine: GymMachine): [number, number, number] {
  const side = machine.size.width / 2 + 0.55, front = machine.size.depth / 2 + 0.55;
  const candidates = [[machine.x + side, machine.z + front], [machine.x - side, machine.z + front], [machine.x, machine.z + front], [machine.x + side, machine.z], [machine.x - side, machine.z]];
  const free = candidates.find(([x, z]) => Math.abs(x) < ROOM.width / 2 - 0.4 && Math.abs(z) < ROOM.depth / 2 - 0.4 && MACHINES.every(m => Math.abs(x - m.x) > m.size.width / 2 + 0.35 || Math.abs(z - m.z) > m.size.depth / 2 + 0.35));
  const [x, z] = free ?? candidates[2];
  return [x, 0.025, z];
}
