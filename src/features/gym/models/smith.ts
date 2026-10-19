import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Smith machine: outer frame, chrome guide rails, carriage hooks and a fixed-path bar.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const X = 0.85, Z = 0.6, H = 2.3, RAIL = 0.72;
  for (const x of [-X, X]) {
    k.rail(g, [x, 0, -0.72], [x, 0, 0.72], 0.08);
    for (const z of [-Z, Z]) k.beam(g, [x, 0.06, z], [x, H, z], 0.08);
    k.beam(g, [x, H - 0.04, -Z], [x, H - 0.04, Z], 0.08);
    k.beam(g, [x, 0.1, 0], [x - Math.sign(x) * (X - RAIL), 0.1, 0], 0.06);
    k.beam(g, [x, H - 0.1, 0], [x - Math.sign(x) * (X - RAIL), H - 0.1, 0], 0.06);
    k.tube(g, [Math.sign(x) * RAIL, 0.1, 0], [Math.sign(x) * RAIL, H - 0.1, 0], 0.02, m.chrome);
    // Safety stops.
    k.box(g, [0.1, 0.05, 0.1], [Math.sign(x) * RAIL, 0.62, 0], m.accent, 0.01);
    for (const y of [0.45, 0.9]) { k.cyl(g, 0.025, 0.22, [x + Math.sign(x) * 0.14, y, -Z], "x", m.steel, 16); k.plate(g, [x + Math.sign(x) * 0.18, y, -Z], 0.2, 0.05); }
  }
  for (const z of [-Z, Z]) k.beam(g, [-X, H - 0.04, z], [X, H - 0.04, z], 0.08);
  k.beam(g, [-X, 0.06, -Z], [X, 0.06, -Z], 0.08);
  k.badge(g, [0, H - 0.04, Z + 0.046], [0.4, 0.05]);
  // Moving carriage: bar, sleeves, plates and the two sliding blocks.
  const carriage = k.group(g, [0, 1.38, 0]); carriage.userData.dynamic = true;
  k.cyl(carriage, 0.016, 1.62, [0, 0, 0], "x", m.chrome, 16);
  for (const s of [-1, 1]) {
    k.box(carriage, [0.09, 0.16, 0.09], [s * RAIL, 0.02, 0], m.frame, 0.012);
    k.box(carriage, [0.03, 0.03, 0.09], [s * (RAIL - 0.06), -0.02, 0.06], m.accent, 0.006);
    k.cyl(carriage, 0.025, 0.3, [s * 0.94, 0, 0], "x", m.steel, 16);
    k.plate(carriage, [s * 0.86, 0, 0], 0.225, 0.06);
  }
  const rest = carriage.position.y;
  return { group: g, realScale: true, animate(a) { carriage.position.y = a.active ? THREE.MathUtils.clamp(a.back.y, 0.7, 2.0) : rest; } };
}
