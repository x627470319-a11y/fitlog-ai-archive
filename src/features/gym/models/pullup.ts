import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";
import { lowPolyKit } from "../style/lowPoly";

// 单杠站: freestanding pull-up frame inside a 1 × 1 m footprint, in the low-poly style.
// Two charcoal uprights on front-to-back floor feet with diagonal braces, a steel bar with
// orange grips, orange cube caps on the top joints and orange foot pads. Built at real scale.
export const BAR_Y = 2.25;
export function buildModel(base: ModelKit): BuiltModel {
  const k = lowPolyKit(base), { m } = k;
  const g = new THREE.Group();
  const X = 0.44, H = 2.3, FOOT = 0.44;
  for (const x of [-X, X]) {
    k.beam(g, [x, 0.04, -FOOT], [x, 0.04, FOOT], 0.07);        // floor foot
    k.footCap(g, x, -FOOT, 0.11); k.footCap(g, x, FOOT, 0.11);
    k.beam(g, [x, 0.06, 0], [x, H, 0], 0.08);                   // upright
    k.cap(g, [x, H + 0.045, 0], 0.11);                          // top joint cap
    k.cap(g, [x, 0.1, 0], [0.11, 0.08, 0.11]);                  // base collar
    for (const z of [-1, 1]) k.beam(g, [x, 0.08, z * (FOOT - 0.06)], [x, 0.62, 0], 0.045, m.graphite); // braces
  }
  k.beam(g, [-X, H - 0.02, 0], [X, H - 0.02, 0], 0.07);           // top crossbeam
  k.tube(g, [-X, BAR_Y - 0.08, 0.0], [X, BAR_Y - 0.08, 0.0], 0.018, m.steel); // bar
  for (const s of [-1, 1]) k.tube(g, [s * 0.26, BAR_Y - 0.08, 0], [s * 0.4, BAR_Y - 0.08, 0], 0.024, m.accent); // grips
  return { group: g, realScale: true };
}
