import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { GymMachine, GymRoom } from "./demo";
import { gymAsset, loadAssetModule } from "./assets";
import { createKit, createMaterials, mergeStatic, type BuiltModel, type DemoAnchors } from "./models/kit";
import { makeSelectionHalo } from "./halo";
import { buildRoom } from "./room3d";
import { buildClayCoach, readCoachStyle, readDemoOverride } from "./coachFigure";
import { readPaletteFromDom } from "./style/gymPalette";
import { createCoachRig } from "./coachRig";
import { coachTarget, sampleWalk, type CoachWalk } from "./nav";
import { DEMOS, demoSpec, type DemoName } from "./demos";
import { readLook } from "./style/looks";
import { buildLookRoom, buildProps } from "./style/lookRoom";
import { createLowPolyMaterials } from "./style/lowPoly";
import type { Materials } from "./models/kit";

export type GymRoutePath = {
  fromId: string;
  toId: string;
  points: Array<{ x: number; z: number }>;
  stepBadge: string;
  stepLabel: string;
};

export type SceneState = {
  selectedId: string | null;
  focusId: string | null;
  motion: boolean;
  showCoach: boolean;
  walk: CoachWalk;
  editing: boolean;
  highlightIds?: ReadonlySet<string> | null;
  routePath?: GymRoutePath | null;
};

function makeRouteRibbonMaterial() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 64);
  const bg = g.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, "rgba(255, 118, 26, 0.0)");
  bg.addColorStop(0.2, "rgba(255, 118, 26, 0.38)");
  bg.addColorStop(0.5, "rgba(255, 174, 71, 0.92)");
  bg.addColorStop(0.8, "rgba(255, 118, 26, 0.38)");
  bg.addColorStop(1, "rgba(255, 118, 26, 0.0)");
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = "#fff7eb";
  for (const offset of [28, 156]) {
    g.beginPath();
    g.moveTo(offset, 12);
    g.lineTo(offset + 44, 32);
    g.lineTo(offset, 52);
    g.lineTo(offset + 16, 32);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  return {
    texture: tex,
    material: new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    })
  };
}

