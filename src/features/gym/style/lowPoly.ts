import * as THREE from "three";
import { createKit, type Materials, type ModelKit, type V } from "../models/kit";
import { PALETTE } from "./palette";

// Low-poly flat-shaded material set with the same keys as the detailed kit, so an existing
// model can switch style by swapping `k` for `lowPolyKit(k)` without touching its geometry code.
function flat(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.55, ...extra });
}
export function createLowPolyMaterials() {
  const ember = flat(PALETTE.ember, { roughness: 0.6, emissive: "#7a2400", emissiveIntensity: 0.18 });
  const m = {
    frame: flat(PALETTE.charcoal),
    graphite: flat(PALETTE.charcoalDark),
    chrome: flat(PALETTE.steel, { metalness: 0.35, roughness: 0.55 }),
    steel: flat(PALETTE.steel, { metalness: 0.3, roughness: 0.6 }),
    pad: flat(PALETTE.pad, { roughness: 0.9 }),
    rubber: flat(PALETTE.charcoalDark, { roughness: 0.95 }),
    accent: ember,
    plastic: flat(PALETTE.charcoalDark),
    cable: flat("#1d1f23"),
    screen: flat("#1d1f23", { emissive: PALETTE.ember, emissiveIntensity: 0.35 }),
    plateFace: flat(PALETTE.charcoal),
    belt: flat("#1d1f23"),
    orange: ember,
    /** Warm floor facets, e.g. for a style sample pad under equipment. */
    floor: flat(PALETTE.floor, { roughness: 0.95 }),
  };
  for (const [k, v] of Object.entries(m)) if (!v.name) v.name = k;
  return { ...m, dispose() { new Set(Object.values(m)).forEach(x => x.dispose()); } };
}
export type LowPolyMaterials = ReturnType<typeof createLowPolyMaterials>;

const STYLE_SEGMENTS = 8;
type StyledKit = ModelKit & {
  m: LowPolyMaterials;
  /** Orange cube cap on a joint / end point (the signature accent of the style). */
  cap(parent: THREE.Object3D, pos: V, size?: number | V): THREE.Mesh;
  /** Orange square foot pad standing on the floor. */
  footCap(parent: THREE.Object3D, x: number, z: number, size?: number): THREE.Mesh;
  /** Faceted kettlebell (icosahedron bell + square handle) standing on y = base. */
  kettlebell(parent: THREE.Object3D, pos: V, radius?: number, accentHandle?: boolean): THREE.Group;
  /** Eight-sided foam roller lying along X. */
  roller(parent: THREE.Object3D, pos: V, length?: number, radius?: number): THREE.Group;
};
const cache = new WeakMap<ModelKit, StyledKit>();

/**
 * Returns the low-poly variant of the scene kit (one per scene, disposed with it).
 * Same API as ModelKit plus a few accent helpers.
 */
export function lowPolyKit(base: ModelKit): StyledKit {
  const hit = cache.get(base); if (hit) return hit;
  const materials = createLowPolyMaterials();
  const kit = createKit(materials as unknown as Materials, { sharp: true, maxSegments: STYLE_SEGMENTS });
  const geos: THREE.BufferGeometry[] = [];
  const g = <T extends THREE.BufferGeometry>(x: T) => { geos.push(x); return x; };
  const capGeo = new Map<string, THREE.BoxGeometry>();
  const styled: StyledKit = Object.assign(kit, {
    m: materials,
    cap(parent: THREE.Object3D, pos: V, size: number | V = 0.1) {
      const s: V = typeof size === "number" ? [size, size, size] : size;
      const key = s.join(",");
      let geo = capGeo.get(key); if (!geo) { geo = g(new THREE.BoxGeometry(...s)); capGeo.set(key, geo); }
      const mesh = new THREE.Mesh(geo, materials.accent); mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    },
    footCap(parent: THREE.Object3D, x: number, z: number, size = 0.14) { return styled.cap(parent, [x, 0.03, z], [size, 0.06, size]); },
    kettlebell(parent: THREE.Object3D, pos: V, radius = 0.11, accentHandle = false) {
      const grp = kit.group(parent, pos);
      const bell = new THREE.Mesh(g(new THREE.IcosahedronGeometry(radius, 1)), materials.graphite);
      bell.scale.set(1, 0.92, 1); bell.position.y = radius * 0.92; bell.castShadow = true; bell.receiveShadow = true; grp.add(bell);
      const handle = new THREE.Mesh(g(new THREE.TorusGeometry(radius * 0.62, radius * 0.16, 4, 8, Math.PI)), accentHandle ? materials.accent : materials.frame);
      handle.position.y = radius * 1.62; handle.castShadow = true; grp.add(handle);
      return grp;
    },
    roller(parent: THREE.Object3D, pos: V, length = 0.45, radius = 0.075) {
      const grp = kit.group(parent, pos);
      kit.cyl(grp, radius, length, [0, 0, 0], "x", materials.graphite, 8);
      kit.cyl(grp, radius * 0.45, length + 0.004, [0, 0, 0], "x", materials.cable, 8);
      return grp;
    },
  });
  const disposeKit = kit.dispose.bind(kit), disposeBase = base.dispose.bind(base);
  styled.dispose = () => { disposeKit(); geos.forEach(x => x.dispose()); materials.dispose(); };
  // The scene only disposes its own kit; chain the styled kit onto it.
  base.dispose = () => { disposeBase(); styled.dispose(); cache.delete(base); };
  cache.set(base, styled);
  return styled;
}
