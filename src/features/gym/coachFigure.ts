import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CoachRig } from "./coachRig";
import type { DemoName } from "./demos";

/**
 * Coach style C 「白色陶土人台」: a faceless, soft-clay mannequin (white top, graphite tights, accent shoes)
 * parented on the procedural IK rig — every demo works unchanged — plus an accent light-trail that traces
 * the hands / bar path, and a gentle breathing pulse for static holds (plank, stretches).
 */
export type CoachStyle = "clay" | "classic";
export const DEFAULT_COACH_STYLE: CoachStyle = "clay";
/** Dev comparison only: `?coachDemo=plank` forces a demo on whatever the coach walks to. */
export function readDemoOverride(names: readonly string[]): string | null {
  if (typeof window === "undefined") return null;
  const d = new URLSearchParams(window.location.search).get("coachDemo"); return d && names.includes(d) ? d : null;
}
/** `?coach=classic` brings back the old capsule coach for comparison. */
export function readCoachStyle(): CoachStyle {
  if (typeof window === "undefined") return DEFAULT_COACH_STYLE;
  return new URLSearchParams(window.location.search).get("coach") === "classic" ? "classic" : DEFAULT_COACH_STYLE;
}

type Limb = CoachRig["joints"]["armL"];
const SMOOTH = (prof: [number, number][], len: number, seg: number, radial: number) => {
  const curve = new THREE.SplineCurve(prof.map(([t, r]) => new THREE.Vector2(r, -t * len)));
  const pts = curve.getPoints(seg);
  // Close both ends with a rounded cap so segments read as one continuous body.
  const top = pts[0].x, bot = pts[pts.length - 1].x;
  const capTop = [0.0, 0.55, 0.85].map(a => new THREE.Vector2(top * Math.sin(a * Math.PI / 2), top * 0.5 * Math.cos(a * Math.PI / 2)));
  const capBot = [0.85, 0.55, 0.0].map(a => new THREE.Vector2(bot * Math.sin(a * Math.PI / 2), -len - bot * 0.5 * Math.cos(a * Math.PI / 2)));
  return new THREE.LatheGeometry([...capTop, ...pts, ...capBot], radial);
};

/**
 * Mannequin fist, merged into one mesh (one draw call per hand, ≈1.2k tris desktop · 0.8k phone): a soft palm block, four
 * curled finger arcs closing around the grip axis (local X, where the dumbbell handle / machine handle sits),
 * a thumb laid across them and a small wrist ball. Hand frame: −Y runs from the wrist to the knuckles.
 */
function clayHand(side: 1 | -1, compact: boolean) {
  const tubeSeg = compact ? 7 : 10, ring = compact ? 5 : 7;
  const grip = new THREE.Vector3(0, -0.052, 0.011); // handle centre (matches the rig's dumbbell)
  const parts: THREE.BufferGeometry[] = [];
  // Wrist: a small ball that blends the forearm taper into the back of the hand.
  const wrist = new THREE.SphereGeometry(0.03, ring + 2, ring - 1); wrist.scale(1.15, 1, 0.9); wrist.translate(0, -0.006, -0.006); parts.push(wrist);
  const palm = new RoundedBoxGeometry(0.068, 0.07, 0.03, 2, 0.0145); palm.translate(0, -0.032, -0.01); parts.push(palm);
  // Fingers: index → little finger, slightly shorter and thinner towards the little finger.
  const fingers: [x: number, r: number, tube: number, arc: number][] = [[0.0225, 0.021, 0.0094, 1.12], [0.0075, 0.022, 0.0098, 1.16], [-0.0075, 0.021, 0.0094, 1.12], [-0.0215, 0.019, 0.0086, 1.06]];
  for (const [x, r, tube, arc] of fingers) {
    const f = new THREE.TorusGeometry(r, tube, ring, tubeSeg, arc * Math.PI);
    // Torus starts on +X and sweeps CCW in XY; turn it so it starts at the knuckles (back, below the grip),
    // passes under and in front of the handle and ends curled back up towards the palm.
    // Rounded finger tip so the open tube end never shows (the knuckle end is buried in the palm).
    const a = arc * Math.PI, tip = new THREE.SphereGeometry(tube, 6, 4); tip.translate(r * Math.cos(a), r * Math.sin(a), 0);
    for (const g of [f, tip]) { g.rotateY(-Math.PI / 2); g.rotateX(Math.PI - 0.5); g.translate(x * side, grip.y, grip.z); parts.push(g); }
  }
  const thumb = new THREE.CapsuleGeometry(0.0098, 0.03, 2, ring + 1);
  thumb.rotateZ(Math.PI / 2 - 0.35 * side); thumb.translate(-side * 0.012, grip.y + 0.017, grip.z + 0.024); parts.push(thumb);
  const geo = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g))); parts.forEach(g => g.dispose());
  return geo; // keep each primitive's smooth normals (recomputing on the non-indexed merge would facet it)
}