function buildRouteRibbonGeometry(points: Array<{ x: number; z: number }>, width = 0.24): { geo: THREE.BufferGeometry; totalLen: number } | null {
  if (points.length < 2) return null;
  const clean: Array<{ x: number; z: number }> = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].z - prev.z) > 0.04) {
      clean.push(points[i]);
    }
  }
  if (clean.length < 2) return null;
  const half = width / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  for (let i = 0; i < clean.length; i++) {
    const curr = clean[i];
    if (i > 0) {
      dist += Math.hypot(curr.x - clean[i - 1].x, curr.z - clean[i - 1].z);
    }
    let dx = 0, dz = 0;
    if (i < clean.length - 1) {
      dx += clean[i + 1].x - curr.x;
      dz += clean[i + 1].z - curr.z;
    }
    if (i > 0) {
      dx += curr.x - clean[i - 1].x;
      dz += curr.z - clean[i - 1].z;
    }
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const y = 0.029;
    positions.push(curr.x + nx * half, y, curr.z + nz * half);
    positions.push(curr.x - nx * half, y, curr.z - nz * half);
    const u = dist * 1.45;
    uvs.push(u, 0, u, 1);
    if (i < clean.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return { geo, totalLen: dist };
}
type Instance = { machine: GymMachine; holder: THREE.Group; model?: BuiltModel; kind: string; loading: boolean };

export function createGymScene(host: HTMLDivElement, labels: Map<string, HTMLButtonElement>, onSelect: (id: string) => void, onUnavailable: () => void, initialMachines: readonly GymMachine[], initialRoom: GymRoom) {
  // 3D look: default V4b 烟熏玻璃; ?look=current restores the old scene.
  const lookDev = readLook();
  host.dataset.look = lookDev?.id ?? "current";
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const compact = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = lookDev?.exposure ?? 1.05;
  // QA #15: PCFSoftShadowMap was removed in three r18x (it logged a warning and fell back to PCF anyway).
  renderer.domElement.setAttribute("aria-label", "可点选器械的三维场馆；也可使用下方器械按钮");
  renderer.domElement.setAttribute("role", "img");
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  scene.environment = envMap; scene.environmentIntensity = lookDev?.envIntensity ?? 0.6;
  scene.add(lookDev ? new THREE.HemisphereLight(lookDev.hemi.sky, lookDev.hemi.ground, lookDev.hemi.intensity) : new THREE.HemisphereLight("#f3f8ff", "#3b4440", 0.62));
  const sun = lookDev ? new THREE.DirectionalLight(lookDev.key.color, lookDev.key.intensity) : new THREE.DirectionalLight("#fff3e2", 3.0); sun.castShadow = true;
  sun.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
  if (lookDev) { sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; }
  scene.add(sun, sun.target);
  if (!lookDev) {
    const fill = new THREE.DirectionalLight("#d5e8ff", 0.55); fill.position.set(14, 5, 8); scene.add(fill);
    const bounce = new THREE.DirectionalLight("#bff0d6", 0.25); bounce.position.set(-6, 2, -10); scene.add(bounce);
  } else {
    const fill = new THREE.DirectionalLight(lookDev.fill.color, lookDev.fill.intensity); fill.position.set(...lookDev.fill.dir).multiplyScalar(20); scene.add(fill);
    if (lookDev.rim) { const rim = new THREE.DirectionalLight(lookDev.rim.color, lookDev.rim.intensity); rim.position.set(...lookDev.rim.dir).multiplyScalar(20); scene.add(rim); }
    scene.fog = new THREE.Fog(lookDev.bg, 40, 120);
    if (lookDev.glass) {
      // Soft sky gradient behind the glass (also what the transmission pass refracts).
      const c = document.createElement("canvas"); c.width = 4; c.height = 256; const g = c.getContext("2d")!;
      const gr = g.createLinearGradient(0, 0, 0, 256); lookDev.glass.sky.forEach((col, i, a) => gr.addColorStop(i / (a.length - 1), col));
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace; scene.background = sky;
    }
  }

  // Look-dev: every model uses the low-poly charcoal + ember material set, so the room reads as one product line.
  const materials = lookDev ? createLowPolyMaterials() as unknown as Materials : createMaterials();
  const kit = lookDev ? createKit(materials, { sharp: true, maxSegments: 8 }) : createKit(materials);
  const world = new THREE.Group(); scene.add(world);
  const makeShell = (r: GymRoom) => lookDev ? buildLookRoom(r, lookDev) : buildRoom(r);
  let room = initialRoom, shell = makeShell(room); world.add(shell.group);
  let props: ReturnType<typeof buildProps> | null = null;
  const halo = makeSelectionHalo(lookDev?.halo); world.add(halo);
  const routeRibbon = makeRouteRibbonMaterial();
  const routeMesh = new THREE.Mesh(new THREE.BufferGeometry(), routeRibbon.material);
  routeMesh.name = "route-ribbon";
  routeMesh.renderOrder = 2;
  routeMesh.visible = false;
  world.add(routeMesh);
  const routeTargetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 40),
    new THREE.MeshBasicMaterial({ color: "#ff7a1a", transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  routeTargetRing.rotation.x = -Math.PI / 2;
  routeTargetRing.position.y = 0.033;
  routeTargetRing.visible = false;
  world.add(routeTargetRing);
  let lastRouteSig = "";
  const contactTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.5)"); grad.addColorStop(0.6, "rgba(0,0,0,0.2)"); grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const contactMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: lookDev?.glass && !lookDev.glass.dark ? 0.4 : lookDev ? 0.85 : 0.7 });
  const plane = new THREE.PlaneGeometry(1, 1);
  const outlineMat = new THREE.LineBasicMaterial({ color: "#7df0bd" }), outlineSelMat = new THREE.LineBasicMaterial({ color: "#ffffff" });
  const outlineGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1));
  const placeholderMat = new THREE.MeshStandardMaterial({ color: "#7c8a85", transparent: true, opacity: 0.35, roughness: 0.8 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  // Glass looks: guards, shrouds and weight-stack plates become frosted acrylic (transmission on desktop, alpha on phones).
  const GLASS_PARTS = new Set(["plastic", "plateFace", "screen"]);
  const glassParts = lookDev?.glass ? (compact
    ? new THREE.MeshPhysicalMaterial({ color: lookDev.glass.attenuation ? lookDev.glass.frost : lookDev.glass.dark ? "#6b7682" : "#e3edf4", transparent: true, opacity: 0.55, roughness: 0.35, envMapIntensity: 1.2, flatShading: true, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ color: lookDev.glass.attenuation ? lookDev.glass.tint : lookDev.glass.dark ? "#8a96a3" : "#eef5fa", transmission: 1, thickness: 0.08, ior: 1.49, roughness: 0.3, envMapIntensity: 1.2, flatShading: true, ...(lookDev.glass.attenuation ? { attenuationColor: new THREE.Color(lookDev.glass.attenuation), attenuationDistance: 0.25 } : {}) })) : null;
  if (lookDev?.pill) for (const [k, v] of Object.entries(lookDev.pill)) host.style.setProperty(`--gym-pill-${k}`, v);
  const coach = createCoachRig(); world.add(coach.object);
  // Coach style C: clay mannequin + light trail on the rig's joints (`?coach=classic` = old capsule coach).
  const clay = readCoachStyle() === "clay" ? buildClayCoach(coach, {
    accent: readPaletteFromDom()?.accent ?? lookDev?.halo ?? "#ff6a1a", compact,
    dark: Boolean(lookDev?.glass?.dark) || lookDev?.id === "v2",
  }) : null;
  if (clay) { coach.bodyParts.forEach(m => { m.visible = false; }); scene.add(...clay.helpers); }
  const demoOverride = readDemoOverride(Object.keys(DEMOS)) as DemoName | null;
  if (lookDev) {
    // Recolour the coach outfit from the old green to the look's brand colours.
    const swap: Record<string, string> = { "139162": lookDev.coach.shirt, "0b5c3e": lookDev.coach.shirtDark, "1fb37a": lookDev.coach.sole, "1d2322": lookDev.coach.shorts };
    const seen = new Set<THREE.Material>();
    coach.object.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) { if (seen.has(m)) continue; seen.add(m); const hex = (m as THREE.MeshStandardMaterial).color?.getHexString(); if (hex && swap[hex]) (m as THREE.MeshStandardMaterial).color.set(swap[hex]); } });
  }
  const instances = new Map<string, Instance>();
  let machines = initialMachines;

  const camera = new THREE.PerspectiveCamera(lookDev?.fov ?? 30, 1, 0.1, 300);
  const fromPos = new THREE.Vector3(), fromLook = new THREE.Vector3(), toPos = new THREE.Vector3(), toLook = new THREE.Vector3(), look = new THREE.Vector3();
  let cameraStart: number | null = null, cameraMoving = false, firstFrame = true;
  // Mobile #12: user orbit on top of the scripted camera — one-finger horizontal drag turns (yaw),
  // pinch zooms. basePos is where the scripted camera is; the user offset is applied each frame.
  const basePos = new THREE.Vector3(), orbitOffset = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let userYaw = 0, userZoom = 1;
  const MAX_YAW = Math.PI / 4, MIN_ZOOM = 0.6, MAX_ZOOM = 1.4;
  let state: SceneState | null = null;
  let disposed = false, lastFrame = 0, labelsDirty = true, viewport = { width: 1, height: 1 };
  let buildQueue: Promise<void> = Promise.resolve();
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), projection = new THREE.Vector3();
  let activeTarget: string | null = null;

  function fitShadow() {
    const s = sun.shadow.camera, half = (Math.max(room.width, room.depth) / 2 + 1) * (lookDev?.key.spread ?? 1);
    if (lookDev) sun.position.set(...lookDev.key.dir).normalize().multiplyScalar(26); else sun.position.set(-room.width * 0.25, 14, room.depth * 0.9 + 4);
    sun.target.position.set(0, 0, 0);
    s.left = -half; s.right = half; s.top = half; s.bottom = -half; s.near = 1; s.far = 60; s.updateProjectionMatrix();
  }
  function overviewCamera(out: { pos: THREE.Vector3; look: THREE.Vector3 }) {
    const aspect = viewport.width / viewport.height;
    const vfov = THREE.MathUtils.degToRad(camera.fov), hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    if (aspect < 0.95) {
      // Portrait: look down the length of the room from the entrance end.
      const dir = new THREE.Vector3(1.0, 1.25, 0.42).normalize();
      const dist = Math.max((room.depth / 2 + 0.6) / Math.tan(hfov / 2), (room.width * 0.42) / Math.tan(vfov / 2));
      out.look.set(-room.width * 0.04, 0.4, 0.2); out.pos.copy(out.look).addScaledVector(dir, dist);
    } else {
      const dir = new THREE.Vector3(0.18, 0.92, 1.0).normalize();
      const dist = Math.max((room.width / 2 + 0.4) / Math.tan(hfov / 2) * 1.0, (room.depth * 0.82 + 1.2) / Math.tan(vfov / 2) * 0.62);
      out.look.set(0, 0.5, 0.35); out.pos.copy(out.look).addScaledVector(dir, dist * (lookDev ? 1.07 : 1));
    }
  }
  function focusCamera(machine: GymMachine, out: { pos: THREE.Vector3; look: THREE.Vector3 }) {
    const target = coachTarget(machine), aspect = viewport.width / viewport.height;
    out.look.set(machine.x * 0.6 + target.approach.x * 0.4, Math.min(1.1, gymAsset(machine.kind).size.height * 0.45), machine.z * 0.6 + target.approach.z * 0.4);
    const span = Math.max(machine.footprint.w, machine.footprint.d) + 1.6;
    const vfov = THREE.MathUtils.degToRad(camera.fov), hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    if (gymAsset(machine.kind).size.height < 0.6 && aspect < 1.2) { matCamera(machine, vfov, hfov, out); return; }
    // Low floor zones (mats) get a tighter close-up so the coach's floor demo stays readable.
    const minHeight = gymAsset(machine.kind).size.height < 0.6 ? 1.5 : 2.6;
    const dist = Math.max(span / 2 / Math.tan(hfov / 2), minHeight / Math.tan(vfov / 2)) * 1.15;
    // Front-row machines face the aisle (away from the camera): look down more steeply so the coach is not hidden behind the frame.
    const dir = machine.front.z < 0 ? new THREE.Vector3(0.4, 1.55, 0.75) : new THREE.Vector3(0.35, 0.78, 1);
    out.pos.copy(out.look).addScaledVector(dir.normalize(), dist);
  }
  /**
   * Phones / narrow viewports, floor zones (mats): frame the coach's body, not the whole zone + aisle.
   * The coach lies along the mat's local X, so look from the mat's front side (towards the open room edge),
   * 30° round towards the head end and ~38° down: a 3/4 view where the body runs across the frame.
   */
  function matCamera(machine: GymMachine, vfov: number, hfov: number, out: { pos: THREE.Vector3; look: THREE.Vector3 }) {
    const yaw = machine.rotation;
    const along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)); // mat local +X (coach faces this way)
    const side = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); // mat local +Z
    if (side.z < -1e-3 || (Math.abs(side.z) <= 1e-3 && side.x < 0)) side.negate();
    const turn = THREE.MathUtils.degToRad(30), elev = THREE.MathUtils.degToRad(38);
    const dir = side.multiplyScalar(Math.cos(turn)).addScaledVector(along, Math.sin(turn)).multiplyScalar(Math.cos(elev)).setY(Math.sin(elev)).normalize();
    // Body (≈1.9 m, toes to head) is centred a little behind the use point; keep ~1.15 m either side in view.
    out.look.set(machine.x, 0.28, machine.z).addScaledVector(along, 0.14);
    const dist = Math.max(1.15 / Math.tan(hfov / 2), 0.8 / Math.tan(vfov / 2));
    out.pos.copy(out.look).addScaledVector(dir, dist);
  }
  function retarget(animate: boolean) {
    const out = { pos: toPos, look: toLook };
    const focused = state?.focusId ? machines.find(m => m.id === state!.focusId) : undefined;
    if (focused) focusCamera(focused, out); else overviewCamera(out);
    fromPos.copy(basePos); fromLook.copy(look);
    if (scene.fog instanceof THREE.Fog && lookDev) { const d = toPos.distanceTo(toLook); scene.fog.near = d * 0.95; scene.fog.far = d * (1 + 0.02 / lookDev.fogDensity); }
    if (!animate || firstFrame) { basePos.copy(toPos); look.copy(toLook); cameraMoving = false; firstFrame = false; }
    else { cameraMoving = true; cameraStart = null; }
    labelsDirty = true; wake();
  }

  function placeInstance(inst: Instance) {
    const m = inst.machine;
    inst.holder.position.set(m.x, 0.0, m.z); inst.holder.rotation.y = m.rotation;
    const shadow = inst.holder.getObjectByName("contact") as THREE.Mesh;
    const size = gymAsset(m.kind).size;
    shadow.scale.set(size.width * 1.3 + 0.3, size.depth * 1.3 + 0.3, 1);
    // Flat floor zones (mats) sit at the contact-shadow height; the blob would z-fight with the mat top.
    shadow.visible = size.height >= 0.6;
    const fp = inst.holder.getObjectByName("footprint") as THREE.LineSegments;
    const local = m.rot % 2 ? { w: m.footprint.d, d: m.footprint.w } : m.footprint;
    fp.scale.set(local.w, local.d, 1);
  }
  function loadModel(inst: Instance) {
    inst.loading = true;
    loadAssetModule(inst.machine.kind).then(mod => new Promise<typeof mod>(resolve => {
      // QA #16: build one model per macrotask so ~10 builds don't become a single 1–3 s long task.
      buildQueue = buildQueue.then(() => new Promise<void>(done => setTimeout(() => { resolve(mod); done(); }, 0)));
    })).then(mod => {
      if (disposed || instances.get(inst.machine.id) !== inst) return;
      const built = mod.buildModel(kit, inst.machine.kind);
      mergeStatic(built.group);
      if (lookDev?.equip) built.group.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) { const c = lookDev.equip![m.name]; if (c && (m as THREE.MeshStandardMaterial).color) (m as THREE.MeshStandardMaterial).color.set(c); } });
      if (glassParts) built.group.traverse(o => { if (o instanceof THREE.Mesh && !Array.isArray(o.material) && GLASS_PARTS.has(o.material.name)) { o.material = glassParts; o.castShadow = false; } });
      built.group.traverse(o => { o.userData.machineId = inst.machine.id; if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
      inst.holder.getObjectByName("placeholder")?.removeFromParent();
      inst.holder.add(built.group); inst.model = built; inst.loading = false;
      host.dataset.loaded = String([...instances.values()].filter(i => i.model).length);
      wake();
    }).catch(() => { inst.loading = false; });
  }
  function setLayout(next: readonly GymMachine[], nextRoom: GymRoom) {
    machines = next;
    if (nextRoom.width !== room.width || nextRoom.depth !== room.depth) {
      world.remove(shell.group); shell.dispose(); room = nextRoom; shell = makeShell(room); world.add(shell.group);
      shell.setEditing(Boolean(state?.editing));
    }
    room = nextRoom; fitShadow();
    if (lookDev) { if (props) { world.remove(props.group); props.dispose(); } props = buildProps(room, next, lookDev); world.add(props.group); }
    const ids = new Set(next.map(m => m.id));
    for (const [id, inst] of instances) if (!ids.has(id)) { world.remove(inst.holder); instances.delete(id); }
    for (const machine of next) {
      let inst = instances.get(machine.id);
      if (!inst || inst.kind !== machine.kind) {
        if (inst) world.remove(inst.holder);
        const holder = new THREE.Group(); holder.userData.machineId = machine.id;
        const size = gymAsset(machine.kind).size;
        const ph = new THREE.Mesh(unitBox, placeholderMat); ph.name = "placeholder"; ph.scale.set(size.width, size.height, size.depth); ph.position.y = size.height / 2; holder.add(ph);
        const shadow = new THREE.Mesh(plane, contactMat); shadow.name = "contact"; shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.022; shadow.renderOrder = 1; holder.add(shadow);
        const fp = new THREE.LineSegments(outlineGeo, outlineMat); fp.name = "footprint"; fp.rotation.x = -Math.PI / 2; fp.position.y = 0.03; fp.visible = Boolean(state?.editing); holder.add(fp);
        inst = { machine, holder, kind: machine.kind, loading: false };
        instances.set(machine.id, inst); world.add(holder); loadModel(inst);
      }
      inst.machine = machine; placeInstance(inst);
    }
    host.dataset.models = String(instances.size);
    if (state) update(state, true); else retarget(false);
  }

  function anchorsFor(inst: Instance): DemoAnchors {
    const g = inst.holder;
    const toLocal = (v: THREE.Vector3) => g.worldToLocal(v.clone());
    return { active: coach.demoActive && state?.showCoach !== false, w: coach.phase, time: performance.now() / 1000,
      handL: toLocal(coach.anchors.handL), handR: toLocal(coach.anchors.handR), back: toLocal(coach.anchors.back), footL: toLocal(coach.anchors.footL), footR: toLocal(coach.anchors.footR) };
  }
  const idle: DemoAnchors = { active: false, w: 0, time: 0, handL: new THREE.Vector3(), handR: new THREE.Vector3(), back: new THREE.Vector3(), footL: new THREE.Vector3(), footR: new THREE.Vector3() };

  function render(time: number) {
    if (disposed || !state) return;
    if (lastFrame && time - lastFrame < 1000 / 40) return;
    lastFrame = time;
    if (cameraMoving) {
      if (cameraStart === null) cameraStart = time;
      const p = Math.min((time - cameraStart) / 850, 1), e = p * p * (3 - 2 * p);
      basePos.lerpVectors(fromPos, toPos, e); look.lerpVectors(fromLook, toLook, e);
      if (p >= 1) cameraMoving = false; labelsDirty = true;
    }
    orbitOffset.copy(basePos).sub(look).applyAxisAngle(UP, userYaw).multiplyScalar(userZoom);
    camera.position.copy(look).add(orbitOffset);
    camera.lookAt(look);
    const animate = state.motion;
    halo.material.uniforms.time.value = time / 1000; halo.material.uniforms.animated.value = animate ? 1 : 0;
    if (routeMesh.visible) {
      routeRibbon.texture.offset.x = -((time / 1000) * (animate ? 1.35 : 0)) % 1;
    }
    if (routeTargetRing.visible) {
      const pulse = animate ? 1 + Math.sin(time / 220) * 0.07 : 1;
      routeTargetRing.scale.setScalar(pulse * (routeTargetRing.userData.baseRadius || 1));
    }
    const sample = sampleWalk(state.walk, performance.now(), animate);
    coach.object.visible = state.showCoach;
    const walk = demoOverride ? { ...state.walk, demo: demoOverride } : state.walk;
    coach.update(sample, walk, time / 1000, animate);
    if (clay) { clay.setVisible(state.showCoach); if (state.showCoach) clay.update(time / 1000, camera, animate); }
    const target = sample.arrived ? state.walk.targetId : null;
    if (target !== activeTarget) { const prev = activeTarget && instances.get(activeTarget); if (prev && prev.model?.animate) prev.model.animate(idle); activeTarget = target; }
    const inst = activeTarget ? instances.get(activeTarget) : undefined;
    if (inst?.model?.animate) inst.model.animate(anchorsFor(inst));
    host.dataset.coach = sample.walking ? "walking" : sample.arrived ? "demo" : "idle";
    host.dataset.target = activeTarget ?? "";
    host.dataset.demo = sample.arrived ? demoSpec(walk.demo).label : "";
    host.dataset.demoSpecific = sample.arrived ? String(demoSpec(walk.demo).specific) : "";
    renderer.render(scene, camera);
    host.dataset.calls = String(renderer.info.render.calls);
    host.dataset.tris = String(renderer.info.render.triangles); host.dataset.frames = String(Number(host.dataset.frames || 0) + 1);
    if (labelsDirty) {
      // QA #10: keep every label fully inside the canvas and avoid overlaps.
      // The selected label is placed first; others nudge up once, then hide if they still collide.
      const { width, height } = viewport;
      // QA2 #10: the sticky page header can cover the top of the canvas once the page scrolls.
      const topInset = (() => { const bar = document.querySelector(".topbar"); if (!bar) return 0; const hostTop = host.getBoundingClientRect().top; return Math.max(0, Math.min(height * 0.6, bar.getBoundingClientRect().bottom - hostTop)); })();
      const placed: Array<{ l: number; t: number; r: number; b: number }> = [];
      const selId = state.selectedId;
      const order = [...machines].sort((a, b) => Number(b.id === selId) - Number(a.id === selId));
      for (const m of order) {
        const label = labels.get(m.id); if (!label) continue;
        // A focused floor zone has the coach lying on it: lift its label clear of the body.
        const low = gymAsset(m.kind).size.height < 0.6 && state.focusId === m.id;
        projection.set(m.x, gymAsset(m.kind).size.height + (low ? 1.15 : 0.35), m.z).project(camera);
        const selected = m.id === state.selectedId;
        let hidden = Boolean(state.focusId && state.focusId !== m.id) || projection.z > 1 || Boolean(lookDev && !selected && (Math.abs(projection.x) > 0.97 || Math.abs(projection.y) > 0.95));
        const w = label.offsetWidth || 30, h = label.offsetHeight || 22;
        const halfW = w / 2 + 6, halfH = h / 2 + 4;
        const x = Math.max(halfW, Math.min(width - halfW, (projection.x + 1) * width / 2));
        let y = Math.max(halfH + topInset, Math.min(height - halfH, (1 - projection.y) * height / 2));
        if (!hidden) {
          const hit = (yy: number) => placed.some(p => x - w / 2 < p.r && x + w / 2 > p.l && yy - h / 2 < p.b && yy + h / 2 > p.t);
          if (hit(y)) {
            const up = Math.max(halfH + topInset, y - h - 2);
            if (!selected && !hit(up)) y = up; else if (!selected) hidden = true;
          }
        }
        label.style.left = `${x}px`;
        label.style.top = `${y}px`;
        label.hidden = hidden;
        if (!hidden) placed.push({ l: x - w / 2 - 2, t: y - h / 2 - 2, r: x + w / 2 + 2, b: y + h / 2 + 2 });
      }
      labelsDirty = false;
    }
    host.dataset.focus = state.focusId || "all"; host.dataset.moving = String(cameraMoving);
    const busy = cameraMoving || (animate && (sample.walking || (state.showCoach && sample.arrived) || Boolean(state.selectedId) || routeMesh.visible)) || [...instances.values()].some(i => i.loading);
    if (!busy) { renderer.setAnimationLoop(null); lastFrame = 0; }
  }
  function wake() { if (!disposed && !document.hidden) renderer.setAnimationLoop(render); }

  function update(next: SceneState, force = false) {
    const prev = state; state = next;
    const selected = machines.find(m => m.id === next.selectedId);
    halo.visible = Boolean(selected);
    if (selected) { halo.position.set(selected.x, 0.035, selected.z); halo.scale.setScalar(Math.hypot(selected.footprint.w, selected.footprint.d) / 2 + 0.45); }
    const rp = !next.editing ? next.routePath : null;
    const nextMachine = rp ? machines.find(m => m.id === rp.toId) : undefined;
    const sig = rp && nextMachine && rp.points.length >= 2
      ? `${rp.fromId}->${rp.toId}:${rp.points.map(p => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(";")}`
      : "";
    if (sig !== lastRouteSig) {
      lastRouteSig = sig;
      if (sig && rp && nextMachine) {
        const built = buildRouteRibbonGeometry(rp.points, 0.24);
        if (built) {
          routeMesh.geometry.dispose();
          routeMesh.geometry = built.geo;
          routeRibbon.texture.repeat.set(Math.max(1, built.totalLen * 1.45), 1);
          routeMesh.visible = true;
          const baseRadius = Math.hypot(nextMachine.footprint.w, nextMachine.footprint.d) / 2 + 0.35;
          routeTargetRing.userData.baseRadius = baseRadius;
          routeTargetRing.position.set(nextMachine.x, 0.033, nextMachine.z);
          routeTargetRing.scale.setScalar(baseRadius);
          routeTargetRing.visible = true;
        } else {
          routeMesh.visible = false;
          routeTargetRing.visible = false;
        }
      } else {
        routeMesh.visible = false;
        routeTargetRing.visible = false;
      }
    }
    if (!prev || prev.editing !== next.editing) shell.setEditing(next.editing);
    for (const inst of instances.values()) {
      const fp = inst.holder.getObjectByName("footprint") as THREE.LineSegments | undefined;
      if (fp) { fp.visible = next.editing; fp.material = inst.machine.id === next.selectedId ? outlineSelMat : outlineMat; }
    }
    if (prev && prev.focusId !== next.focusId) { userYaw = 0; userZoom = 1; }
    if (force || !prev || prev.focusId !== next.focusId) retarget(next.motion && Boolean(prev));
    labelsDirty = true; wake();
  }

  function pickAt(event: PointerEvent) {
    const b = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - b.left) / b.width * 2 - 1, -((event.clientY - b.top) / b.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...instances.values()].map(i => i.holder), true).find(h => h.object.name !== "contact" && h.object.name !== "footprint");
    return hit ? hit.object.userData.machineId as string | undefined : undefined;
  }
  let downAt: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => { downAt = { x: e.clientX, y: e.clientY }; };
  const up = (e: PointerEvent) => { if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8) { const id = pickAt(e); if (id) onSelect(id); } downAt = null; };
  let hoverFrame = 0;
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => { hoverFrame = 0; if (disposed) return; const id = pickAt(e); renderer.domElement.style.cursor = id ? "pointer" : "default"; host.dataset.hover = id ?? ""; });
  };
  // ---- Mobile #12: gestures. Vertical one-finger drags stay with the page (touch-action: pan-y). ----
  const setView = (yaw: number, zoom: number) => {
    userYaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, yaw)); userZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
    labelsDirty = true; wake();
  };
  let gesture: { kind: "pending" | "turn" | "pinch"; x: number; y: number; yaw: number; zoom: number; dist: number } | null = null;
  const touchDist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const touchStart = (e: TouchEvent) => {
    if (e.touches.length >= 2) { e.preventDefault(); gesture = { kind: "pinch", x: 0, y: 0, yaw: userYaw, zoom: userZoom, dist: touchDist(e.touches) || 1 }; downAt = null; return; }
    const t = e.touches[0]; gesture = { kind: "pending", x: t.clientX, y: t.clientY, yaw: userYaw, zoom: userZoom, dist: 0 };
  };
  const touchMove = (e: TouchEvent) => {
    if (!gesture) return;
    if (gesture.kind === "pinch") {
      if (e.touches.length < 2) return;
      e.preventDefault();
      setView(userYaw, gesture.zoom * gesture.dist / (touchDist(e.touches) || 1));
      return;
    }
    const t = e.touches[0], dx = t.clientX - gesture.x, dy = t.clientY - gesture.y;
    if (gesture.kind === "pending") {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.2) { gesture.kind = "turn"; downAt = null; } else { gesture = null; return; }
    }
    if (e.cancelable) e.preventDefault();
    setView(gesture.yaw - dx / Math.max(viewport.width, 1) * Math.PI * 0.9, userZoom);
  };
  const touchEnd = (e: TouchEvent) => { if (!e.touches.length) gesture = null; };
  // Desktop: drag with the mouse to turn as well.
  let mouseDrag: { x: number; yaw: number } | null = null;
  const mouseDown = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button === 0) mouseDrag = { x: e.clientX, yaw: userYaw }; };
  const mouseMove = (e: PointerEvent) => { if (mouseDrag && e.pointerType === "mouse" && e.buttons & 1) { const dx = e.clientX - mouseDrag.x; if (Math.abs(dx) > 6) setView(mouseDrag.yaw - dx / Math.max(viewport.width, 1) * Math.PI * 0.9, userZoom); } };
  const mouseUp = () => { mouseDrag = null; };
  host.addEventListener("touchstart", touchStart, { passive: false });
  host.addEventListener("touchmove", touchMove, { passive: false });
  host.addEventListener("touchend", touchEnd);
  host.addEventListener("touchcancel", touchEnd);
  renderer.domElement.addEventListener("pointerdown", mouseDown);
  window.addEventListener("pointermove", mouseMove);
  window.addEventListener("pointerup", mouseUp);
  const lost = (event: Event) => { event.preventDefault(); renderer.setAnimationLoop(null); onUnavailable(); };
  const visibility = () => { if (document.hidden) renderer.setAnimationLoop(null); else wake(); };
  renderer.domElement.addEventListener("pointerdown", down);
  renderer.domElement.addEventListener("pointerup", up);
  renderer.domElement.addEventListener("pointermove", move);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", visibility);
  const onScroll = () => { labelsDirty = true; wake(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  function resize() {
    const { width, height } = host.getBoundingClientRect(); if (!width || !height) return;
    viewport = { width, height }; renderer.setSize(width, height);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    retarget(false);
  }
  const observer = new ResizeObserver(resize); observer.observe(host);
  const r0 = host.getBoundingClientRect(); viewport = { width: r0.width || 1, height: r0.height || 1 }; camera.aspect = viewport.width / viewport.height; camera.updateProjectionMatrix(); renderer.setSize(viewport.width, viewport.height);
  setLayout(initialMachines, initialRoom);

  return {
    update: (next: SceneState) => update(next),
    resetView: () => setView(0, 1),
    setLayout,
    dispose() {
      disposed = true; observer.disconnect(); renderer.setAnimationLoop(null); if (hoverFrame) cancelAnimationFrame(hoverFrame);
      renderer.domElement.removeEventListener("pointerdown", down); renderer.domElement.removeEventListener("pointerup", up);
      renderer.domElement.removeEventListener("pointermove", move); renderer.domElement.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("scroll", onScroll);
      host.removeEventListener("touchstart", touchStart); host.removeEventListener("touchmove", touchMove);
      host.removeEventListener("touchend", touchEnd); host.removeEventListener("touchcancel", touchEnd);
      renderer.domElement.removeEventListener("pointerdown", mouseDown);
      window.removeEventListener("pointermove", mouseMove); window.removeEventListener("pointerup", mouseUp);
      const geometries = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
      scene.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) { geometries.add(o.geometry); for (const m of [o.material].flat()) mats.add(m); } });
      mats.forEach(m => { for (const key of ["map", "emissiveMap", "bumpMap", "roughnessMap"] as const) (m as THREE.MeshStandardMaterial)[key]?.dispose?.(); m.dispose(); });
      geometries.forEach(g => g.dispose());
      shell.dispose(); props?.dispose(); glassParts?.dispose(); kit.dispose(); materials.dispose(); coach.dispose(); clay?.dispose(); contactTex.dispose(); envMap.dispose(); sun.shadow.map?.dispose();
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
