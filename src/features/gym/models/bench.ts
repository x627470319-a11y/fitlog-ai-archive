import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Adjustable flat/incline bench: spine rail, split pads, ladder adjuster, front wheels and rear handle.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  k.beam(g, [0, 0.2, -0.62], [0, 0.2, 0.62], 0.08);
  k.box(g, [0.62, 0.05, 0.08], [0, 0.04, 0.6], m.frame, 0.01);
  k.box(g, [0.5, 0.05, 0.08], [0, 0.04, -0.62], m.frame, 0.01);
  k.beam(g, [0, 0.06, 0.6], [0, 0.22, 0.56], 0.07); k.beam(g, [0, 0.06, -0.62], [0, 0.22, -0.58], 0.07);
  for (const s of [-1, 1]) { k.cyl(g, 0.045, 0.04, [s * 0.27, 0.045, -0.7], "x", m.rubber, 20); k.foot(g, [s * 0.28, 0, 0.6]); }
  k.tube(g, [-0.18, 0.18, -0.74], [0.18, 0.18, -0.74], 0.016, m.chrome);
  k.tube(g, [-0.18, 0.18, -0.74], [-0.18, 0.2, -0.62], 0.016, m.chrome); k.tube(g, [0.18, 0.18, -0.74], [0.18, 0.2, -0.62], 0.016, m.chrome);
  // Pad supports and the ladder.
  k.beam(g, [0, 0.24, 0.38], [0, 0.4, 0.38], 0.06); k.beam(g, [0, 0.24, -0.2], [0, 0.4, -0.2], 0.06);
  for (let i = 0; i < 5; i++) k.box(g, [0.1, 0.018, 0.03], [0, 0.26 + i * 0.012, -0.05 - i * 0.07], m.steel, 0.004);
  k.box(g, [0.22, 0.03, 0.82], [0, 0.415, -0.25], m.graphite, 0.008);
  k.box(g, [0.22, 0.03, 0.4], [0, 0.415, 0.42], m.graphite, 0.008);
  k.pad(g, [0.29, 0.07, 0.84], [0, 0.465, -0.25]);
  k.pad(g, [0.29, 0.07, 0.4], [0, 0.465, 0.42]);
  k.box(g, [0.06, 0.012, 0.02], [0, 0.501, -0.62], m.accent, 0.003);
  return { group: g, realScale: true };
}