/** What the light trail follows, per demo family: the most meaningful moving end-effector. */
export type TrailTarget = "hands" | "bar" | "feet" | "chest" | "back" | "hips" | "none";
export const TRAIL_TARGETS: Record<DemoName, TrailTarget> = {
  generic: "hands",
  neutral: "hips",
  // Free weights & benches
  "dumbbell-curl": "hands", "dumbbell-press": "hands", "lateral-raise": "hands", "goblet-squat": "hips", "dumbbell-rdl": "hands",
  "bench-press": "hands", "split-squat": "hips",
  // Racks
  "barbell-squat": "bar", "barbell-deadlift": "hands", "barbell-press": "hands", "smith-squat": "bar",
  // Cables
  "lat-pulldown": "hands", "seated-row": "hands", "cable-fly": "hands", "triceps-pushdown": "hands", "cable-pull": "hands", "cable-curl": "hands",
  // Cardio
  "treadmill-run": "none", "elliptical-run": "none", "erg-row": "hands", "bike-ride": "feet", "stair-climb": "none", "ski-erg": "hands",
  // Lower-body machines
  "leg-press": "feet", "leg-extension": "feet", "leg-curl": "feet", "hack-squat": "hips", "hip-abduction": "feet", "hip-thrust": "hips", "calf-raise": "feet",
  // Upper-body machines & stations
  "pec-deck": "hands", "rear-delt": "hands", "chest-press": "hands", "shoulder-press": "hands", "machine-lateral": "hands",
  "chest-row": "hands", "tbar-row": "hands", "assisted-pullup": "chest",
  "preacher-curl": "hands", "machine-triceps": "hands", "machine-ab": "chest", "roman-chair": "chest", "dip-station": "chest",
  "pull-up": "chest", "hanging-raise": "feet",
  // Floor mat
  "push-up": "back", plank: "hips", crunch: "chest", burpee: "back", stretch: "hips", "bodyweight-squat": "hips",
};

