import * as THREE from "three";
import { addDetailedModel } from "../detailedModels";
import type { MachineKind } from "../demo";
import { gymAsset } from "../assets";
import type { BuiltModel, ModelKit, V } from "./kit";

// Lighter procedural models for the rest of the catalogue (one shared module).
// They are authored loosely and then fitted to the registry's real-world size.
export function buildModel(k: ModelKit, kind: MachineKind): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const tools = {
    box: (parent: THREE.Object3D, size: V, pos: V, material: THREE.MeshStandardMaterial = m.steel) => k.box(parent, size, pos, material),
    tube: (parent: THREE.Object3D, a: V, b: V, radius = 0.055, material: THREE.MeshStandardMaterial = m.steel) => k.tube(parent, a, b, radius, material),
    plate: (parent: THREE.Object3D, x: number, y: number, z: number, radius = 0.36, material: THREE.MeshStandardMaterial = m.rubber) => {
      k.cyl(parent, radius, 0.12, [x, y, z], "x", material, 28);
      if (material !== m.pad) k.cyl(parent, radius * 0.4, 0.13, [x, y, z], "x", m.chrome, 16);
    },
    stack: (parent: THREE.Object3D, x: number, z: number, height = 2.65) => {
      for (let y = 0.22; y < 1.3; y += 0.095) k.box(parent, [0.56, 0.07, 0.38], [x, y, z], m.plateFace, 0.008);
      for (const dx of [-0.22, 0.22]) k.tube(parent, [x + dx, 0.1, z], [x + dx, height, z], 0.022, m.chrome, 12);
    },
    steel: m.frame, dark: m.graphite, pad: m.pad, orange: m.orange,
  };
  if (!addDetailedModel(g, kind, tools as unknown as Parameters<typeof addDetailedModel>[2])) {
    // Generic training station.
    k.box(g, [1.25, 0.12, 1.5], [0, 0.06, 0], m.graphite);
    for (const x of [-0.48, 0.48]) k.beam(g, [x, 0.1, -0.45], [x, 1.5, -0.45], 0.14);
    k.box(g, [1.12, 0.12, 0.16], [0, 1.48, -0.45], m.frame);
    k.pad(g, [0.58, 0.16, 0.65], [0, 0.65, 0.3]);
    k.tube(g, [0, 0.12, 0.3], [0, 0.6, 0.3], 0.08, m.frame);
    k.pad(g, [0.56, 0.6, 0.13], [0, 1, -0.22]);
  }
  // Fit to the registry size and drop onto the floor, centred on the footprint.
  const size = gymAsset(kind).size;
  const bounds = new THREE.Box3().setFromObject(g), actual = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3());
  const inner = new THREE.Group(); inner.add(...g.children);
  inner.position.set(-centre.x, -bounds.min.y, -centre.z);
  const fitted = new THREE.Group(); fitted.add(inner);
  fitted.scale.set(size.width / actual.x, size.height / actual.y, size.depth / actual.z);
  const out = new THREE.Group(); out.add(fitted);
  return { group: out };
}
