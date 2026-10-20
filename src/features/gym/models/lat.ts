import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";
import { lowPolyKit } from "../style/lowPoly";

// Lat pulldown in the low-poly style: charcoal tower and boom, orange joint caps and feet,
// faceted weight stack, wide bar with orange grips, seat and knee rollers.
export function buildModel(base: ModelKit): BuiltModel {
  const k = lowPolyKit(base), { m } = k;
  const g = new THREE.Group();
  const TZ = -0.52, H = 2.3;
  k.rail(g, [-0.42, 0, -0.72], [-0.42, 0, 0.72]); k.rail(g, [0.42, 0, -0.72], [0.42, 0, 0.72]);
  k.rail(g, [-0.42, 0, TZ], [0.42, 0, TZ]); k.rail(g, [-0.42, 0, 0.55], [0.42, 0, 0.55]);
  for (const x of [-0.42, 0.42]) for (const z of [-0.72, 0.72]) k.footCap(g, x, z, 0.12);
  for (const x of [-0.32, 0.32]) { k.beam(g, [x, 0.06, TZ], [x, H, TZ], 0.08); }
  k.beam(g, [-0.36, H - 0.03, TZ], [0.36, H - 0.03, TZ], 0.08);
  for (const x of [-0.36, 0.36]) k.cap(g, [x, H - 0.03, TZ], 0.11);
  const stackTop = k.stack(g, 0, TZ, 1.95, 0.4, 0.22, 14);
  for (const x of [-0.27, 0.27]) k.box(g, [0.012, 1.35, 0.3], [x, 0.85, TZ], m.plastic);
  // Boom to the front pulley, capped in orange at the joint.
  k.beam(g, [0, H - 0.03, TZ], [0, H - 0.03, 0.26], 0.09);
  k.cap(g, [0, H - 0.03, 0.3], 0.1);
  k.pulley(g, [0, H - 0.1, 0.24], "x", 0.06);
  k.pulley(g, [0, H - 0.1, TZ + 0.05], "x", 0.06);
  // Seat column with knee-pad rollers.
  k.beam(g, [0, 0.06, 0.55], [0, 0.48, 0.42], 0.08);
  k.pad(g, [0.42, 0.09, 0.4], [0, 0.52, 0.4]);
  k.beam(g, [0, 0.4, 0.42], [0, 0.72, 0.12], 0.06);
  k.cap(g, [0, 0.44, 0.42], 0.09);
  k.tube(g, [-0.24, 0.74, 0.1], [0.24, 0.74, 0.1], 0.02, m.steel);
  for (const x of [-0.16, 0.16]) k.cyl(g, 0.06, 0.18, [x, 0.74, 0.1], "x", m.pad, 8);
  k.box(g, [0.36, 0.03, 0.18], [0, 0.12, -0.02], m.rubber);
  // Bar with bent wings and orange grips.
  const bar = k.group(g, [0, 1.85, 0.24]); bar.userData.dynamic = true;
  k.tube(bar, [-0.36, 0, 0], [0.36, 0, 0], 0.017, m.steel);
  for (const s of [-1, 1]) { k.tube(bar, [s * 0.36, 0, 0], [s * 0.6, -0.1, 0], 0.017, m.steel); k.tube(bar, [s * 0.44, -0.035, 0], [s * 0.58, -0.092, 0], 0.024, m.accent); }
  const cable = k.cable(g, [0, H - 0.16, 0.24], [0, 1.85, 0.24]);
  const rest = bar.position.clone(), top = new THREE.Vector3(0, H - 0.16, 0.24);
  return {
    group: g, realScale: true,
    animate(a) {
      const y = a.active ? THREE.MathUtils.clamp((a.handL.y + a.handR.y) / 2, 1.0, 2.0) : rest.y;
      const z = a.active ? THREE.MathUtils.clamp((a.handL.z + a.handR.z) / 2, 0.05, 0.4) : rest.z;
      bar.position.set(0, y, z); cable.set(top, new THREE.Vector3(0, y, z));
      stackTop.position.y = Math.max(0, rest.y - y) * 0.55;
    },
  };
}