export function buildClayCoach(rig: CoachRig, opts: { accent: string; compact: boolean; dark: boolean }) {
  const j = rig.joints;
  const owned: { dispose(): void }[] = []; const meshes: THREE.Mesh[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const radial = opts.compact ? 14 : 24, seg = opts.compact ? 8 : 16;
  const physical = (p: THREE.MeshPhysicalMaterialParameters) => own(opts.compact ? new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness, metalness: 0 }) : new THREE.MeshPhysicalMaterial(p));
  const clay = physical({ color: "#f3f0eb", roughness: 0.58, metalness: 0, sheen: 0.5, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.55, clearcoat: 0.08, clearcoatRoughness: 0.6 });
  const tights = physical({ color: "#2a2c30", roughness: 0.72, metalness: 0, sheen: 0.35, sheenColor: new THREE.Color("#8a8f99"), sheenRoughness: 0.5 });
  const shoe = own(new THREE.MeshStandardMaterial({ color: opts.accent, roughness: 0.45, metalness: 0 }));
  const sole = own(new THREE.MeshStandardMaterial({ color: "#f6f4f0", roughness: 0.6, metalness: 0 }));
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number] = [0, 0, 0], scale?: [number, number, number]) => {
    const o = new THREE.Mesh(own(geo), m); o.position.set(...pos); if (scale) o.scale.set(...scale); o.castShadow = true; o.receiveShadow = !opts.compact; parent.add(o); meshes.push(o); return o;
  };
  const ball = (r: number) => new THREE.SphereGeometry(r, radial, Math.max(10, radial * 0.6) | 0);
  const len = (g: THREE.Object3D) => Math.abs(g.position.y);

  // Torso: athletic V (chest wider than waist), flattened front-to-back, slight forward chest.
  const torsoH = j.neck.position.y;
  add(j.spine, SMOOTH([[0, 0.118], [0.3, 0.116], [0.55, 0.145], [0.78, 0.165], [0.93, 0.125], [1, 0.07]], torsoH, seg, radial), clay, [0, torsoH, 0.004], [1.24, 1, 0.68]);
  // Pelvis in tights, tucked under the torso.
  add(j.hips, ball(0.15), tights, [0, 0.0, -0.005], [0.98, 0.82, 0.72]);
  // Neck + faceless head: an egg tilted slightly forward, with a soft jaw plane.
  add(j.neck, new THREE.CylinderGeometry(0.043, 0.052, 0.13, radial), clay, [0, 0.04, 0.004]);
  const head = add(j.head, ball(0.1), clay, [0, 0.105, 0.012], [0.86, 1.1, 0.98]); head.rotation.x = 0.12;
  // Arms: deltoid, upper arm, elbow, forearm, mitten hand closed around the grip point.
  for (const a of [j.armL, j.armR] as Limb[]) {
    const U = len(a.lower), F = len(a.end);
    add(a.upper, ball(0.068), clay, [a.side * 0.004, -0.01, 0], [1, 0.95, 1]);
    add(a.upper, SMOOTH([[0, 0.058], [0.3, 0.056], [0.65, 0.048], [1, 0.04]], U - 0.02, seg, radial), clay, [0, -0.02, 0]);
    add(a.lower, ball(0.041), clay);
    add(a.lower, SMOOTH([[0, 0.041], [0.25, 0.045], [0.7, 0.034], [1, 0.028]], F - 0.03, seg, radial), clay, [0, -0.01, 0]);
    add(a.end, clayHand(a.side, opts.compact), clay);
  }
  // Legs: hip ball, thigh, knee, shin with calf, in graphite tights; accent shoe with a white sole.
  for (const l of [j.legL, j.legR] as Limb[]) {
    const T = len(l.lower), S = len(l.end);
    add(l.upper, ball(0.085), tights, [0, -0.02, 0]);
    add(l.upper, SMOOTH([[0, 0.086], [0.3, 0.083], [0.72, 0.066], [1, 0.054]], T - 0.03, seg, radial), tights, [0, -0.02, 0]);
    add(l.lower, ball(0.056), tights);
    add(l.lower, SMOOTH([[0, 0.054], [0.22, 0.062], [0.6, 0.047], [1, 0.036]], S - 0.06, seg, radial), tights, [0, -0.01, 0]);
    add(l.end, new RoundedBoxGeometry(0.092, 0.07, 0.25, 3, 0.032), shoe, [0, -0.03, 0.055]);
    add(l.end, new RoundedBoxGeometry(0.098, 0.022, 0.26, 2, 0.01), sole, [0, -0.064, 0.055]);
  }

  // ---- light trail (hands / bar path) ----
  const trail = createTrail(opts);
  // ---- breathing pulse for static holds ----
  const pulseTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.62, "rgba(255,255,255,0.0)"); gr.addColorStop(0.8, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return own(t); })();
  const pulse = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), own(new THREE.MeshBasicMaterial({ map: pulseTex, color: opts.accent, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
  pulse.rotation.x = -Math.PI / 2; pulse.renderOrder = 4; pulse.visible = false;
  const history: { t: number; x: number; y: number; z: number }[] = [];
  let pulseAmt = 0, lastT = 0, lastTarget: TrailTarget = "hands";
  const v = new THREE.Vector3(), hip = new THREE.Vector3();
  const bar = new THREE.Vector3(), chest = new THREE.Vector3(), hipsP = new THREE.Vector3(), footL = new THREE.Vector3(), footR = new THREE.Vector3();
  const trailPoints = (t: TrailTarget): THREE.Vector3[] => {
    switch (t) {
      case "none": return [];
      case "bar": return [bar.copy(rig.anchors.handL).add(rig.anchors.handR).multiplyScalar(0.5)];
      // Sternum, just in front of the chest surface.
      case "chest": return [j.spine.localToWorld(chest.set(0, 0.36, 0.13))];
      // Between the shoulder blades, on the surface (the rig's "back" anchor sits higher, where a bar rests).
      case "back": return [j.spine.localToWorld(chest.set(0, 0.36, -0.1))];
      case "hips": return [j.hips.getWorldPosition(hipsP)];
      // Outer edge of the mid-foot: what drives the platform. Feet move along the shin, so a point inside the
      // shoe would hide the stroke; just outside it the ribbon reads as a clean push line beside each leg.
      case "feet": return [j.legL.end.localToWorld(footL.set(j.legL.side * 0.07, -0.01, 0.08)), j.legR.end.localToWorld(footR.set(j.legR.side * 0.07, -0.01, 0.08))];
      default: return [rig.anchors.handL, rig.anchors.handR];
    }
  };
  const baseEmissive = new THREE.Color(opts.accent);

  return {
    meshes,
    /** Add the world-space helpers (trail ribbons and pulse ring) to the scene. */
    helpers: [trail.object, pulse] as THREE.Object3D[],
    setVisible(on: boolean) { meshes.forEach(m => { m.visible = on; }); if (!on) { trail.object.visible = false; pulse.visible = false; } },
    update(time: number, camera: THREE.Camera, animate: boolean) {
      const dt = lastT ? Math.min(0.1, Math.max(0, time - lastT)) : 0; lastT = time;
      const active = rig.demoActive && animate;
      // The demo family picks the end-effector(s) to trace; their motion range over the last 1.6 s decides
      // between "moving" (trail) and "static hold" (pulse).
      const target: TrailTarget = rig.demo ? TRAIL_TARGETS[rig.demo] ?? "hands" : "hands";
      const pts = trailPoints(target);
      v.set(0, 0, 0); pts.forEach(p => v.add(p)); if (pts.length) v.multiplyScalar(1 / pts.length);
      if (target !== lastTarget) { history.length = 0; lastTarget = target; }
      if (active && pts.length) history.push({ t: time, x: v.x, y: v.y, z: v.z }); else history.length = 0;
      while (history.length && time - history[0].t > 1.6) history.shift();
      let range = 0;
      if (history.length > 4 && time - history[0].t > 1.0) {
        const xs = history.map(h => h.x), ys = history.map(h => h.y), zs = history.map(h => h.z);
        range = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), Math.max(...zs) - Math.min(...zs));
      }
      const settled = history.length > 4 && time - history[0].t > 1.0;
      const isStatic = active && settled && range < 0.06;
      trail.update(time, camera, active && !isStatic && pts.length > 0, pts);
      // Breathing pulse: ring on the floor around the body + a faint warm glow in the clay.
      pulseAmt = THREE.MathUtils.damp(pulseAmt, isStatic ? 1 : 0, 4, dt);
      pulse.visible = pulseAmt > 0.01;
      if (pulse.visible) {
        j.hips.getWorldPosition(hip);
        const b = 0.5 + 0.5 * Math.sin(time * Math.PI * 2 / 3.6);
        pulse.position.set(hip.x, 0.03, hip.z); pulse.scale.setScalar(1.5 + 0.22 * b);
        (pulse.material as THREE.MeshBasicMaterial).opacity = pulseAmt * (opts.compact ? 0.32 : 0.45) * (0.55 + 0.45 * b);
        const e = pulseAmt * 0.08 * b; (clay as THREE.MeshStandardMaterial).emissive.copy(baseEmissive).multiplyScalar(e);
      } else (clay as THREE.MeshStandardMaterial).emissive.setRGB(0, 0, 0);
    },
    dispose() { trail.dispose(); pulse.removeFromParent(); meshes.forEach(m => m.removeFromParent()); owned.forEach(o => o.dispose()); },
  };
}

