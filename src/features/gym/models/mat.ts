import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";
import { lowPolyKit } from "../style/lowPoly";

// 垫上训练区 in the low-poly style: a dark 1.9 × 0.95 m exercise mat inside the 2 × 1 m
// footprint with a faceted foam roller at the foot end and a small kettlebell at the head
// end (+X, where the coach's hands go), both on the back edge clear of the coach. Real scale.
const MAT_W = 1.9, MAT_D = 0.95, MAT_T = 0.024;

export function buildModel(base: ModelKit): BuiltModel {
  const k = lowPolyKit(base), { m } = k;
  const g = new THREE.Group();
  k.box(g, [MAT_W, MAT_T, MAT_D], [0, MAT_T / 2, 0], m.graphite);
  // Thin orange line marking the hand end of the mat.
  k.box(g, [0.035, 0.003, MAT_D - 0.12], [MAT_W / 2 - 0.08, MAT_T + 0.0015, 0], m.accent);
  k.roller(g, [-0.62, MAT_T + 0.075, -0.33], 0.46, 0.075);
  k.kettlebell(g, [0.8, MAT_T, -0.31], 0.1);
  return { group: g, realScale: true };
}
