import * as THREE from "three";
import { demoSpec, repPhase, type BodyPose, type DemoName, type V3 } from "./demos";
import type { CoachSample, CoachWalk } from "./nav";

// Procedural humanoid coach: blocky but proportioned (≈1.80 m), joint hierarchy,
// two-bone IK for arms/legs and a procedural walk/run cycle. No external assets.
const THIGH = 0.42, SHIN = 0.42, UPPER = 0.29, FORE = 0.26, ANKLE_H = 0.065;
const STAND: BodyPose = { hipY: 0.93, footL: [0.11, 0.07, 0.02], footR: [-0.11, 0.07, 0.02], handL: [0.23, 0.83, 0.0], handR: [-0.23, 0.83, 0.0], spine: 1 };

const deg = THREE.MathUtils.degToRad;
const tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();

export function createCoachRig() {
  const skin = new THREE.MeshStandardMaterial({ color: "#d6a07a", roughness: 0.62 });
  const shirt = new THREE.MeshStandardMaterial({ color: "#139162", roughness: 0.7 });
  const shirtDark = new THREE.MeshStandardMaterial({ color: "#0b5c3e", roughness: 0.7 });
  const shorts = new THREE.MeshStandardMaterial({ color: "#1d2322", roughness: 0.75 });
  const shoe = new THREE.MeshStandardMaterial({ color: "#eef1ef", roughness: 0.5 });
  const sole = new THREE.MeshStandardMaterial({ color: "#1fb37a", roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: "#1d1915", roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: "#121514", roughness: 0.4, metalness: 0.4 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#dfe3e5", metalness: 1, roughness: 0.2 });
  const materials = [skin, shirt, shirtDark, shorts, shoe, sole, hair, dark, chrome];
  const geometries: THREE.BufferGeometry[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  const rbox = (w: number, h: number, d: number, r = 0.03) => geo(new THREE.BoxGeometry(w, h, d, 1, 1, 1));
  function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, pos: V3, scale?: V3) {
    const m = new THREE.Mesh(geometry, material); m.position.set(...pos); if (scale) m.scale.set(...scale);
    m.castShadow = true; m.receiveShadow = false; parent.add(m); return m;
  }
  const capsule = (r: number, len: number) => geo(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14));
  const sphere = (r: number) => geo(new THREE.SphereGeometry(r, 18, 14));
  const round = (w: number, h: number, d: number) => { const g = geo(new THREE.SphereGeometry(0.5, 20, 16)); g.scale(w, h, d); return g; };
  void rbox;

  const object = new THREE.Group(); object.name = "3D 教练";
  const hips = new THREE.Group(); object.add(hips);
  part(hips, round(0.33, 0.2, 0.22), shorts, [0, -0.02, 0]);
  const spine = new THREE.Group(); spine.position.set(0, 0.05, 0); hips.add(spine);
  // Torso: abdomen, chest with pec mass, lats, shoulders.
  part(spine, round(0.3, 0.26, 0.2), shirt, [0, 0.12, 0]);
  part(spine, round(0.42, 0.32, 0.24), shirt, [0, 0.33, 0.005]);
  for (const s of [-1, 1]) part(spine, round(0.16, 0.11, 0.06), shirt, [s * 0.08, 0.35, 0.08]);
  part(spine, round(0.36, 0.05, 0.22), shirtDark, [0, 0.0, 0]);
  const neck = new THREE.Group(); neck.position.set(0, 0.49, 0); spine.add(neck);
  part(neck, capsule(0.055, 0.12), skin, [0, 0.04, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.1, 0.0); neck.add(head);
  part(head, round(0.2, 0.25, 0.22), skin, [0, 0.11, 0.01]);
  part(head, round(0.215, 0.13, 0.225), hair, [0, 0.2, -0.008]);
  part(head, round(0.2, 0.16, 0.06), hair, [0, 0.14, -0.09]);
  for (const s of [-1, 1]) {
    part(head, sphere(0.014), dark, [s * 0.045, 0.125, 0.112]);
    part(head, round(0.045, 0.012, 0.02), hair, [s * 0.045, 0.155, 0.11]);
    part(head, round(0.03, 0.06, 0.03), skin, [s * 0.103, 0.11, 0.0]);
  }
  part(head, round(0.06, 0.012, 0.02), shirtDark, [0, 0.06, 0.112]);
  type Limb = { upper: THREE.Group; lower: THREE.Group; end: THREE.Group; side: 1 | -1 };
  function arm(side: 1 | -1): Limb {
    const upper = new THREE.Group(); upper.position.set(side * 0.215, 0.44, 0); spine.add(upper);
    part(upper, sphere(0.066), shirt, [side * 0.005, -0.005, 0]);
    part(upper, capsule(0.058, UPPER), skin, [0, -UPPER / 2, 0]);
    part(upper, round(0.085, 0.13, 0.09), skin, [0, -UPPER * 0.48, 0.02]);
    part(upper, geo(new THREE.CylinderGeometry(0.066, 0.068, 0.07, 14)), shirtDark, [0, -0.06, 0]);
    const lower = new THREE.Group(); lower.position.set(0, -UPPER, 0); upper.add(lower);
    part(lower, capsule(0.048, FORE), skin, [0, -FORE / 2, 0]);
    const end = new THREE.Group(); end.position.set(0, -FORE, 0); lower.add(end);
    part(end, round(0.06, 0.1, 0.085), skin, [0, -0.045, 0.005]);
    return { upper, lower, end, side };
  }
  function leg(side: 1 | -1): Limb {
    const upper = new THREE.Group(); upper.position.set(side * 0.1, -0.03, 0); hips.add(upper);
    part(upper, capsule(0.085, THIGH), skin, [0, -THIGH / 2 - 0.01, 0]);
    part(upper, geo(new THREE.CylinderGeometry(0.1, 0.095, 0.2, 16)), shorts, [0, -0.08, 0]);
    const lower = new THREE.Group(); lower.position.set(0, -THIGH, 0); upper.add(lower);
    part(lower, capsule(0.062, SHIN), skin, [0, -SHIN / 2, 0]);
    part(lower, round(0.1, 0.16, 0.11), skin, [0, -0.13, -0.02]);
    part(lower, geo(new THREE.CylinderGeometry(0.052, 0.055, 0.06, 12)), shoe, [0, -SHIN + 0.03, 0]);
    const end = new THREE.Group(); end.position.set(0, -SHIN, 0); lower.add(end);
    part(end, round(0.105, 0.075, 0.27), shoe, [0, -0.03, 0.055]);
    part(end, round(0.11, 0.025, 0.28), sole, [0, -0.06, 0.055]);
    return { upper, lower, end, side };
  }
  const armL = arm(1), armR = arm(-1), legL = leg(1), legR = leg(-1);
  // Body meshes (not the hand-held props): a coach style can hide these and dress the joints instead.
  const bodyParts: THREE.Mesh[] = []; object.traverse(o => { if (o instanceof THREE.Mesh) bodyParts.push(o); });
  // Hex dumbbells carried in both hands for free-weight demos.
  const dumbbells = [armL, armR].map(limb => {
    const d = new THREE.Group(); d.position.set(0, -0.05, 0.01);
    part(d, geo(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 10)), chrome, [0, 0, 0]).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const h = part(d, geo(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 6)), dark, [s * 0.11, 0, 0]); h.rotation.z = Math.PI / 2; }
    d.visible = false; limb.end.add(d); return d;
  });

  // ---- posing ----
  const coachQ = new THREE.Quaternion();
  function toWorldDir(v: V3, frame: THREE.Object3D) { frame.getWorldQuaternion(tmpQ); return new THREE.Vector3(...v).applyQuaternion(tmpQ); }
  function solve(limb: Limb, target: THREE.Vector3, hint: THREE.Vector3, L1: number, L2: number, isArm: boolean) {
    const S = limb.upper.getWorldPosition(new THREE.Vector3());
    const D = target.clone().sub(S); let d = D.length();
    const Dn = d > 1e-5 ? D.divideScalar(d) : new THREE.Vector3(0, -1, 0);
    d = THREE.MathUtils.clamp(d, Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.999);
    let perp = hint.clone().sub(Dn.clone().multiplyScalar(hint.dot(Dn)));
    if (perp.lengthSq() < 1e-6) perp = new THREE.Vector3(0, 0, 1).cross(Dn);
    perp.normalize();
    const a = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const u = Dn.clone().multiplyScalar(Math.cos(a)).addScaledVector(perp, Math.sin(a)).normalize();
    const E = S.clone().addScaledVector(u, L1), T = S.clone().addScaledVector(Dn, d);
    const f = T.sub(E).normalize();
    const y = u.clone().negate(), z = (isArm ? perp.clone().negate() : perp.clone());
    z.sub(y.clone().multiplyScalar(z.dot(y))).normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    tmpM.makeBasis(x, y, z);
    const world = new THREE.Quaternion().setFromRotationMatrix(tmpM);
    limb.upper.parent!.getWorldQuaternion(tmpQ);
    limb.upper.quaternion.copy(tmpQ.invert().multiply(world));
    const bend = Math.acos(THREE.MathUtils.clamp(u.dot(f), -1, 1));
    limb.lower.rotation.set(isArm ? -bend : bend, 0, 0);
  }
  function levelFoot(limb: Limb, pitch = 0) {
    // Keep the shoe parallel to the coach's ground frame.
    limb.end.parent!.getWorldQuaternion(tmpQ);
    const target = coachQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
    limb.end.quaternion.copy(tmpQ.invert().multiply(target));
  }
  function gaitPose(limb: Limb, phase: number, stride: number, isArm: boolean) {
    const p = phase * Math.PI * 2 + (limb.side > 0 ? 0 : Math.PI);
    const run = stride > 1.1;
    limb.upper.quaternion.identity(); limb.lower.rotation.set(0, 0, 0); limb.end.rotation.set(0, 0, 0);
    if (isArm) {
      limb.upper.rotation.set(deg(24 * stride) * Math.sin(p), 0, limb.side * deg(7));
      limb.lower.rotation.x = -deg(run ? 85 : 18 + 10 * Math.max(0, -Math.sin(p)));
    } else {
      limb.upper.rotation.x = -deg(26 * stride) * Math.sin(p);
      limb.lower.rotation.x = deg(8 + (run ? 70 : 42) * Math.pow(Math.max(0, Math.sin(p + 1.1)), 2));
      limb.end.rotation.x = -deg(8) * Math.sin(p);
    }
  }
  const handTarget = (v: V3 | undefined, fallback: V3, space: "coach" | "chest") => {
    const p = new THREE.Vector3(...(v ?? fallback));
    return space === "chest" ? spine.localToWorld(p) : object.localToWorld(p);
  };
  function applyPose(pose: BodyPose) {
    hips.position.set(0, pose.hipY + (pose.floor ?? 0), pose.hipZ ?? 0);
    hips.rotation.set(deg(pose.pitch ?? 0), 0, 0);
    spine.rotation.set(deg(pose.spine ?? 0), 0, 0);
    neck.rotation.set(deg(pose.neck ?? 0), 0, 0);
    object.updateMatrixWorld(true);
    object.getWorldQuaternion(coachQ);
    if (pose.gait) {
      for (const limb of [armL, armR]) gaitPose(limb, pose.gait.phase, pose.gait.stride, true);
      for (const limb of [legL, legR]) gaitPose(limb, pose.gait.phase, pose.gait.stride, false);
      object.updateMatrixWorld(true);
      return;
    }
    const floor = pose.floor ?? 0;
    const lift = (v: V3 | undefined, fb: V3): V3 => { const p = v ?? fb; return [p[0], p[1] + floor, p[2]]; };
    const kneeHint = pose.kneeHint ?? [0, 0, 1];
    for (const limb of [legL, legR]) {
      const target = object.localToWorld(new THREE.Vector3(...lift(limb.side > 0 ? pose.footL : pose.footR, limb.side > 0 ? STAND.footL! : STAND.footR!)));
      const hint = toWorldDir([kneeHint[0] + limb.side * 0.15, kneeHint[1], kneeHint[2]], hips);
      solve(limb, target, hint, THIGH, SHIN, false);
      limb.lower.updateMatrixWorld(true); levelFoot(limb);
    }
    object.updateMatrixWorld(true);
    const space = pose.handSpace ?? "coach";
    const elbowHint = pose.elbowHint ?? [0, -0.3, -1];
    for (const limb of [armL, armR]) {
      const raw = limb.side > 0 ? pose.handL : pose.handR, fb = limb.side > 0 ? STAND.handL! : STAND.handR!;
      const target = handTarget(space === "chest" ? raw : lift(raw, fb), fb, space);
      const hint = toWorldDir([elbowHint[0] + limb.side * 0.45, elbowHint[1], elbowHint[2]], hips);
      solve(limb, target, hint, UPPER, FORE, true);
      limb.end.rotation.set(0, 0, 0);
    }
    object.updateMatrixWorld(true);
  }
  const lerp = THREE.MathUtils.lerp;
  const mixV = (a: V3 | undefined, b: V3 | undefined, w: number, fb: V3): V3 => { const p = a ?? fb, q = b ?? fb; return [lerp(p[0], q[0], w), lerp(p[1], q[1], w), lerp(p[2], q[2], w)]; };
  function blend(a: BodyPose, b: BodyPose, w: number): BodyPose {
    if (w >= 1) return b;
    return { ...b, floor: lerp(a.floor ?? 0, b.floor ?? 0, w), hipY: lerp(a.hipY, b.hipY, w), hipZ: lerp(a.hipZ ?? 0, b.hipZ ?? 0, w), pitch: lerp(a.pitch ?? 0, b.pitch ?? 0, w),
      spine: lerp(a.spine ?? 0, b.spine ?? 0, w), neck: lerp(a.neck ?? 0, b.neck ?? 0, w), gait: undefined, handSpace: "coach",
      handL: mixV(a.handL, b.handSpace === "chest" ? undefined : b.handL, w, STAND.handL!), handR: mixV(a.handR, b.handSpace === "chest" ? undefined : b.handR, w, STAND.handR!),
      footL: mixV(a.footL, b.footL, w, STAND.footL!), footR: mixV(a.footR, b.footR, w, STAND.footR!), props: w > 0.5 ? b.props : undefined };
  }

  let heading = 0, lastTime = 0, w = 0, demoActive = false, demo: DemoName | null = null;
  const anchors = { handL: new THREE.Vector3(), handR: new THREE.Vector3(), back: new THREE.Vector3(), footL: new THREE.Vector3(), footR: new THREE.Vector3() };
  return {
    object,
    anchors,
    bodyParts,
    joints: { hips, spine, neck, head, armL, armR, legL, legR },
    get demoActive() { return demoActive; },
    get phase() { return w; },
    /** Demo being performed (null while walking / idle). */
    get demo() { return demo; },
    /** Poses the coach for this frame. time is seconds of animation clock. */
    update(sample: CoachSample, walk: CoachWalk, time: number, animate: boolean) {
      const dt = lastTime ? Math.min(0.1, Math.max(0, time - lastTime)) : 0; lastTime = time;
      object.position.set(sample.x, 0, sample.z);
      const delta = Math.atan2(Math.sin(sample.heading - heading), Math.cos(sample.heading - heading));
      heading = animate ? heading + delta * Math.min(1, dt * (sample.walking ? 12 : 7)) : sample.heading;
      object.rotation.y = heading;
      let pose: BodyPose;
      demoActive = false; w = 0; demo = null;
      if (sample.walking) {
        const travelled = sample.progress * walk.distances[walk.distances.length - 1];
        pose = { hipY: 0.92 + 0.018 * Math.abs(Math.cos(travelled / 1.3 * Math.PI * 2)), spine: 4, gait: { phase: travelled / 1.3, stride: 0.95 } };
      } else if (sample.arrived) {
        const spec = demoSpec(walk.demo);
        const t = Math.max(0, sample.demoTime - 0.7);
        w = animate ? repPhase(spec, t) : spec.specific ? 0.5 : 0;
        const target = spec.pose(w, animate ? t : 0.8);
        const settle = animate ? THREE.MathUtils.smoothstep(sample.demoTime, 0, 0.7) : 1;
        pose = target.gait ? (settle < 1 ? blend(STAND, { ...target, gait: undefined, hipY: 0.93 }, settle) : target) : blend(STAND, target, settle);
        demoActive = settle >= 1 && spec.specific; demo = walk.demo;
      } else {
        const breath = animate ? Math.sin(time * 1.6) : 0;
        pose = { ...STAND, spine: 1 + breath, handL: [0.23, 0.83 + breath * 0.005, 0], neck: breath };
      }
      applyPose(pose);
      dumbbells.forEach(d => { d.visible = pose.props === "dumbbells"; });
      armL.end.getWorldPosition(anchors.handL); armR.end.getWorldPosition(anchors.handR);
      anchors.handL.y -= 0.05; anchors.handR.y -= 0.05;
      spine.localToWorld(anchors.back.set(0, 0.47, -0.15));
      legL.end.getWorldPosition(anchors.footL); legR.end.getWorldPosition(anchors.footR);
      void tmpV; void ANKLE_H;
    },
    dispose() { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); },
  };
}
export type CoachRig = ReturnType<typeof createCoachRig>;
