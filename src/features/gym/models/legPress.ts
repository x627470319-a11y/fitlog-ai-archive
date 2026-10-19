import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// 45° plate-loaded leg press: base frame, angled rails, sled with footplate and horns, reclined seat.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const dir = new THREE.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2); // up the rails, away from the seat
  for (const x of [-0.5, 0.5]) {
    k.rail(g, [x, 0, -1.12], [x, 0, 1.08], 0.09);
    k.beam(g, [x * 0.62, 0.3, 0.26], [x * 0.62, 1.44, -0.88], 0.08, m.graphite);
    k.beam(g, [x, 0.06, -0.95], [x * 0.62, 1.44, -0.92], 0.08);
    k.beam(g, [x, 0.06, -0.2], [x * 0.62, 0.72, -0.18], 0.07);
    k.foot(g, [x, 0, 1.08]); k.foot(g, [x, 0, -1.12]);
  }
  k.beam(g, [-0.5, 0.06, -1.1], [0.5, 0.06, -1.1], 0.09);
  k.beam(g, [-0.5, 0.06, 1.05], [0.5, 0.06, 1.05], 0.09);
  k.beam(g, [-0.33, 1.44, -0.9], [0.33, 1.44, -0.9], 0.07);
  // Seat and reclined back pad.
  k.beam(g, [0, 0.06, 0.55], [0, 0.34, 0.5], 0.08);
  k.pad(g, [0.48, 0.09, 0.42], [0, 0.38, 0.4]);
  const back = k.group(g, [0, 0.72, 0.72]); back.rotation.x = 0.84;
  k.pad(back, [0.5, 0.62, 0.09], [0, 0, 0]);
  k.beam(g, [0, 0.06, 0.95], [0, 0.6, 0.86], 0.07);
  for (const s of [-1, 1]) { k.tube(g, [s * 0.32, 0.45, 0.22], [s * 0.32, 0.45, 0.55], 0.018, m.chrome); k.cyl(g, 0.024, 0.14, [s * 0.32, 0.45, 0.26], "z", m.rubber, 14); }
  // Sled.
  const restPos = new THREE.Vector3(0, 0.86, -0.32).addScaledVector(dir, 0.08);
  const sled = k.group(g, [restPos.x, restPos.y, restPos.z]); sled.userData.dynamic = true;
  const face = k.group(sled, [0, 0, 0]); face.rotation.x = Math.PI / 4;
  k.box(face, [0.72, 0.62, 0.04], [0, 0.05, 0], m.graphite, 0.012);
  for (let i = 0; i < 6; i++) k.box(face, [0.6, 0.012, 0.01], [0, -0.18 + i * 0.08, 0.025], m.accent, 0.002);
  for (const s of [-1, 1]) {
    k.box(sled, [0.12, 0.1, 0.3], [s * 0.31, -0.07, -0.08], m.frame, 0.015);
    const horn = k.cyl(sled, 0.025, 0.3, [s * 0.5, 0.05, -0.15], "x", m.steel, 14); horn.rotation.x = 0;
    k.plate(sled, [s * 0.6, 0.05, -0.15], 0.225, 0.06);
    k.plate(sled, [s * 0.665, 0.05, -0.15], 0.225, 0.06);
  }
  k.badge(g, [0, 1.44, -0.86], [0.3, 0.05]);
  return {
    group: g, realScale: true,
    animate(a) {
      if (!a.active) { sled.position.copy(restPos); return; }
      const feet = a.footL.clone().add(a.footR).multiplyScalar(0.5).addScaledVector(dir, 0.08);
      const t = THREE.MathUtils.clamp(feet.clone().sub(restPos).dot(dir), -0.5, 0.05);
      sled.position.copy(restPos).addScaledVector(dir, t);
    },
  };
}
