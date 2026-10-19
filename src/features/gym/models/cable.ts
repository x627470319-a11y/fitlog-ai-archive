import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Cable crossover: twin weight towers, adjustable pulley columns, top bridge with pull-up handles.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const TX = 1.38, H = 2.4;
  const tops: THREE.Group[] = [], pulleys: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const x = s * TX;
    k.rail(g, [x - 0.22, 0, -0.55], [x - 0.22, 0, 0.55]); k.rail(g, [x + 0.22, 0, -0.55], [x + 0.22, 0, 0.55]);
    for (const dx of [-0.2, 0.2]) k.beam(g, [x + dx, 0.06, -0.3], [x + dx, H, -0.3], 0.08);
    tops.push(k.stack(g, x, -0.3, 1.9, 0.38, 0.2, 13));
    for (const dx of [-0.25, 0.25]) k.box(g, [0.012, 1.3, 0.28], [x + dx, 0.8, -0.3], m.plastic, 0.004);
    k.box(g, [0.012, 0.9, 0.02], [x - s * 0.256, 0.95, -0.3 + 0.1], m.accent, 0.003);
    // Pulley column with height-adjust holes.
    const cx = x - s * 0.26;
    k.beam(g, [cx, 0.06, 0.08], [cx, H - 0.1, 0.08], 0.07, m.graphite);
    for (let y = 0.4; y < 2.2; y += 0.1) k.box(g, [0.006, 0.02, 0.02], [cx - s * 0.036, y, 0.08], m.accent, 0.002);
    k.beam(g, [x, H - 0.05, -0.3], [cx, H - 0.05, 0.08], 0.07);
    const p = new THREE.Vector3(cx - s * 0.07, 2.0, 0.12); pulleys.push(p);
    k.box(g, [0.1, 0.16, 0.1], [cx - s * 0.04, 2.0, 0.1], m.frame, 0.015);
    k.pulley(g, [p.x, p.y, p.z], "z", 0.045);
    k.foot(g, [x - 0.22, 0, 0.55]); k.foot(g, [x + 0.22, 0, 0.55]);
  }
  k.beam(g, [-TX, H - 0.05, -0.3], [TX, H - 0.05, -0.3], 0.09);
  for (const s of [-1, 1]) k.tube(g, [s * 0.45, H - 0.05, -0.3], [s * 0.6, H - 0.2, 0.05], 0.018, m.chrome);
  k.tube(g, [-0.6, H - 0.2, 0.05], [0.6, H - 0.2, 0.05], 0.016, m.chrome);
  k.badge(g, [0, H - 0.05, -0.3 + 0.048], [0.5, 0.06]);
  const handles = pulleys.map(p => {
    const h = k.group(g, [p.x, p.y - 0.35, p.z + 0.05]); h.userData.dynamic = true;
    k.tube(h, [0, -0.06, 0], [0, 0.06, 0], 0.018, m.rubber); k.tube(h, [0, 0.06, 0], [0, 0.09, -0.02], 0.008, m.chrome);
    return h;
  });
  const cables = pulleys.map((p, i) => k.cable(g, [p.x, p.y, p.z], [handles[i].position.x, handles[i].position.y, handles[i].position.z]));
  const rests = handles.map(h => h.position.clone());
  return {
    group: g, realScale: true,
    animate(a) {
      // Index 0 is the tower on -X (coach's right when facing +Z), 1 is +X (left hand).
      const hands = [a.handR, a.handL];
      handles.forEach((h, i) => {
        const p = a.active ? hands[i].clone() : rests[i].clone();
        h.position.copy(p); cables[i].set(pulleys[i], p);
        tops[i].position.y = a.active ? Math.min(0.45, pulleys[i].distanceTo(p) - pulleys[i].distanceTo(rests[i])) * 0.5 : 0;
      });
    },
  };
}
