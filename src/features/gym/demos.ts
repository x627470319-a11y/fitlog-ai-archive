// Coach demonstrations. Pure data: body targets in the coach's own frame
// (origin on the floor at the use point, +Z = the way the coach faces, Y up).
// The 3D rig turns these into joint rotations with two-bone IK.
export type V3 = [number, number, number];
export type DemoName =
  | "dumbbell-curl" | "dumbbell-press" | "lateral-raise" | "goblet-squat" | "dumbbell-rdl"
  | "bench-press" | "split-squat"
  | "barbell-squat" | "barbell-deadlift" | "barbell-press" | "smith-squat"
  | "lat-pulldown" | "seated-row"
  | "cable-fly" | "triceps-pushdown" | "cable-pull" | "cable-curl"
  | "treadmill-run" | "elliptical-run" | "erg-row" | "bike-ride" | "stair-climb" | "ski-erg"
  | "leg-press" | "leg-extension" | "leg-curl" | "hack-squat"
  | "hip-abduction" | "hip-thrust" | "calf-raise"
  | "pec-deck" | "rear-delt" | "chest-press" | "shoulder-press" | "machine-lateral"
  | "chest-row" | "tbar-row" | "assisted-pullup"
  | "preacher-curl" | "machine-triceps" | "machine-ab" | "roman-chair" | "dip-station"
  | "pull-up" | "hanging-raise"
  | "push-up" | "crunch" | "plank" | "burpee" | "stretch" | "bodyweight-squat"
  | "neutral" | "generic";

export type BodyPose = {
  /** Ground height under the coach (e.g. treadmill deck). */
  floor?: number;
  hipY: number; hipZ?: number;
  /** Whole-body pitch in degrees around the hips; negative leans back (−90 = lying face up). */
  pitch?: number;
  /** Torso lean in degrees relative to the hips (+ forward). */
  spine?: number; neck?: number;
  /** IK targets. Hands may be expressed in the chest frame (bar on the back). */
  handL?: V3; handR?: V3; handSpace?: "coach" | "chest";
  footL?: V3; footR?: V3;
  /** Elbow / knee hints in the coach frame. */
  elbowHint?: V3; kneeHint?: V3;
  /** Run/walk cycle phase instead of IK legs and arms. */
  gait?: { phase: number; stride: number };
  props?: "dumbbells" | "barbell";
};

export type DemoSpec = {
  label: string;
  /** Machine-specific (true) or the generic presentation pose. */
  specific: boolean;
  /** Use position in the machine's local frame; yaw is relative to the machine (0 = facing its user side, +Z). */
  use?: { x: number; z: number; yaw: number };
  cycle: number;
  pose: (w: number, t: number) => BodyPose;
};

const lerp = (a: number, b: number, w: number) => a + (b - a) * w;
const mix = (a: V3, b: V3, w: number): V3 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]];
const standFeet = { footL: [0.11, 0.07, 0.02] as V3, footR: [-0.11, 0.07, 0.02] as V3 };
const seatedFeet = (z: number, y = 0.07, x = 0.16) => ({ footL: [x, y, z] as V3, footR: [-x, y, z] as V3 });

