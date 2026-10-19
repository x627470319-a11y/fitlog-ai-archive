import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Power rack: four 75 mm uprights with hole rows, J-hooks, safety arms, pull-up bar and plate horns.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const X = 0.6, Z = 0.55, H = 2.3;
  for (const x of [-X, X]) {
    k.rail(g, [x, 0, -0.7], [x, 0, 0.7], 0.08);
    for (const z of [-Z, Z]) {
      k.beam(g, [x, 0.06, z], [x, H, z]);
      for (let y = 0.45; y < 2.1; y += 0.075) k.box(g, [0.022, 0.022, 0.006], [x, y, z + (z > 0 ? 0.039 : -0.039)], m.graphite, 0.003);
      k.box(g, [0.09, 0.012, 0.09], [x, H + 0.006, z], m.graphite, 0.004);
    }
    k.beam(g, [x, H - 0.04, -Z], [x, H - 0.04, Z]);
    // Safety arm running front to back at hip-crease height.
    k.beam(g, [x - Math.sign(x) * 0.075, 0.72, -Z - 0.05], [x - Math.sign(x) * 0.075, 0.72, Z + 0.12], 0.05, m.steel);
    // J-hook on the front upright, with a green UHMW liner.
    k.box(g, [0.05, 0.12, 0.09], [x - Math.sign(x) * 0.06, 1.42, Z - 0.02], m.frame, 0.01);
    k.box(g, [0.045, 0.02, 0.07], [x - Math.sign(x) * 0.06, 1.39, Z - 0.075], m.accent, 0.006);
    // Plate horns on the rear uprights.
    for (const y of [0.42, 0.95]) {
      k.cyl(g, 0.025, 0.24, [x + Math.sign(x) * 0.15, y, -Z], "x", m.steel, 16);
      k.plate(g, [x + Math.sign(x) * 0.2, y, -Z], y < 0.6 ? 0.225 : 0.165, 0.055);
    }
  }
  k.beam(g, [-X, 0.06, -Z], [X, 0.06, -Z]);
  k.beam(g, [-X, H - 0.04, -Z], [X, H - 0.04, -Z]);
  k.tube(g, [-X - 0.05, H - 0.12, Z], [X + 0.05, H - 0.12, Z], 0.016, m.chrome); // pull-up bar
  k.badge(g, [0, H - 0.04, -Z - 0.045], [0.34, 0.05]);
  // Platform under the rack: rubber with an oak lifting strip.
  k.box(g, [1.5, 0.025, 1.5], [0, 0.0125, 0], m.rubber, 0.004);
  const bar = k.barbell(g, [0, 1.47, Z - 0.075]); bar.userData.dynamic = true;
  const rest = bar.position.clone();
  return {
    group: g, realScale: true,
    animate(a) {
      if (!a.active) { bar.position.copy(rest); return; }
      // The bar rides on the coach's upper back once the demo starts.
      bar.position.set(0, a.back.y, a.back.z);
    },
  };
}
