import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Marks a group whose children move during demos (excluded from static merging). */
export function dynamic<T extends THREE.Object3D>(o: T) { o.userData.dynamic = true; return o; }
/**
 * Merges all static meshes of a model into one mesh per material, cutting draw calls
 * from hundreds to a handful. Groups flagged userData.dynamic keep their own meshes.
 */
export function mergeStatic(root: THREE.Object3D, top = true) {
  if (top) root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const remove: THREE.Mesh[] = [];
  const nested: THREE.Object3D[] = [];
  root.traverse(o => {
    if (o !== root && o.userData.dynamic && !(o instanceof THREE.Mesh)) {
      let p = o.parent; while (p && p !== root && !p.userData.dynamic) p = p.parent;
      if (p === root) nested.push(o);
    }
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.userData.dynamic) return;
    for (let p: THREE.Object3D | null = o.parent; p && p !== root; p = p.parent) if (p.userData.dynamic) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) return;
    g = g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    const list = buckets.get(o.material) ?? []; list.push(g); buckets.set(o.material, list); remove.push(o);
  });
  for (const o of remove) o.removeFromParent();
  for (const [material, list] of buckets) {
    const merged = mergeGeometries(list, false); list.forEach(g => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.merged = true; root.add(mesh);
  }
  // Moving parts are merged within their own group so they still animate as one piece.
  for (const group of nested) mergeStatic(group, false);
}

export type V = [number, number, number];
/** Anchors from the coach rig, expressed in the model's local frame. */
export type DemoAnchors = { active: boolean; w: number; handL: THREE.Vector3; handR: THREE.Vector3; back: THREE.Vector3; footL: THREE.Vector3; footR: THREE.Vector3; time: number };
export type BuiltModel = {
  group: THREE.Group;
  /** Moves machine parts (bars, handles, weight stack) in sync with the coach. */
  animate?: (anchors: DemoAnchors) => void;
  /** Built at real scale; skip the fit-to-size step. */
  realScale?: boolean;
};

