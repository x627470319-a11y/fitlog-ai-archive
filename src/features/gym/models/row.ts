import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Seated cable row: long bench beam, angled foot plate, low pulley and weight tower.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const TZ = -0.98;
  k.rail(g, [-0.38, 0, TZ - 0.18], [-0.38, 0, TZ + 0.2]); k.rail(g, [0.38, 0, TZ - 0.18], [0.38, 0, TZ + 0.2]);
  for (const x of [-0.3, 0.3]) k.beam(g, [x, 0.06, TZ], [x, 1.6, TZ], 0.08);
  k.beam(g, [-0.34, 1.57, TZ], [0.34, 1.57, TZ], 0.08);
  const stackTop = k.stack(g, 0, TZ, 1.45, 0.38, 0.2, 11);
  for (const x of [-0.25, 0.25]) k.box(g, [0.012, 1.1, 0.26], [x, 0.72, TZ], m.plastic, 0.004);
  // Long beam from the tower to the seat end.
  k.beam(g, [0, 0.16, TZ + 0.1], [0, 0.32, 1.12], 0.1);
  k.box(g, [0.5, 0.04, 0.1], [0, 0.02, 1.12], m.rubber, 0.01);
  k.beam(g, [0, 0.06, 1.12], [0, 0.3, 1.12], 0.08);
  k.pad(g, [0.36, 0.09, 0.5], [0, 0.47, 0.62]);
  k.beam(g, [0, 0.25, 0.62], [0, 0.42, 0.62], 0.07);
  // Angled foot plate with green grip strips.
  const plate = k.group(g, [0, 0.3, -0.25]); plate.rotation.x = -0.9;
  k.box(plate, [0.56, 0.32, 0.04], [0, 0, 0], m.graphite, 0.01);
  for (const x of [-0.15, 0.15]) k.box(plate, [0.16, 0.26, 0.012], [x, 0, 0.026], m.accent, 0.004);
  k.beam(g, [0, 0.16, -0.32], [0, 0.32, -0.24], 0.06);
  k.pulley(g, [0, 0.32, TZ + 0.2], "x", 0.05);
  // V-handle.
  const handle = k.group(g, [0, 0.62, -0.18]); handle.userData.dynamic = true;
  for (const s of [-1, 1]) { k.tube(handle, [0, 0, -0.05], [s * 0.07, 0, 0.06], 0.012, m.chrome); k.tube(handle, [s * 0.07, -0.04, 0.06], [s * 0.07, 0.04, 0.06], 0.017, m.rubber); }
  const cable = k.cable(g, [0, 0.32, TZ + 0.2], [0, 0.62, -0.23]);
  const rest = handle.position.clone(), anchor = new THREE.Vector3(0, 0.32, TZ + 0.2);
  return {
    group: g, realScale: true,
    animate(a) {
      const p = a.active ? new THREE.Vector3(0, (a.handL.y + a.handR.y) / 2, (a.handL.z + a.handR.z) / 2 - 0.05) : rest.clone();
      handle.position.copy(p); cable.set(anchor, p.clone().add(new THREE.Vector3(0, 0, -0.05)));
      stackTop.position.y = Math.max(0, p.z - rest.z) * 0.5;
    },
  };
}
