import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Two-tier dumbbell rack with graded hex dumbbells (rubber heads, knurled chrome handles).
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  for (const x of [-1.16, 1.16]) {
    k.beam(g, [x, 0.04, 0.36], [x, 0.04, -0.36], 0.07);
    k.beam(g, [x, 0.04, 0.3], [x, 0.5, 0.16], 0.07);
    k.beam(g, [x, 0.04, -0.3], [x, 0.84, -0.14], 0.07);
    k.beam(g, [x, 0.5, 0.16], [x, 0.84, -0.14], 0.06);
    k.foot(g, [x, 0, 0.36]); k.foot(g, [x, 0, -0.36]);
    k.box(g, [0.012, 0.16, 0.05], [x + Math.sign(x) * 0.04, 0.6, 0.02], m.accent, 0.004);
  }
  const tiers = [{ y: 0.5, z: 0.16 }, { y: 0.84, z: -0.14 }];
  for (const t of tiers) for (const dz of [-0.07, 0.07]) k.beam(g, [-1.16, t.y, t.z + dz], [1.16, t.y, t.z + dz], 0.05, m.graphite);
  const pairs: THREE.Group[] = [];
  const dumbbell = (parent: THREE.Object3D, x: number, r: number) => {
    const d = k.group(parent, [x, 0, 0]);
    const head = Math.max(0.05, r * 1.1);
    k.cyl(d, 0.016, 0.14, [0, 0, 0], "z", m.chrome, 12);
    for (const s of [-1, 1]) {
      const h = k.cyl(d, r, head, [0, 0, s * (0.07 + head / 2)], "z", m.rubber, 6);
      h.rotation.y = Math.PI / 6;
      k.cyl(d, r * 0.45, head + 0.004, [0, 0, s * (0.07 + head / 2)], "z", m.chrome, 16);
    }
    return d;
  };
  tiers.forEach((t, ti) => {
    for (let i = 0; i < 6; i++) {
      const r = 0.045 + (ti * 6 + i) * 0.0045;
      const pair = k.group(g, [-0.95 + i * 0.38, t.y + 0.025 + r, t.z]);
      pair.rotation.x = -0.12;
      dumbbell(pair, -0.075, r); dumbbell(pair, 0.075, r);
      pairs.push(pair);
    }
  });
  k.badge(g, [0, 0.5, 0.26], [0.42, 0.05]);
  const taken = pairs[3]; taken.userData.dynamic = true;
  return { group: g, realScale: true, animate(a) { taken.visible = !a.active; } };
}
