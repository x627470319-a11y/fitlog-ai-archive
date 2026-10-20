import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";
import { lowPolyKit } from "../style/lowPoly";

// Two-tier dumbbell rack in the low-poly style: charcoal A-frame ends with orange caps and feet,
// graded hex dumbbells (charcoal heads, steel handles, orange end caps on the heavy row).
export function buildModel(base: ModelKit): BuiltModel {
  const k = lowPolyKit(base), { m } = k;
  const g = new THREE.Group();
  for (const x of [-1.16, 1.16]) {
    k.beam(g, [x, 0.04, 0.36], [x, 0.04, -0.36], 0.07);
    k.beam(g, [x, 0.04, 0.3], [x, 0.5, 0.16], 0.07);
    k.beam(g, [x, 0.04, -0.3], [x, 0.84, -0.14], 0.07);
    k.beam(g, [x, 0.5, 0.16], [x, 0.84, -0.14], 0.06);
    k.footCap(g, x, 0.36, 0.12); k.footCap(g, x, -0.36, 0.12);
    k.cap(g, [x, 0.5, 0.16], 0.1); k.cap(g, [x, 0.84, -0.14], 0.1);
  }
  const tiers = [{ y: 0.5, z: 0.16 }, { y: 0.84, z: -0.14 }];
  for (const t of tiers) for (const dz of [-0.07, 0.07]) k.beam(g, [-1.16, t.y, t.z + dz], [1.16, t.y, t.z + dz], 0.05, m.graphite);
  const pairs: THREE.Group[] = [];
  const dumbbell = (parent: THREE.Object3D, x: number, r: number, accent: boolean) => {
    const d = k.group(parent, [x, 0, 0]);
    const head = Math.max(0.05, r * 1.1);
    k.cyl(d, 0.016, 0.14, [0, 0, 0], "z", m.steel, 6);
    for (const s of [-1, 1]) {
      const h = k.cyl(d, r, head, [0, 0, s * (0.07 + head / 2)], "z", m.rubber, 6);
      h.rotation.y = Math.PI / 6;
      k.cyl(d, r * 0.45, head + 0.004, [0, 0, s * (0.07 + head / 2)], "z", accent ? m.accent : m.steel, 6);
    }
    return d;
  };
  tiers.forEach((t, ti) => {
    for (let i = 0; i < 6; i++) {
      const r = 0.045 + (ti * 6 + i) * 0.0045;
      const pair = k.group(g, [-0.95 + i * 0.38, t.y + 0.025 + r, t.z]);
      pair.rotation.x = -0.12;
      dumbbell(pair, -0.075, r, ti === 1); dumbbell(pair, 0.075, r, ti === 1);
      pairs.push(pair);
    }
  });
  const taken = pairs[3]; taken.userData.dynamic = true;
  return { group: g, realScale: true, animate(a) { taken.visible = !a.active; } };
}