/** Smooth fading ribbons (Catmull-Rom through recent samples), camera-facing, tapered head→tail. */
function createTrail(opts: { accent: string; compact: boolean; dark: boolean }) {
  const LIFE = opts.compact ? 1.6 : 2.2, MAX = 64, M = opts.compact ? 28 : 48, WIDTH = opts.compact ? 0.032 : 0.05;
  const ribbons = [0, 1].map(() => {
    const pos = new Float32Array(M * 2 * 3), alpha = new Float32Array(M * 2), edge = new Float32Array(M * 2), idx: number[] = [];
    for (let i = 0; i < M; i++) { edge[i * 2] = 1; edge[i * 2 + 1] = -1; }
    for (let i = 0; i < M - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1)); geo.setAttribute("edge", new THREE.BufferAttribute(edge, 1)); geo.setIndex(idx);
    return { geo, pos, alpha, samples: [] as { t: number; p: THREE.Vector3 }[] };
  });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: opts.dark ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
    uniforms: { color: { value: new THREE.Color(opts.accent) }, strength: { value: opts.compact ? 0.6 : 0.95 } },
    vertexShader: "attribute float alpha; attribute float edge; varying float vA; varying float vEdge; void main(){ vA = alpha; vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 color; uniform float strength; varying float vA; varying float vEdge; void main(){ float core = 1.0 - smoothstep(0.0, 1.0, abs(vEdge)); float a = vA * strength * (0.35 + 0.65 * core); vec3 c = mix(color, vec3(1.0), 0.35 * core * vA); gl_FragColor = vec4(c, a); }",
  });
  const object = new THREE.Group(); object.name = "教练轨迹";
  // Behind the body (e.g. bar on the back) the trail still reads, dimmed: a second pass only where occluded.
  const ghost = mat.clone(); ghost.depthFunc = THREE.GreaterDepth; ghost.uniforms.strength.value = mat.uniforms.strength.value * 0.35;
  ribbons.forEach(r => { for (const m of [new THREE.Mesh(r.geo, mat), new THREE.Mesh(r.geo, ghost)]) { m.frustumCulled = false; m.renderOrder = 6; object.add(m); } });
  const curve = new THREE.CatmullRomCurve3([], false, "centripetal");
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3(), camPos = new THREE.Vector3();
  let fade = 0;
  return {
    object,
    update(time: number, camera: THREE.Camera, on: boolean, anchors: THREE.Vector3[]) {
      fade = on ? Math.min(1, fade + 0.08) : Math.max(0, fade - 0.06);
      object.visible = fade > 0.01;
      camera.getWorldPosition(camPos);
      ribbons.forEach((r, k) => {
        const p = anchors[k];
        const last = r.samples[r.samples.length - 1];
        if ((!on && fade <= 0.01) || (on && !p)) { r.samples.length = 0; r.alpha.fill(0); r.geo.attributes.alpha.needsUpdate = true; return; }
        if (on && p) {
          if (last && last.p.distanceTo(p) > 0.4) r.samples.length = 0; // teleport / walk: restart
          if (!last || last.p.distanceTo(p) > 0.004 || time - last.t > 0.05) r.samples.push({ t: time, p: p.clone() });
        }
        while (r.samples.length && time - r.samples[0].t > LIFE) r.samples.shift();
        while (r.samples.length > MAX) r.samples.shift();
        r.alpha.fill(0);
        if (r.samples.length < 3) { r.geo.attributes.alpha.needsUpdate = true; return; }
        curve.points = r.samples.map(s => s.p);
        const t0 = r.samples[0].t, t1 = r.samples[r.samples.length - 1].t;
        for (let i = 0; i < M; i++) {
          const u = i / (M - 1);
          const pt = curve.getPoint(u); curve.getTangent(u, tan);
          view.copy(camPos).sub(pt).normalize(); side.crossVectors(tan, view).normalize();
          const age = (time - (t0 + (t1 - t0) * u)) / LIFE; const life = Math.max(0, 1 - age);
          const w = WIDTH * (0.25 + 0.75 * u) * (0.6 + 0.4 * life);
          r.pos.set([pt.x + side.x * w, pt.y + side.y * w, pt.z + side.z * w, pt.x - side.x * w, pt.y - side.y * w, pt.z - side.z * w], i * 6);
          const a = Math.pow(u, 0.9) * life * fade; r.alpha[i * 2] = a; r.alpha[i * 2 + 1] = a;
        }
        r.geo.attributes.position.needsUpdate = true; r.geo.attributes.alpha.needsUpdate = true;
      });
    },
    dispose() { ribbons.forEach(r => r.geo.dispose()); mat.dispose(); ghost.dispose(); object.removeFromParent(); },
  };
}
