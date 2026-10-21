// Coach demonstrations. Pure data: body targets in the coach's own frame
// (origin on the floor at the use point, +Z = the way the coach faces, Y up).
// The 3D rig turns these into joint rotations with two-bone IK.
export type V3 = [number, number, number];
export type DemoName = "generic" | "dumbbell-curl" | "bench-press" | "barbell-squat" | "smith-squat" | "lat-pulldown" | "seated-row" | "cable-fly" | "treadmill-run" | "leg-press" | "pec-deck" | "push-up" | "pull-up" | "plank" | "crunch" | "neutral";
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
  generic: { label: "通用讲解示范", specific: false, cycle: 5.2, pose: (_w, t) => {
    // First half: present the machine with the left hand; second half: an easy air squat.
    const phase = (t % 5.2) / 5.2;
    if (phase < 0.5) {
      const raise = Math.sin(Math.min(1, phase / 0.12) * Math.PI / 2) * (phase > 0.42 ? 1 - (phase - 0.42) / 0.08 : 1);
      return { hipY: 0.93, ...standFeet, neck: 6 * Math.sin(t * 2.4) * raise, spine: 2,
        handL: mix([0.24, 0.82, 0.02], [0.62, 1.32, 0.22], raise), handR: [-0.2, 0.96, -0.06], elbowHint: [-0.4, 1, -0.4] };
    }
    const w = Math.sin((phase - 0.5) / 0.5 * Math.PI);
    return { hipY: lerp(0.93, 0.62, w), hipZ: lerp(0, -0.16, w), spine: lerp(2, 24, w), ...standFeet,
      handL: mix([0.24, 0.82, 0.02], [0.2, 1.28, 0.5], w), handR: mix([-0.24, 0.82, 0.02], [-0.2, 1.28, 0.5], w), kneeHint: [0, 0.5, 1] };
  } },
  "dumbbell-curl": { label: "哑铃弯举", specific: true, use: { x: 0, z: 1.0, yaw: 0 }, cycle: 2.6, pose: w => ({
    hipY: 0.93, ...standFeet, spine: 1, props: "dumbbells",
    handL: mix([0.24, 0.84, 0.06], [0.21, 1.3, 0.24], w), handR: mix([-0.24, 0.84, 0.06], [-0.21, 1.3, 0.24], w), elbowHint: [0, 0.6, -0.5],
  }) },
  "bench-press": { label: "哑铃卧推", specific: true, use: { x: 0, z: 0.22, yaw: 0 }, cycle: 2.8, pose: w => ({
    hipY: 0.6, pitch: -90, ...seatedFeet(0.62, 0.07, 0.24), kneeHint: [0, 2, 0.6], props: "dumbbells",
    handL: mix([0.2, 1.24, -0.5], [0.36, 0.78, -0.46], w), handR: mix([-0.2, 1.24, -0.5], [-0.36, 0.78, -0.46], w), elbowHint: [0, 0, -0.45],
  }) },
  "barbell-squat": { label: "杠铃深蹲", specific: true, use: { x: 0, z: 0.06, yaw: 0 }, cycle: 3.2, pose: w => ({
    hipY: lerp(0.93, 0.52, w), hipZ: lerp(0, -0.26, w), spine: lerp(4, 34, w), footL: [0.17, 0.07, 0.04], footR: [-0.17, 0.07, 0.04], kneeHint: [0, 0.45, 1],
    handSpace: "chest", handL: [0.42, 0.46, -0.1], handR: [-0.42, 0.46, -0.1], elbowHint: [0, -1, -0.6], props: "barbell",
  }) },
  "smith-squat": { label: "史密斯深蹲", specific: true, use: { x: 0, z: 0.12, yaw: 0 }, cycle: 3.2, pose: w => ({
    hipY: lerp(0.93, 0.55, w), hipZ: lerp(0, -0.22, w), spine: lerp(3, 26, w), footL: [0.17, 0.07, 0.1], footR: [-0.17, 0.07, 0.1], kneeHint: [0, 0.45, 1],
    handSpace: "chest", handL: [0.44, 0.46, -0.1], handR: [-0.44, 0.46, -0.1], elbowHint: [0, -1, -0.6],
  }) },
  "lat-pulldown": { label: "高位下拉", specific: true, use: { x: 0, z: 0.36, yaw: Math.PI }, cycle: 2.8, pose: w => ({
    hipY: 0.6, spine: lerp(-2, -10, w), ...seatedFeet(0.42), kneeHint: [0, 0.6, 1],
    handL: mix([0.42, 1.8, 0.12], [0.38, 1.16, 0.14], w), handR: mix([-0.42, 1.8, 0.12], [-0.38, 1.16, 0.14], w), elbowHint: [0, 0, -0.5],
  }) },
  "seated-row": { label: "坐姿划船", specific: true, use: { x: 0, z: 0.6, yaw: Math.PI }, cycle: 2.8, pose: w => ({
    hipY: 0.57, spine: lerp(18, -8, w), ...seatedFeet(0.86, 0.3, 0.13), kneeHint: [0, 1.5, 0.3],
    handL: mix([0.07, 0.72, 0.78], [0.1, 0.84, 0.24], w), handR: mix([-0.07, 0.72, 0.78], [-0.1, 0.84, 0.24], w), elbowHint: [0, 0, -0.6],
  }) },
  "cable-fly": { label: "龙门架夹胸", specific: true, use: { x: 0, z: 0.3, yaw: 0 }, cycle: 3, pose: w => ({
    hipY: 0.92, ...standFeet, footL: [0.13, 0.07, 0.12], footR: [-0.13, 0.07, -0.1], spine: 10,
    handL: mix([0.88, 1.48, -0.02], [0.07, 1.22, 0.5], w), handR: mix([-0.88, 1.48, -0.02], [-0.07, 1.22, 0.5], w), elbowHint: [0, -0.6, -0.8],
  }) },
  "treadmill-run": { label: "跑步机慢跑", specific: true, use: { x: 0, z: 0.18, yaw: Math.PI }, cycle: 0.72, pose: (_w, t) => ({
    floor: 0.24, hipY: 0.9 + 0.025 * Math.abs(Math.sin(t / 0.72 * Math.PI * 2)), spine: 8, gait: { phase: t / 0.72, stride: 1.25 },
  }) },
  "leg-press": { label: "腿举", specific: true, use: { x: 0, z: 0.42, yaw: Math.PI }, cycle: 3, pose: w => ({
    hipY: 0.5, pitch: -48, spine: 4, kneeHint: [0, 1.6, 0.5],
    footL: mix([0.18, 0.86, 0.74], [0.18, 0.66, 0.54], w), footR: mix([-0.18, 0.86, 0.74], [-0.18, 0.66, 0.54], w),
    handL: [0.33, 0.52, 0.06], handR: [-0.33, 0.52, 0.06], elbowHint: [0, 0.5, -1],
  }) },
  "pec-deck": { label: "蝴蝶机夹胸", specific: true, use: { x: 0, z: 0.14, yaw: 0 }, cycle: 3, pose: w => ({
    hipY: 0.6, spine: -2, ...seatedFeet(0.44), kneeHint: [0, 0.6, 1],
    handL: mix([0.74, 1.24, 0.0], [0.08, 1.22, 0.42], w), handR: mix([-0.74, 1.24, 0.0], [-0.08, 1.22, 0.42], w), elbowHint: [0, -0.6, -0.8],
  }) },
  // Floor mat: the coach lies along the mat's length (facing +X of the mat) and does push-ups.
  // Body is a straight plank pivoting on the toes; hands stay planted under the shoulders.
  "push-up": { label: "俯卧撑", specific: true, use: { x: 0.12, z: 0, yaw: Math.PI / 2 }, cycle: 2.4, pose: w => {
    const pitch = lerp(66, 80, w);
    return { floor: 0.02, hipY: lerp(0.42, 0.22, w), pitch, spine: 0, neck: lerp(-14, -6, w),
      footL: [0.1, 0.07, -0.84], footR: [-0.1, 0.07, -0.84], kneeHint: [0, 0, 1],
      handL: [0.26, 0.1, 0.48], handR: [-0.26, 0.1, 0.48], elbowHint: [0, -0.7, -0.7] };
  } },
  // Forearm plank: a static hold (no rep cycle); only a slow breath moves the hips.
  plank: { label: "平板支撑", specific: true, use: { x: 0.12, z: 0, yaw: Math.PI / 2 }, cycle: 4, pose: (_w, t) => {
    const breath = Math.sin(t * Math.PI * 2 / 3.6);
    return { floor: 0.02, hipY: 0.3 + breath * 0.004, pitch: 80, spine: 0, neck: -12,
      footL: [0.1, 0.07, -0.86], footR: [-0.1, 0.07, -0.86], kneeHint: [0, 0, 1],
      handL: [0.1, 0.07, 0.36], handR: [-0.1, 0.07, 0.36], elbowHint: [0, -1, 0.2] };
  } },
  // QA2 #3: crunch family (卷腹 / 俄罗斯转体 / 举腿) — lying face up on the mat, knees bent, shoulders curl up.
  crunch: { label: "卷腹", specific: true, use: { x: -0.1, z: 0, yaw: -Math.PI / 2 }, cycle: 2.6, pose: w => ({
    floor: 0.02, hipY: 0.13, pitch: -86, spine: lerp(0, 34, w), neck: lerp(4, 18, w),
    footL: [0.13, 0.08, 0.5], footR: [-0.13, 0.08, 0.5], kneeHint: [0, 2, 0.4],
    handSpace: "chest", handL: [0.13, 0.22, 0.16], handR: [-0.13, 0.22, 0.16], elbowHint: [0, -0.3, 0.8],
  }) },
  // QA2 #3: neutral stance for moves without their own animation (stretches, burpees, jumping jacks …).
  // The coach stands beside the equipment and breathes — never a wrong exercise.
  neutral: { label: "动作示意", specific: false, cycle: 4, pose: (_w, t) => {
    const breath = Math.sin(t * Math.PI * 2 / 3.6);
    return { hipY: 0.93, ...standFeet, spine: 1 + breath * 0.6, neck: 2,
      handL: [0.2, 0.86 + breath * 0.004, 0.04], handR: [-0.2, 0.86 + breath * 0.004, 0.04], elbowHint: [0.4, 0, -0.3] };
  } },
  // Pull-up station: the coach steps under the bar, grips it slightly wider than shoulders and
  // pulls from a dead hang until the chin clears the bar; knees stay softly bent behind.
  "pull-up": { label: "引体向上", specific: true, use: { x: 0, z: 0, yaw: 0 }, cycle: 2.8, pose: w => {
    const hipY = lerp(1.06, 1.46, w);
    return { hipY, hipZ: -0.04, spine: lerp(-4, -10, w), neck: lerp(-16, -6, w),
      footL: [0.1, hipY - 0.74, -0.24], footR: [-0.1, hipY - 0.74, -0.24], kneeHint: [0, -0.2, 1],
      handL: [0.34, 2.24, 0.02], handR: [-0.34, 2.24, 0.02], elbowHint: [0, -0.5, 0.25] };
  } },
};
export function demoSpec(name: DemoName) { return DEMOS[name] ?? DEMOS.generic; }
/** Smooth rep phase: 0 at rest, 1 at the end of the concentric/eccentric turn. */
export function repPhase(spec: DemoSpec, t: number) { return 0.5 - 0.5 * Math.cos((t / spec.cycle) * Math.PI * 2); }
export { mirror };
