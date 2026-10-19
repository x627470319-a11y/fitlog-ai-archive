import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Pec deck / fly machine: tower with stack, upright back pad, seat and two swinging arms with grips.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const TZ = -0.5;
  k.rail(g, [-0.55, 0, -0.68], [-0.55, 0, 0.62]); k.rail(g, [0.55, 0, -0.68], [0.55, 0, 0.62]);
  k.rail(g, [-0.55, 0, TZ], [0.55, 0, TZ]);
  for (const x of [-0.28, 0.28]) k.beam(g, [x, 0.06, TZ], [x, 1.98, TZ], 0.08);
  k.beam(g, [-0.32, 1.95, TZ], [0.32, 1.95, TZ], 0.08);
  k.stack(g, 0, TZ, 1.7, 0.38, 0.2, 13);
  for (const x of [-0.24, 0.24]) k.box(g, [0.012, 1.2, 0.26], [x, 0.8, TZ], m.plastic, 0.004);
  // Back pad and seat.
  k.beam(g, [0, 0.06, -0.18], [0, 1.25, -0.18], 0.07);
  k.pad(g, [0.36, 0.62, 0.09], [0, 1.0, -0.11]);
  k.beam(g, [0, 0.06, 0.2], [0, 0.44, 0.18], 0.08);
  k.pad(g, [0.42, 0.08, 0.38], [0, 0.49, 0.18]);
  k.box(g, [0.4, 0.03, 0.14], [0, 0.12, 0.5], m.rubber, 0.006);
  // Swing arms pivot just behind the shoulders.
  k.beam(g, [0, 1.95, TZ], [0, 1.8, -0.2], 0.08);
  const pivots = [-1, 1].map(s => new THREE.Vector3(s * 0.12, 1.78, -0.2));
  const arms = pivots.map((p, i) => {
    const s = i ? 1 : -1;
    const arm = k.group(g, [p.x, p.y, p.z]); arm.userData.dynamic = true;
    k.cyl(arm, 0.05, 0.08, [0, 0, 0], "y", m.graphite, 18);
    k.beam(arm, [0, 0, 0], [0, 0, 0.66], 0.06);
    k.beam(arm, [0, 0, 0.66], [0, -0.5, 0.66], 0.05, m.graphite);
    k.tube(arm, [0, -0.62, 0.66], [0, -0.48, 0.66], 0.022, m.rubber);
    k.pad(arm, [0.05, 0.3, 0.1], [0, -0.38, 0.6]);
    arm.rotation.y = s * 1.15;
    return arm;
  });
  const rest = [-1.15, 1.15];
  return {
    group: g, realScale: true,
    animate(a) {
      const hands = [a.handR, a.handL];
      arms.forEach((arm, i) => {
        arm.rotation.y = a.active ? Math.atan2(hands[i].x - pivots[i].x, hands[i].z - pivots[i].z) : rest[i];
      });
    },
  };
}