export const DEMOS: Record<DemoName, DemoSpec> = {
  generic: {
    label: "器械标准动作示范", specific: true, use: { x: 0, z: 0.22, yaw: 0 }, cycle: 3.2,
    pose: w => ({
      hipY: lerp(0.93, 0.64, w), hipZ: lerp(0, -0.16, w), spine: lerp(2, 22, w), ...standFeet,
      handL: mix([0.24, 0.82, 0.02], [0.2, 1.28, 0.46], w), handR: mix([-0.24, 0.82, 0.02], [-0.2, 1.28, 0.46], w), kneeHint: [0, 0.5, 1],
    }),
  },
  neutral: {
    label: "就位标准示范", specific: true, use: { x: 0, z: 0.22, yaw: 0 }, cycle: 3.6,
    pose: (_w, t) => {
      const breath = Math.sin(t * Math.PI * 2 / 3.6);
      return {
        hipY: 0.93, ...standFeet, spine: 1 + breath * 0.6, neck: 2,
        handL: [0.2, 0.86 + breath * 0.004, 0.04], handR: [-0.2, 0.86 + breath * 0.004, 0.04], elbowHint: [0.4, 0, -0.3],
      };
    },
  },
  "dumbbell-curl": {
    label: "哑铃弯举", specific: true, use: { x: 0, z: 0.68, yaw: 0 }, cycle: 2.6,
    pose: w => ({
      hipY: 0.93, ...standFeet, spine: 1, props: "dumbbells",
      handL: mix([0.24, 0.84, 0.06], [0.21, 1.3, 0.24], w), handR: mix([-0.24, 0.84, 0.06], [-0.21, 1.3, 0.24], w), elbowHint: [0, 0.6, -0.5],
    }),
  },
  "dumbbell-press": {
    label: "哑铃推举", specific: true, use: { x: 0, z: 0.68, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.93, ...standFeet, spine: -2, props: "dumbbells",
      handL: mix([0.28, 1.38, 0.08], [0.18, 1.88, 0.06], w), handR: mix([-0.28, 1.38, 0.08], [-0.18, 1.88, 0.06], w), elbowHint: [0, -0.4, -0.5],
    }),
  },
  "lateral-raise": {
    label: "哑铃侧平举", specific: true, use: { x: 0, z: 0.68, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.92, ...standFeet, spine: 4, props: "dumbbells",
      handL: mix([0.22, 0.82, 0.04], [0.68, 1.38, 0.08], w), handR: mix([-0.22, 0.82, 0.04], [-0.68, 1.38, 0.08], w), elbowHint: [0, 0.3, -0.6],
    }),
  },
  "goblet-squat": {
    label: "高脚杯深蹲", specific: true, use: { x: 0, z: 0.68, yaw: 0 }, cycle: 3.0,
    pose: w => ({
      hipY: lerp(0.93, 0.54, w), hipZ: lerp(0, -0.22, w), spine: lerp(3, 24, w),
      footL: [0.17, 0.07, 0.04], footR: [-0.17, 0.07, 0.04], kneeHint: [0, 0.45, 1], props: "dumbbells",
      handL: [0.09, lerp(1.28, 0.95, w), 0.22], handR: [-0.09, lerp(1.28, 0.95, w), 0.22], elbowHint: [0, -0.8, 0.3],
    }),
  },
  "dumbbell-rdl": {
    label: "哑铃硬拉/划船", specific: true, use: { x: 0, z: 0.68, yaw: 0 }, cycle: 3.0,
    pose: w => ({
      hipY: lerp(0.93, 0.78, w), hipZ: lerp(0, -0.22, w), spine: lerp(3, 56, w), ...standFeet, kneeHint: [0, 0.3, 1], props: "dumbbells",
      handL: mix([0.22, 0.82, 0.1], [0.22, 0.48, 0.28], w), handR: mix([-0.22, 0.82, 0.1], [-0.22, 0.48, 0.28], w), elbowHint: [0, 0.4, -0.6],
    }),
  },
  "bench-press": {
    label: "卧推/臂屈伸", specific: true, use: { x: 0, z: 0.22, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.56, pitch: -90, ...seatedFeet(0.62, 0.07, 0.24), kneeHint: [0, 2, 0.6], props: "dumbbells",
      handL: mix([0.2, 1.24, -0.5], [0.36, 0.78, -0.46], w), handR: mix([-0.2, 1.24, -0.5], [-0.36, 0.78, -0.46], w), elbowHint: [0, 0, -0.45],
    }),
  },
  "split-squat": {
    label: "保加利亚分腿蹲", specific: true, use: { x: 0, z: 0.78, yaw: 0 }, cycle: 3.0,
    pose: w => ({
      hipY: lerp(0.90, 0.58, w), spine: lerp(4, 18, w),
      footL: [0.12, 0.07, 0.18], footR: [-0.12, 0.50, -0.36], kneeHint: [0, 0.4, 1], props: "dumbbells",
      handL: [0.24, lerp(0.82, 0.52, w), 0.04], handR: [-0.24, lerp(0.82, 0.52, w), 0.04], elbowHint: [0, 0.3, -0.6],
    }),
  },
  "barbell-squat": {
    label: "杠铃深蹲", specific: true, use: { x: 0, z: 0.06, yaw: 0 }, cycle: 3.2,
    pose: w => ({
      hipY: lerp(0.93, 0.52, w), hipZ: lerp(0, -0.26, w), spine: lerp(4, 34, w),
      footL: [0.17, 0.07, 0.04], footR: [-0.17, 0.07, 0.04], kneeHint: [0, 0.45, 1],
      handSpace: "chest", handL: [0.42, 0.46, -0.1], handR: [-0.42, 0.46, -0.1], elbowHint: [0, -1, -0.6], props: "barbell",
    }),
  },
  "barbell-deadlift": {
    label: "杠铃硬拉/划船", specific: true, use: { x: 0, z: 0.22, yaw: 0 }, cycle: 3.2,
    pose: w => ({
      hipY: lerp(0.64, 0.93, w), hipZ: lerp(-0.22, 0, w), spine: lerp(52, 2, w),
      footL: [0.15, 0.07, 0.04], footR: [-0.15, 0.07, 0.04], kneeHint: [0, 0.5, 1],
      handL: mix([0.24, 0.42, 0.22], [0.24, 0.84, 0.08], w), handR: mix([-0.24, 0.42, 0.22], [-0.24, 0.84, 0.08], w), elbowHint: [0, 0.4, -0.6],
    }),
  },
  "barbell-press": {
    label: "杠铃推举", specific: true, use: { x: 0, z: 0.08, yaw: 0 }, cycle: 3.0,
    pose: w => ({
      hipY: 0.93, ...standFeet, spine: lerp(0, -4, w),
      handL: mix([0.32, 1.42, 0.1], [0.30, 1.96, 0.04], w), handR: mix([-0.32, 1.42, 0.1], [-0.30, 1.96, 0.04], w), elbowHint: [0, -0.4, 0.4],
    }),
  },
  "smith-squat": {
    label: "史密斯深蹲", specific: true, use: { x: 0, z: 0.12, yaw: 0 }, cycle: 3.2,
    pose: w => ({
      hipY: lerp(0.93, 0.55, w), hipZ: lerp(0, -0.22, w), spine: lerp(3, 26, w),
      footL: [0.17, 0.07, 0.1], footR: [-0.17, 0.07, 0.1], kneeHint: [0, 0.45, 1],
      handSpace: "chest", handL: [0.44, 0.46, -0.1], handR: [-0.44, 0.46, -0.1], elbowHint: [0, -1, -0.6],
    }),
  },
  "lat-pulldown": {
    label: "高位下拉", specific: true, use: { x: 0, z: 0.36, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.6, spine: lerp(-2, -10, w), ...seatedFeet(0.42), kneeHint: [0, 0.6, 1],
      handL: mix([0.42, 1.8, 0.12], [0.38, 1.16, 0.14], w), handR: mix([-0.42, 1.8, 0.12], [-0.38, 1.16, 0.14], w), elbowHint: [0, 0, -0.5],
    }),
  },
  "seated-row": {
    label: "坐姿划船", specific: true, use: { x: 0, z: 0.6, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.57, spine: lerp(18, -8, w), ...seatedFeet(0.86, 0.3, 0.13), kneeHint: [0, 1.5, 0.3],
      handL: mix([0.07, 0.72, 0.78], [0.1, 0.84, 0.24], w), handR: mix([-0.07, 0.72, 0.78], [-0.1, 0.84, 0.24], w), elbowHint: [0, 0, -0.6],
    }),
  },
  "cable-fly": {
    label: "龙门架夹胸", specific: true, use: { x: 0, z: 0.3, yaw: 0 }, cycle: 3,
    pose: w => ({
      hipY: 0.92, ...standFeet, footL: [0.13, 0.07, 0.12], footR: [-0.13, 0.07, -0.1], spine: 10,
      handL: mix([0.88, 1.48, -0.02], [0.07, 1.22, 0.5], w), handR: mix([-0.88, 1.48, -0.02], [-0.07, 1.22, 0.5], w), elbowHint: [0, -0.6, -0.8],
    }),
  },
  "triceps-pushdown": {
    label: "绳索下压", specific: true, use: { x: 0, z: 0.28, yaw: Math.PI }, cycle: 2.6,
    pose: w => ({
      hipY: 0.92, ...standFeet, spine: 10,
      handL: mix([0.14, 1.24, 0.32], [0.16, 0.78, 0.22], w), handR: mix([-0.14, 1.24, 0.32], [-0.16, 0.78, 0.22], w), elbowHint: [0, 0.3, -0.8],
    }),
  },
  "cable-pull": {
    label: "绳索面拉/直臂下压", specific: true, use: { x: 0, z: 0.32, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.91, ...standFeet, spine: lerp(4, -6, w),
      handL: mix([0.18, 1.44, 0.58], [0.32, 1.48, 0.12], w), handR: mix([-0.18, 1.44, 0.58], [-0.32, 1.48, 0.12], w), elbowHint: [0, 0.2, -0.8],
    }),
  },
  "cable-curl": {
    label: "绳索弯举", specific: true, use: { x: 0, z: 0.28, yaw: Math.PI }, cycle: 2.6,
    pose: w => ({
      hipY: 0.93, ...standFeet, spine: 2,
      handL: mix([0.18, 0.84, 0.22], [0.18, 1.32, 0.28], w), handR: mix([-0.18, 0.84, 0.22], [-0.18, 1.32, 0.28], w), elbowHint: [0, 0.5, -0.6],
    }),
  },
  "treadmill-run": {
    label: "跑步机慢跑", specific: true, use: { x: 0, z: 0.18, yaw: Math.PI }, cycle: 0.72,
    pose: (_w, t) => ({
      floor: 0.24, hipY: 0.9 + 0.025 * Math.abs(Math.sin(t / 0.72 * Math.PI * 2)), spine: 8, gait: { phase: t / 0.72, stride: 1.25 },
    }),
  },
  "elliptical-run": {
    label: "椭圆机有氧", specific: true, use: { x: 0, z: 0.24, yaw: Math.PI }, cycle: 0.9,
    pose: (_w, t) => ({
      floor: 0.20, hipY: 0.9 + 0.02 * Math.abs(Math.sin(t / 0.9 * Math.PI * 2)), spine: 6, gait: { phase: t / 0.9, stride: 1.05 },
    }),
  },
  "erg-row": {
    label: "划船机", specific: true, use: { x: 0, z: 0.32, yaw: Math.PI }, cycle: 2.6,
    pose: w => ({
      hipY: 0.38, hipZ: lerp(0.18, -0.22, w), spine: lerp(22, -14, w),
      footL: [0.12, 0.26, 0.58], footR: [-0.12, 0.26, 0.58], kneeHint: [0, 1.5, 0.3],
      handL: mix([0.14, 0.62, 0.72], [0.18, 0.68, 0.12], w), handR: mix([-0.14, 0.62, 0.72], [-0.18, 0.68, 0.12], w), elbowHint: [0, 0, -0.8],
    }),
  },
  "bike-ride": {
    label: "动感单车/风阻车", specific: true, use: { x: 0, z: 0.34, yaw: Math.PI }, cycle: 1.0,
    pose: (_w, t) => {
      const a = t * Math.PI * 2;
      const s = Math.sin(a), c = Math.cos(a);
      return {
        hipY: 0.86 + Math.abs(s) * 0.015, spine: 24,
        footL: [0.14, 0.36 + s * 0.14, 0.30 + c * 0.12],
        footR: [-0.14, 0.36 - s * 0.14, 0.30 - c * 0.12],
        kneeHint: [0, 1.2, 0.8],
        handL: [0.20, 1.08, 0.52], handR: [-0.20, 1.08, 0.52], elbowHint: [0, -0.4, -0.6],
      };
    },
  },
  "stair-climb": {
    label: "登山机/楼梯机", specific: true, use: { x: 0, z: 0.16, yaw: Math.PI }, cycle: 1.0,
    pose: (_w, t) => ({
      floor: 0.38, hipY: 0.9 + 0.03 * Math.abs(Math.sin(t / 1.0 * Math.PI * 2)), spine: 12, gait: { phase: t / 1.0, stride: 0.95 },
    }),
  },
  "ski-erg": {
    label: "滑雪机", specific: true, use: { x: 0, z: 0.18, yaw: Math.PI }, cycle: 2.4,
    pose: w => ({
      hipY: lerp(0.94, 0.72, w), hipZ: lerp(0, -0.14, w), spine: lerp(-4, 42, w), ...standFeet, kneeHint: [0, 0.4, 1],
      handL: mix([0.18, 1.78, 0.24], [0.22, 0.62, -0.12], w), handR: mix([-0.18, 1.78, 0.24], [-0.22, 0.62, -0.12], w), elbowHint: [0, 0.3, -0.6],
    }),
  },
  "leg-press": {
    label: "腿举", specific: true, use: { x: 0, z: 0.42, yaw: Math.PI }, cycle: 3,
    pose: w => ({
      hipY: 0.5, pitch: -48, spine: 4, kneeHint: [0, 1.6, 0.5],
      footL: mix([0.18, 0.86, 0.74], [0.18, 0.66, 0.54], w), footR: mix([-0.18, 0.86, 0.74], [-0.18, 0.66, 0.54], w),
      handL: [0.33, 0.52, 0.06], handR: [-0.33, 0.52, 0.06], elbowHint: [0, 0.5, -1],
    }),
  },
  "leg-extension": {
    label: "坐姿腿屈伸", specific: true, use: { x: 0, z: 0.18, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.56, spine: -8, kneeHint: [0, 1.2, 0.8],
      footL: mix([0.14, 0.14, 0.40], [0.14, 0.54, 0.76], w), footR: mix([-0.14, 0.14, 0.40], [-0.14, 0.54, 0.76], w),
      handL: [0.28, 0.52, 0.06], handR: [-0.28, 0.52, 0.06], elbowHint: [0, 0.3, -0.8],
    }),
  },
  "leg-curl": {
    label: "坐姿腿弯举", specific: true, use: { x: 0, z: 0.16, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.56, spine: -6, kneeHint: [0, 1.2, 0.8],
      footL: mix([0.14, 0.52, 0.74], [0.14, 0.14, 0.34], w), footR: mix([-0.14, 0.52, 0.74], [-0.14, 0.14, 0.34], w),
      handL: [0.26, 0.64, 0.24], handR: [-0.26, 0.64, 0.24], elbowHint: [0, 0.2, -0.8],
    }),
  },
  "hack-squat": {
    label: "哈克深蹲", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 3.2,
    pose: w => ({
      hipY: lerp(0.84, 0.52, w), hipZ: lerp(-0.14, 0.06, w), pitch: -28, spine: 0,
      footL: [0.17, 0.24, 0.44], footR: [-0.17, 0.24, 0.44], kneeHint: [0, 1.2, 0.9],
      handL: [0.26, lerp(1.26, 0.94, w), -0.04], handR: [-0.26, lerp(1.26, 0.94, w), -0.04], elbowHint: [0, -0.4, 0.6],
    }),
  },
  "hip-abduction": {
    label: "髋外展/内收", specific: true, use: { x: 0, z: 0.18, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.54, spine: -4,
      footL: [lerp(0.12, 0.38, w), 0.18, 0.44], footR: [lerp(-0.12, -0.38, w), 0.18, 0.44], kneeHint: [0, 0.8, 1],
      handL: [0.28, 0.52, 0.04], handR: [-0.28, 0.52, 0.04], elbowHint: [0, 0.3, -0.8],
    }),
  },
  "hip-thrust": {
    label: "器械臀推", specific: true, use: { x: 0, z: 0.02, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: lerp(0.28, 0.52, w), pitch: lerp(-58, -82, w), spine: lerp(18, 4, w),
      footL: [0.16, 0.14, 0.44], footR: [-0.16, 0.14, 0.44], kneeHint: [0, 1.6, 0.4],
      handL: [0.24, lerp(0.38, 0.56, w), 0.04], handR: [-0.24, lerp(0.38, 0.56, w), 0.04], elbowHint: [0, 0.4, -0.6],
    }),
  },
  "calf-raise": {
    label: "坐姿提踵", specific: true, use: { x: 0, z: 0.25, yaw: Math.PI }, cycle: 2.4,
    pose: w => ({
      hipY: 0.52, spine: 4,
      footL: [0.14, lerp(0.12, 0.24, w), 0.48], footR: [-0.14, lerp(0.12, 0.24, w), 0.48], kneeHint: [0, 1.2, 0.6],
      handL: [0.18, 0.72, 0.36], handR: [-0.18, 0.72, 0.36], elbowHint: [0, 0.3, -0.6],
    }),
  },
  "pec-deck": {
    label: "蝴蝶机夹胸", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 3,
    pose: w => ({
      hipY: 0.6, spine: -2, ...seatedFeet(0.44), kneeHint: [0, 0.6, 1],
      handL: mix([0.74, 1.24, 0.0], [0.08, 1.22, 0.42], w), handR: mix([-0.74, 1.24, 0.0], [-0.08, 1.22, 0.42], w), elbowHint: [0, -0.6, -0.8],
    }),
  },
  "rear-delt": {
    label: "反向蝴蝶机飞鸟", specific: true, use: { x: 0, z: 0.16, yaw: Math.PI }, cycle: 3.0,
    pose: w => ({
      hipY: 0.6, spine: 6, ...seatedFeet(0.38), kneeHint: [0, 0.6, 1],
      handL: mix([0.12, 1.22, 0.44], [0.72, 1.24, 0.04], w), handR: mix([-0.12, 1.22, 0.44], [-0.72, 1.24, 0.04], w), elbowHint: [0, -0.3, -0.8],
    }),
  },
  "chest-press": {
    label: "坐姿器械推胸", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.58, spine: -6, ...seatedFeet(0.44), kneeHint: [0, 0.6, 1],
      handL: mix([0.32, 1.12, 0.18], [0.24, 1.16, 0.62], w), handR: mix([-0.32, 1.12, 0.18], [-0.24, 1.16, 0.62], w), elbowHint: [0, -0.4, -0.8],
    }),
  },
  "shoulder-press": {
    label: "器械肩推", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.58, spine: -6, ...seatedFeet(0.44), kneeHint: [0, 0.6, 1],
      handL: mix([0.34, 1.18, 0.12], [0.28, 1.68, 0.10], w), handR: mix([-0.34, 1.18, 0.12], [-0.28, 1.68, 0.10], w), elbowHint: [0, -0.5, -0.5],
    }),
  },
  "machine-lateral": {
    label: "器械侧平举", specific: true, use: { x: 0, z: 0.12, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.58, spine: 0, ...seatedFeet(0.42), kneeHint: [0, 0.6, 1],
      handL: mix([0.24, 0.78, 0.08], [0.64, 1.22, 0.10], w), handR: mix([-0.24, 0.78, 0.08], [-0.64, 1.22, 0.10], w), elbowHint: [0, 0.4, -0.4],
    }),
  },
  "chest-row": {
    label: "胸部支撑器械划船", specific: true, use: { x: 0, z: 0.24, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.58, spine: 12, ...seatedFeet(0.38), kneeHint: [0, 0.6, 1],
      handL: mix([0.24, 1.06, 0.58], [0.28, 1.02, 0.14], w), handR: mix([-0.24, 1.06, 0.58], [-0.28, 1.02, 0.14], w), elbowHint: [0, 0, -0.9],
    }),
  },
  "tbar-row": {
    label: "T杠划船", specific: true, use: { x: 0, z: 0.16, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 0.78, hipZ: -0.14, spine: 48,
      footL: [0.20, 0.14, 0.08], footR: [-0.20, 0.14, 0.08], kneeHint: [0, 0.5, 1],
      handL: mix([0.18, 0.56, 0.46], [0.22, 0.88, 0.18], w), handR: mix([-0.18, 0.56, 0.46], [-0.22, 0.88, 0.18], w), elbowHint: [0, 0.4, -0.8],
    }),
  },
  "assisted-pullup": {
    label: "辅助引体/双杠", specific: true, use: { x: 0, z: 0.12, yaw: Math.PI }, cycle: 2.8,
    pose: w => {
      const hipY = lerp(1.06, 1.44, w);
      return {
        hipY, spine: -4,
        footL: [0.12, hipY - 0.48, -0.28], footR: [-0.12, hipY - 0.48, -0.28], kneeHint: [0, -0.4, 1],
        handL: [0.34, 2.18, 0.08], handR: [-0.34, 2.18, 0.08], elbowHint: [0, -0.5, 0.25],
      };
    },
  },
  "preacher-curl": {
    label: "牧师椅弯举", specific: true, use: { x: 0, z: -0.24, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.56, spine: 16, ...seatedFeet(0.36), kneeHint: [0, 0.6, 1],
      handL: mix([0.18, 0.82, 0.58], [0.18, 1.18, 0.26], w), handR: mix([-0.18, 0.82, 0.58], [-0.18, 1.18, 0.26], w), elbowHint: [0, -0.8, 0.5],
    }),
  },
  "machine-triceps": {
    label: "坐姿器械臂屈伸", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 2.6,
    pose: w => ({
      hipY: 0.56, spine: 6, ...seatedFeet(0.42), kneeHint: [0, 0.6, 1],
      handL: mix([0.24, 1.06, 0.16], [0.24, 0.64, 0.24], w), handR: mix([-0.24, 1.06, 0.16], [-0.24, 0.64, 0.24], w), elbowHint: [0, 0.3, -0.8],
    }),
  },
  "machine-ab": {
    label: "器械卷腹", specific: true, use: { x: 0, z: 0.24, yaw: 0 }, cycle: 2.8,
    pose: w => ({
      hipY: 0.56, spine: lerp(-4, 34, w), neck: lerp(0, 14, w), ...seatedFeet(0.40), kneeHint: [0, 0.6, 1],
      handSpace: "chest", handL: [0.18, 0.38, 0.12], handR: [-0.18, 0.38, 0.12], elbowHint: [0, -0.4, 0.6],
    }),
  },
  "roman-chair": {
    label: "罗马椅背伸", specific: true, use: { x: 0, z: 0.10, yaw: Math.PI }, cycle: 3.0,
    pose: w => ({
      hipY: 0.78, pitch: 38, spine: lerp(48, -6, w),
      footL: [0.12, 0.28, -0.34], footR: [-0.12, 0.28, -0.34], kneeHint: [0, -0.4, 1],
      handSpace: "chest", handL: [0.12, 0.32, 0.14], handR: [-0.12, 0.32, 0.14], elbowHint: [0, -0.2, 0.8],
    }),
  },
  "dip-station": {
    label: "双杠臂屈伸", specific: true, use: { x: 0, z: 0.12, yaw: Math.PI }, cycle: 2.6,
    pose: w => {
      const hipY = lerp(1.16, 0.88, w);
      return {
        hipY, spine: 12,
        footL: [0.11, hipY - 0.68, -0.24], footR: [-0.11, hipY - 0.68, -0.24], kneeHint: [0, -0.3, 1],
        handL: [0.28, 1.28, 0.04], handR: [-0.28, 1.28, 0.04], elbowHint: [0, 0.6, -0.8],
      };
    },
  },
  "pull-up": {
    label: "引体向上", specific: true, use: { x: 0, z: 0.04, yaw: Math.PI }, cycle: 2.8,
    pose: w => {
      const hipY = lerp(1.06, 1.46, w);
      return {
        hipY, hipZ: -0.04, spine: lerp(-4, -10, w), neck: lerp(-16, -6, w),
        footL: [0.1, hipY - 0.74, -0.24], footR: [-0.1, hipY - 0.74, -0.24], kneeHint: [0, -0.2, 1],
        handL: [0.34, 2.24, 0.02], handR: [-0.34, 2.24, 0.02], elbowHint: [0, -0.5, 0.25],
      };
    },
  },
  "hanging-raise": {
    label: "悬垂举腿", specific: true, use: { x: 0, z: 0.04, yaw: Math.PI }, cycle: 2.8,
    pose: w => ({
      hipY: 1.12, spine: lerp(0, -8, w),
      footL: mix([0.11, 0.36, -0.08], [0.11, 1.06, 0.56], w), footR: mix([-0.11, 0.36, -0.08], [-0.11, 1.06, 0.56], w),
      kneeHint: [0, 1.2, 0.8],
      handL: [0.32, 2.22, 0.02], handR: [-0.32, 2.22, 0.02], elbowHint: [0, -0.5, 0.25],
    }),
  },
  "push-up": {
    label: "俯卧撑", specific: true, use: { x: 0.12, z: 0, yaw: Math.PI / 2 }, cycle: 2.4,
    pose: w => {
      const pitch = lerp(66, 80, w);
      return {
        floor: 0.02, hipY: lerp(0.42, 0.22, w), pitch, spine: 0, neck: lerp(-14, -6, w),
        footL: [0.1, 0.07, -0.84], footR: [-0.1, 0.07, -0.84], kneeHint: [0, 0, 1],
        handL: [0.26, 0.1, 0.48], handR: [-0.26, 0.1, 0.48], elbowHint: [0, -0.7, -0.7],
      };
    },
  },
  plank: {
    label: "平板支撑", specific: true, use: { x: 0.12, z: 0, yaw: Math.PI / 2 }, cycle: 4,
    pose: (_w, t) => {
      const breath = Math.sin(t * Math.PI * 2 / 3.6);
      return {
        floor: 0.02, hipY: 0.3 + breath * 0.004, pitch: 80, spine: 0, neck: -12,
        footL: [0.1, 0.07, -0.86], footR: [-0.1, 0.07, -0.86], kneeHint: [0, 0, 1],
        handL: [0.1, 0.07, 0.36], handR: [-0.1, 0.07, 0.36], elbowHint: [0, -1, 0.2],
      };
    },
  },
  crunch: {
    label: "卷腹", specific: true, use: { x: -0.1, z: 0, yaw: -Math.PI / 2 }, cycle: 2.6,
    pose: w => ({
      floor: 0.02, hipY: 0.13, pitch: -86, spine: lerp(0, 34, w), neck: lerp(4, 18, w),
      footL: [0.13, 0.08, 0.5], footR: [-0.13, 0.08, 0.5], kneeHint: [0, 2, 0.4],
      handSpace: "chest", handL: [0.13, 0.22, 0.16], handR: [-0.13, 0.22, 0.16], elbowHint: [0, -0.3, 0.8],
    }),
  },
  burpee: {
    label: "波比跳/登山跑", specific: true, use: { x: 0.06, z: 0, yaw: Math.PI / 2 }, cycle: 2.6,
    pose: w => ({
      floor: 0.02, hipY: lerp(0.92, 0.36, w), pitch: lerp(6, 68, w), spine: lerp(4, 0, w),
      footL: mix([0.14, 0.07, 0.0], [0.12, 0.07, -0.78], w), footR: mix([-0.14, 0.07, 0.0], [-0.12, 0.07, -0.78], w),
      kneeHint: [0, 0.4, 1],
      handL: mix([0.22, 1.56, 0.12], [0.24, 0.10, 0.44], w), handR: mix([-0.22, 1.56, 0.12], [-0.24, 0.10, 0.44], w),
      elbowHint: [0, -0.6, -0.6],
    }),
  },
  stretch: {
    label: "垫上拉伸/放松", specific: true, use: { x: 0, z: 0, yaw: 0 }, cycle: 3.6,
    pose: w => ({
      floor: 0.02, hipY: lerp(0.58, 0.50, w), hipZ: lerp(-0.06, 0.08, w), spine: lerp(6, -12, w),
      footL: [0.14, 0.07, 0.38], footR: [-0.14, 0.07, -0.44], kneeHint: [0, 0.8, 1],
      handL: mix([0.22, 0.92, 0.18], [0.20, 1.48, 0.08], w), handR: mix([-0.22, 0.92, 0.18], [-0.20, 1.48, 0.08], w),
      elbowHint: [0, -0.4, -0.6],
    }),
  },
  "bodyweight-squat": {
    label: "徒手深蹲/开合跳", specific: true, use: { x: 0, z: 0, yaw: 0 }, cycle: 2.6,
    pose: w => ({
      floor: 0.02, hipY: lerp(0.93, 0.54, w), hipZ: lerp(0, -0.22, w), spine: lerp(2, 26, w),
      footL: [0.17, 0.07, 0.02], footR: [-0.17, 0.07, 0.02], kneeHint: [0, 0.45, 1],
      handL: mix([0.22, 0.84, 0.04], [0.18, 1.32, 0.48], w), handR: mix([-0.22, 0.84, 0.04], [-0.18, 1.32, 0.48], w),
      elbowHint: [0, -0.5, -0.6],
    }),
  },
};

export function demoSpec(name: DemoName): DemoSpec { return DEMOS[name] ?? DEMOS.generic; }
/** Smooth rep phase: 0 at rest, 1 at the end of the concentric/eccentric turn. */
export function repPhase(spec: DemoSpec, t: number) { return 0.5 - 0.5 * Math.cos((t / spec.cycle) * Math.PI * 2); }
export { mirror };