function canvas(size: number) { const c = document.createElement("canvas"); c.width = c.height = size; return c; }
/** Procedural leather grain used as a bump map on the green pads. */
function leatherBump() {
  const c = canvas(128), g = c.getContext("2d")!;
  g.fillStyle = "#808080"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2200; i++) { const v = 100 + Math.random() * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 0.6 + Math.random() * 1.4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
/** Fine horizontal brushing for steel. */
function brushed() {
  const c = canvas(128), g = c.getContext("2d")!;
  g.fillStyle = "#7a7a7a"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) { const v = 100 + Math.random() * 70 | 0; g.fillStyle = `rgba(${v},${v},${v},.7)`; g.fillRect(0, y, 128, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function createMaterials() {
  const bump = leatherBump(), brush = brushed();
  const m = {
    frame: new THREE.MeshStandardMaterial({ color: "#1f2423", metalness: 0.6, roughness: 0.38, envMapIntensity: 1.1 }),
    graphite: new THREE.MeshStandardMaterial({ color: "#3c4543", metalness: 0.55, roughness: 0.42 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#e4e8ea", metalness: 1, roughness: 0.16, envMapIntensity: 1.3 }),
    steel: new THREE.MeshStandardMaterial({ color: "#9aa3a6", metalness: 0.85, roughness: 0.3, roughnessMap: brush }),
    pad: new THREE.MeshPhysicalMaterial({ color: "#0c6e48", roughness: 0.6, bumpMap: bump, bumpScale: 0.6, sheen: 0.25, sheenColor: new THREE.Color("#3fbf86"), sheenRoughness: 0.7, clearcoat: 0.12, clearcoatRoughness: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#171b1a", roughness: 0.82, metalness: 0.05 }),
    accent: new THREE.MeshStandardMaterial({ color: "#1fb37a", roughness: 0.35, metalness: 0.2, emissive: "#0b5a3b", emissiveIntensity: 0.25 }),
    plastic: new THREE.MeshStandardMaterial({ color: "#2a3130", roughness: 0.5, metalness: 0.1 }),
    cable: new THREE.MeshStandardMaterial({ color: "#0e1211", roughness: 0.55, metalness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: "#06231a", roughness: 0.25, emissive: "#1fd18c", emissiveIntensity: 0.55 }),
    plateFace: new THREE.MeshStandardMaterial({ color: "#232827", roughness: 0.7, metalness: 0.15 }),
    belt: new THREE.MeshStandardMaterial({ color: "#191c1b", roughness: 0.9 }),
    // Kept for the lighter catalogue models that predate this kit.
    orange: new THREE.MeshStandardMaterial({ color: "#1fb37a", roughness: 0.4, metalness: 0.15 }),
  };
  return { ...m, dispose() { Object.values(m).forEach(x => x.dispose()); bump.dispose(); brush.dispose(); } };
}
export type Materials = ReturnType<typeof createMaterials>;

/**
 * Geometry style of a kit. The default kit is the detailed (rounded, smooth) look; the
 * low-poly style (see ../style/lowPoly.ts) uses sharp boxes and few-sided cylinders so
 * flat-shaded materials read as facets.
 */
export type KitOptions = { sharp?: boolean; maxSegments?: number };
export function createKit(materials: Materials, options: KitOptions = {}) {
  const seg = (n: number) => options.maxSegments ? Math.max(3, Math.min(n, options.maxSegments)) : n;
  const geometryCache = new Map<string, THREE.BufferGeometry>();
  const cached = <T extends THREE.BufferGeometry>(key: string, make: () => T) => {
    let g = geometryCache.get(key) as T | undefined; if (!g) { g = make(); geometryCache.set(key, g); } return g;
  };
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, pos: V) => {
    const m = new THREE.Mesh(geometry, material); m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const kit = {
    m: materials,
    group(parent: THREE.Object3D, pos: V = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; },
    box(parent: THREE.Object3D, size: V, pos: V, material: THREE.Material = materials.frame, radius?: number) {
      const min = Math.min(...size), r = options.sharp ? 0 : radius ?? Math.min(0.03, min * 0.22);
      const key = `b${size.map(v => v.toFixed(3))}${r.toFixed(3)}`;
      return mesh(parent, cached(key, () => r < 0.004 || min < 0.02 ? new THREE.BoxGeometry(...size) : new RoundedBoxGeometry(size[0], size[1], size[2], 2, r)), material, pos);
    },
    /** Upholstered pad with a rounded profile. */
    pad(parent: THREE.Object3D, size: V, pos: V) { return kit.box(parent, size, pos, materials.pad, Math.min(0.05, Math.min(...size) * 0.4)); },
    tube(parent: THREE.Object3D, a: V, b: V, radius = 0.03, material: THREE.Material = materials.frame, segments = 18) {
      segments = seg(segments);
      const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
      const m = mesh(parent, cached(`t${radius}${len.toFixed(3)}${segments}`, () => new THREE.CylinderGeometry(radius, radius, len, segments)), material, [0, 0, 0]);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      return m;
    },
    /** Square steel section between two points (the classic gym frame tube). */
    beam(parent: THREE.Object3D, a: V, b: V, size = 0.075, material: THREE.Material = materials.frame) {
      const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
      const m = kit.box(parent, [size, len, size], [0, 0, 0], material, 0.008);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      return m;
    },
    cyl(parent: THREE.Object3D, radius: number, length: number, pos: V, axis: "x" | "y" | "z", material: THREE.Material, segments = 32) {
      segments = seg(segments);
      const m = mesh(parent, cached(`c${radius}${length}${segments}`, () => new THREE.CylinderGeometry(radius, radius, length, segments)), material, pos);
      if (axis === "x") m.rotation.z = Math.PI / 2; else if (axis === "z") m.rotation.x = Math.PI / 2;
      return m;
    },
    /** Bumper plate with a steel hub and a green rim stripe. */
    plate(parent: THREE.Object3D, pos: V, radius = 0.225, thickness = 0.06, axis: "x" | "z" = "x") {
      const g = kit.group(parent, pos);
      kit.cyl(g, radius, thickness, [0, 0, 0], axis, materials.rubber, 40);
      kit.cyl(g, radius * 0.72, thickness + 0.004, [0, 0, 0], axis, materials.plateFace, 36);
      kit.cyl(g, 0.045, thickness + 0.012, [0, 0, 0], axis, materials.chrome, 20);
      const ring = mesh(g, cached(`r${radius}`, () => new THREE.TorusGeometry(radius * 0.86, 0.006, 6, seg(48))), materials.accent, [0, 0, 0]);
      if (axis === "x") { ring.rotation.y = Math.PI / 2; const r2 = ring.clone(); ring.position.x = thickness / 2 + 0.002; r2.position.x = -thickness / 2 - 0.002; g.add(r2); }
      else { ring.position.z = thickness / 2 + 0.002; }
      return g;
    },
    /** Olympic barbell along X centred on pos. */
    barbell(parent: THREE.Object3D, pos: V, plates: number[] = [0.225, 0.225]) {
      const g = kit.group(parent, pos);
      kit.cyl(g, 0.014, 1.31, [0, 0, 0], "x", materials.chrome, 16);
      for (const s of [-1, 1]) {
        kit.cyl(g, 0.026, 0.035, [s * 0.67, 0, 0], "x", materials.chrome, 20);
        kit.cyl(g, 0.025, 0.42, [s * 0.89, 0, 0], "x", materials.steel, 20);
        plates.forEach((r, i) => kit.plate(g, [s * (0.72 + 0.035 + i * 0.065), 0, 0], r, 0.06));
        kit.cyl(g, 0.032, 0.03, [s * (0.72 + plates.length * 0.065 + 0.025), 0, 0], "x", materials.accent, 16);
      }
      return g;
    },
    /** Selectorised weight stack with chrome guide rods. Returns the moving top group. */
    stack(parent: THREE.Object3D, x: number, z: number, top: number, width = 0.42, depth = 0.24, plates = 12) {
      const base = kit.group(parent, [x, 0, z]);
      for (const sx of [-1, 1]) kit.tube(base, [sx * width * 0.36, 0.12, 0], [sx * width * 0.36, top, 0], 0.012, materials.chrome, 12);
      kit.box(base, [width + 0.06, 0.05, depth + 0.04], [0, 0.11, 0], materials.rubber);
      const moving = kit.group(base, [0, 0, 0]); moving.userData.dynamic = true;
      for (let i = 0; i < plates; i++) {
        const y = 0.16 + i * 0.052;
        const moverPart = i >= plates - 4;
        kit.box(moverPart ? moving : base, [width, 0.044, depth], [0, y, 0], i === plates - 4 ? materials.graphite : materials.plateFace, 0.006);
      }
      kit.tube(moving, [0, 0.16 + plates * 0.052, 0], [0, 0.16 + plates * 0.052 + 0.14, 0], 0.01, materials.chrome, 10);
      kit.box(moving, [0.03, 0.03, 0.08], [width * 0.18, 0.16 + (plates - 4) * 0.052, depth / 2 + 0.03], materials.accent, 0.008);
      return moving;
    },
    /** Pulley wheel; axis is the wheel's rotation axis. */
    pulley(parent: THREE.Object3D, pos: V, axis: "x" | "z" = "x", radius = 0.055) {
      const g = kit.group(parent, pos);
      kit.cyl(g, radius, 0.035, [0, 0, 0], axis, materials.graphite, 24);
      kit.cyl(g, radius * 0.35, 0.05, [0, 0, 0], axis, materials.chrome, 12);
      return g;
    },
    /** Thin cable between two points that can be re-stretched each frame. */
    cable(parent: THREE.Object3D, a: V, b: V) {
      const m = new THREE.Mesh(cached("cable", () => new THREE.CylinderGeometry(0.006, 0.006, 1, seg(6))), materials.cable); m.userData.dynamic = true;
      parent.add(m);
      const set = (p: THREE.Vector3, q: THREE.Vector3) => {
        const len = Math.max(0.001, p.distanceTo(q)); m.scale.set(1, len, 1); m.position.copy(p).add(q).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
      };
      set(new THREE.Vector3(...a), new THREE.Vector3(...b));
      return { mesh: m, set };
    },
    foot(parent: THREE.Object3D, pos: V) { return kit.box(parent, [0.1, 0.03, 0.1], [pos[0], 0.015, pos[2]], materials.rubber, 0.01); },
    /** Rectangular base rail lying on the floor along Z or X. */
    rail(parent: THREE.Object3D, from: V, to: V, size = 0.08) {
      return kit.beam(parent, [from[0], size / 2 + 0.02, from[2]], [to[0], size / 2 + 0.02, to[2]], size);
    },
    /** Small brand plate in accent green. */
    badge(parent: THREE.Object3D, pos: V, size: [number, number] = [0.16, 0.05]) { return kit.box(parent, [size[0], size[1], 0.012], pos, materials.accent, 0.004); },
    dispose() { geometryCache.forEach(g => g.dispose()); geometryCache.clear(); },
  };
  return kit;
}
export type ModelKit = ReturnType<typeof createKit>;
