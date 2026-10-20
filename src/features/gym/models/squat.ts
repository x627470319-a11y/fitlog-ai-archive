import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";
import { lowPolyKit } from "../style/lowPoly";

// Power rack in the low-poly style: charcoal uprights with orange caps and feet,
// J-hooks and safety arms, pull-up bar, plate horns and a barbell with octagonal plates.
export function buildModel(base: ModelKit): BuiltModel {
  const k = lowPolyKit(base), { m } = k;
  const g = new THREE.Group();
  const X = 0.6, Z = 0.55, H = 2.3;
  for (const x of [-X, X]) {
    k.rail(g, [x, 0, -0.7], [x, 0, 0.7], 0.08);
    for (const zz of [-0.7, 0.7]) k.footCap(g, x, zz, 0.12);
    for (const z of [-Z, Z]) {
      k.beam(g, [x, 0.06, z], [x, H, z], 0.08);
      k.cap(g, [x, H + 0.04, z], 0.11);
      // Hole row as flat dark notches.
      for (let y = 0.5; y < 2.05; y += 0.15) k.box(g, [0.03, 0.03, 0.006], [x, y, z + (z > 0 ? 0.041 : -0.041)], m.graphite);
    }
    k.beam(g, [x, H - 0.04, -Z], [x, H - 0.04, Z], 0.07);
    // Safety arm with an orange end stop.
    const sx = x - Math.sign(x) * 0.075;
    k.beam(g, [sx, 0.72, -Z - 0.05], [sx, 0.72, Z + 0.12], 0.05, m.steel);
    k.cap(g, [sx, 0.72, Z + 0.15], [0.07, 0.07, 0.04]);
    // J-hook in accent orange.
    k.box(g, [0.05, 0.12, 0.09], [x - Math.sign(x) * 0.06, 1.42, Z - 0.02], m.accent);
    // Plate horns on the rear uprights.
    for (const y of [0.42, 0.95]) {
      k.cyl(g, 0.025, 0.24, [x + Math.sign(x) * 0.15, y, -Z], "x", m.steel, 8);
      k.plate(g, [x + Math.sign(x) * 0.2, y, -Z], y < 0.6 ? 0.225 : 0.165, 0.055);
    }
  }
  k.beam(g, [-X, 0.06, -Z], [X, 0.06, -Z], 0.07);
  k.beam(g, [-X, H - 0.04, -Z], [X, H - 0.04, -Z], 0.07);
  k.tube(g, [-X - 0.05, H - 0.12, Z], [X + 0.05, H - 0.12, Z], 0.018, m.steel); // pull-up bar
  k.box(g, [1.5, 0.025, 1.5], [0, 0.0125, 0], m.rubber); // platform
  const bar = k.barbell(g, [0, 1.47, Z - 0.075]); bar.userData.dynamic = true;
  const rest = bar.position.clone();
  return {
    group: g, realScale: true,
    animate(a) {
      if (!a.active) { bar.position.copy(rest); return; }
      bar.position.set(0, a.back.y, a.back.z);
    },
  };
}
