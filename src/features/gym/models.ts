import { addDetailedModel } from "./detailedModels";
import * as THREE from "three";
import { type GymMachine, type GymRoom } from "./demo";
import { makeSelectionHalo } from "./halo";
import { makeCoach } from "./coach";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Procedural textures (no network assets) shared by every room instance.
let rubberTexture: THREE.CanvasTexture | null = null, contactTexture: THREE.CanvasTexture | null = null;
function makeCanvas(size: number) { const c = document.createElement("canvas"); c.width = c.height = size; return c; }
function getRubberTexture() {
  const c = makeCanvas(256), g = c.getContext("2d")!;
  g.fillStyle = "#3a403d"; g.fillRect(0, 0, 256, 256);
  // EPDM granules: tiny light and green flecks typical of gym rubber tiles.
  for (let i = 0; i < 2600; i++) {
    const r = Math.random();
    g.fillStyle = r < .12 ? "#5a6a62" : r < .2 ? "#4a7a60" : r < .6 ? "#323835" : "#454c49";
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
  }
  g.strokeStyle = "#2a2f2d"; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = "#4a524e"; g.lineWidth = 1; g.strokeRect(2.5, 2.5, 251, 251);
  rubberTexture = new THREE.CanvasTexture(c); rubberTexture.wrapS = rubberTexture.wrapT = THREE.RepeatWrapping;
  rubberTexture.colorSpace = THREE.SRGBColorSpace; rubberTexture.anisotropy = 4;
  return rubberTexture;
}
function getContactTexture() {
  if (contactTexture) return contactTexture;
  const c = makeCanvas(128), g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.55)"); grad.addColorStop(.55, "rgba(0,0,0,0.22)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  contactTexture = new THREE.CanvasTexture(c);
  return contactTexture;
}
function roundedBox(size: [number, number, number]) {
  // Skip rounding on tiny parts to keep draw cost low on phones.
  const min = Math.min(...size);
  if (min < 0.1) return new THREE.BoxGeometry(...size);
  const radius = Math.min(0.04, min * 0.18);
  return new RoundedBoxGeometry(size[0], size[1], size[2], 1, radius);
}

export function createEquipmentModel(machine: GymMachine) {
  // PBR finishes: brushed chrome, satin powder-coat, stitched leather pads, rubber plates.
  const steel = new THREE.MeshStandardMaterial({ color: "#8e979b", metalness: 0.78, roughness: 0.34 });
  const dark = new THREE.MeshStandardMaterial({ color: "#1d2321", metalness: 0.35, roughness: 0.48 });
  const pad = new THREE.MeshPhysicalMaterial({ color: "#11845c", roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color("#5fd6a2") });
  const orange = new THREE.MeshStandardMaterial({ color: "#e9783a", roughness: 0.62, metalness: 0.05 });
  const white = new THREE.MeshStandardMaterial({ color: "#eef1ee", roughness: 0.6 });
  const floor = new THREE.MeshStandardMaterial({ color: "#2f3533", roughness: 0.85 });

  function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], material = steel) {
    const mesh = new THREE.Mesh(roundedBox(size), material);
    mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function tube(parent: THREE.Object3D, a: [number, number, number], b: [number, number, number], radius = 0.055, material = steel) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 14), material);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }
  function plate(parent: THREE.Object3D, x: number, y: number, z: number, radius = 0.36, material = orange) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.13, 28), material);
    mesh.rotation.z = Math.PI / 2; mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh);
    tube(parent, [x - 0.1, y, z], [x + 0.1, y, z], 0.065, steel);
  }
  function stack(parent: THREE.Object3D, x: number, z: number, height = 2.65) {
    for (let y = 0.22; y < 1.3; y += 0.095) box(parent, [0.56, 0.07, 0.38], [x, y, z], dark);
    tube(parent, [x - 0.22, 0.1, z], [x - 0.22, height, z], 0.025);
    tube(parent, [x + 0.22, 0.1, z], [x + 0.22, height, z], 0.025);
  }
  function bench(parent: THREE.Object3D, z = 0.3) {
    box(parent, [0.58, 0.17, 1.4], [0, 0.68, z], pad);
    for (const pz of [z - 0.45, z + 0.45]) {
      tube(parent, [0, 0.58, pz], [0, 0.12, pz], 0.065);
      box(parent, [0.9, 0.13, 0.15], [0, 0.1, pz], dark);
    }
    tube(parent, [0, 0.3, z - 0.5], [0, 0.3, z + 0.5], 0.06);
  }
  function rack(parent: THREE.Object3D, smith: boolean) {
    for (const x of [-0.9, 0.9]) {
      box(parent, [0.14, 2.75, 0.14], [x, 1.42, -0.55]);
      box(parent, [0.2, 0.13, 1.8], [x, 0.1, 0], dark);
      if (!smith) {
        box(parent, [0.13, 2.75, 0.13], [x, 1.42, 0.75]);
        box(parent, [0.13, 0.13, 1.5], [x, 2.73, 0.1]);
      } else {
        tube(parent, [x - Math.sign(x) * 0.16, 0.12, -0.48], [x - Math.sign(x) * 0.16, 2.7, -0.48], 0.035, white);
      }
      for (let y = 0.6; y < 2.5; y += 0.22) box(parent, [0.045, 0.045, 0.01], [x, y, -0.475], dark);
    }
    box(parent, [1.94, 0.14, 0.14], [0, 2.75, -0.55]);
    tube(parent, [-1.4, 1.52, -0.3], [1.4, 1.52, -0.3], 0.04);
    for (const x of [-1.17, 1.17]) plate(parent, x, 1.52, -0.3);
  }
  function machineModel(machine: GymMachine) {
    const group = new THREE.Group();
    group.name = machine.name; group.userData.machineId = machine.id;
    if (!addDetailedModel(group, machine.kind, {box,tube,plate,stack,steel,dark,pad,orange})) switch (machine.kind) {
      case "dumbbells":
        for (const x of [-1, 1]) box(group, [0.15, 1.2, 0.7], [x, 0.65, 0], steel);
        for (const y of [0.62, 1.08]) {
          box(group, [2.2, 0.1, 0.55], [0, y, 0], steel);
          for (let x = -0.78; x < 0.9; x += 0.52) {
            tube(group, [x - 0.18, y + 0.19, 0], [x + 0.18, y + 0.19, 0], 0.045);
            plate(group, x - 0.17, y + 0.19, 0, 0.16, dark); plate(group, x + 0.17, y + 0.19, 0, 0.16, dark);
          }
        }
        break;
      case "bench": bench(group, 0); break;
      case "squat": rack(group, false); break;
      case "smith": rack(group, true); break;
      case "lat":
        box(group, [1.45, 0.12, 1.9], [0, 0.1, 0], dark);
        for (const x of [-0.48, 0.48]) box(group, [0.12, 2.85, 0.12], [x, 1.48, -0.6]);
        box(group, [1.08, 0.13, 0.15], [0, 2.9, -0.6]);
        tube(group, [0, 2.9, -0.6], [0, 2.9, 0.5], 0.07);
        tube(group, [0, 2.9, 0.5], [0, 2.5, 0.5], 0.014, dark);
        tube(group, [-0.7, 2.35, 0.5], [0, 2.5, 0.5], 0.04);
        tube(group, [0, 2.5, 0.5], [0.7, 2.35, 0.5], 0.04);
        stack(group, 0, -0.6); bench(group, 0.48);
        tube(group, [-0.5, 0.95, 0.2], [0.5, 0.95, 0.2], 0.11, dark);
        break;
      case "row":
        box(group, [1.5, 0.12, 2.2], [0, 0.1, 0], dark);
        box(group, [0.14, 1.9, 0.15], [-0.4, 1, -0.8]);
        box(group, [0.14, 1.9, 0.15], [0.4, 1, -0.8]);
        box(group, [0.9, 0.13, 0.14], [0, 1.92, -0.8]);
        stack(group, 0, -0.8, 1.85); bench(group, 0.65);
        tube(group, [0, 1, -0.8], [0, 1, 0.1], 0.018, dark);
        tube(group, [-0.24, 1, 0.1], [0.24, 1, 0.1], 0.04);
        for (const x of [-0.42, 0.42]) box(group, [0.26, 0.15, 0.42], [x, 0.4, -0.05], dark);
        break;
      case "cable":
        for (const x of [-1, 1]) {
          box(group, [0.14, 2.8, 0.14], [x, 1.45, -0.5]);
          box(group, [0.48, 0.14, 1.8], [x, 0.1, 0], dark);
          stack(group, x, -0.5);
          tube(group, [x, 2.1, -0.5], [x * 0.55, 1.65, 0.15], 0.015, dark);
          tube(group, [x * 0.55, 1.65, 0.15], [x * 0.55, 1.4, 0.15], 0.05, dark);
        }
        box(group, [2.2, 0.14, 0.18], [0, 2.85, -0.5]);
        tube(group, [-0.5, 2.8, -0.5], [0.5, 2.8, -0.5], 0.05, dark);
        break;
      case "generic":
        box(group, [1.25, 0.12, 1.5], [0, 0.1, 0], dark);
        box(group, [0.16, 1.5, 0.16], [-0.48, 0.8, -0.45]);
        box(group, [0.16, 1.5, 0.16], [0.48, 0.8, -0.45]);
        box(group, [1.12, 0.12, 0.16], [0, 1.48, -0.45]);
        box(group, [0.58, 0.16, 0.65], [0, 0.65, 0.3], pad);
        tube(group, [0, 0.12, 0.3], [0, 0.6, 0.3], 0.08);
        box(group, [0.56, 0.6, 0.13], [0, 1, -0.22], pad);
        break;
      case "treadmill":
        box(group, [1.22, 0.2, 2.2], [0, 0.22, 0], steel);
        box(group, [0.99, 0.04, 1.94], [0, 0.34, 0], dark);
        for (let z = -0.8; z <= 0.9; z += 0.16) box(group, [0.96, 0.01, 0.015], [0, 0.37, z], floor);
        for (const x of [-0.55, 0.55]) {
          tube(group, [x, 0.3, -0.8], [x, 1.55, -1], 0.06);
          tube(group, [x, 1.3, -0.9], [x, 1.3, -0.15], 0.06, dark);
        }
        box(group, [1.25, 0.5, 0.13], [0, 1.58, -1], dark).rotation.x = -0.25;
        box(group, [0.54, 0.27, 0.015], [0, 1.62, -0.9], pad).rotation.x = -0.25;
        break;
    }
    const bounds = new THREE.Box3().setFromObject(group), size = bounds.getSize(new THREE.Vector3());
    group.scale.set(machine.size.width / size.x, machine.size.height / size.y, machine.size.depth / size.z);
    // Centre each footprint so the model, 2D data, coach and halo agree.
    const centre = bounds.getCenter(new THREE.Vector3());
    for (const child of group.children) child.position.sub(new THREE.Vector3(centre.x, bounds.min.y, centre.z));
    group.position.set(machine.x, 0.045, machine.z); group.rotation.y = machine.rotation;
    // Remember the base emissive so hover highlight can be toggled without leaking state.
    group.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshStandardMaterial) m.userData.baseEmissive ??= m.emissive.getHex(); });
    return group;
  }

  return machineModel(machine);
}

export function makeGymModels(layout: readonly GymMachine[], ROOM: GymRoom) {
  const room = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: "#f2f0eb", roughness: .82 });
  const trim = new THREE.MeshStandardMaterial({ color: "#1f2523", roughness: .5, metalness: .3 });
  const accent = new THREE.MeshStandardMaterial({ color: "#13a06c", roughness: .45, emissive: "#0d6b47", emissiveIntensity: .25 });
  const oak = new THREE.MeshStandardMaterial({ color: "#c49a6c", roughness: .55 });
  const rubber = getRubberTexture().clone(); rubber.needsUpdate = true; rubber.repeat.set(ROOM.width / 1.2, ROOM.depth / 1.2);
  const floor = new THREE.MeshStandardMaterial({ color: "#ffffff", map: rubber, roughness: .92, metalness: 0 });
  function box(parent: THREE.Object3D, size:[number,number,number], pos:[number,number,number], material:THREE.Material, cast = false) {
    const mesh=new THREE.Mesh(roundedBox(size),material);mesh.position.set(...pos);mesh.receiveShadow=true;mesh.castShadow=cast;parent.add(mesh);return mesh;
  }
  // Rubber tile floor sitting on a slim plinth, framed by an oak walkway along the front edge.
  box(room, [ROOM.width + 0.5, 0.2, ROOM.depth + 0.5], [0, -0.13, 0], trim);
  box(room, [ROOM.width + 0.25, 0.08, ROOM.depth + 0.25], [0, -0.02, 0], floor);
  box(room, [ROOM.width + 0.25, 0.09, 0.7], [0, -0.015, ROOM.depth / 2 - 0.22], oak);
  // Back and side walls with a baseboard and a brand-green accent stripe.
  box(room, [ROOM.width + 0.25, 2.65, 0.14], [0, 1.3, -ROOM.depth / 2], white, true);
  box(room, [ROOM.width + 0.25, 0.14, 0.04], [0, 0.09, -ROOM.depth / 2 + 0.09], trim);
  box(room, [ROOM.width + 0.25, 0.06, 0.03], [0, 0.62, -ROOM.depth / 2 + 0.085], accent);
  box(room, [0.14, 1.05, ROOM.depth], [-ROOM.width / 2, 0.5, 0], white, true);
  box(room, [0.04, 0.12, ROOM.depth], [-ROOM.width / 2 + 0.09, 0.08, 0], trim);
  // Frosted window panels with thin black frames for an architectural look.
  const glass = new THREE.MeshPhysicalMaterial({ color: "#d7eee5", roughness: .25, metalness: 0, emissive: "#cfeee2", emissiveIntensity: .35, clearcoat: 1 });
  for (const x of [1.5, 3.1, 4.7].map(v => v * ROOM.width / 19.6)) {
    box(room, [1.5, 1.75, 0.06], [x, 1.55, -ROOM.depth / 2 + 0.06], trim);
    box(room, [1.38, 1.63, 0.04], [x, 1.55, -ROOM.depth / 2 + 0.1], glass);
    box(room, [0.04, 1.63, 0.06], [x, 1.55, -ROOM.depth / 2 + 0.12], trim);
  }
  // Soft contact shadows (baked radial gradient) ground each machine cheaply on phones.
  const contact = new THREE.MeshBasicMaterial({ map: getContactTexture(), transparent: true, depthWrite: false, opacity: .75 });
  for (const m of layout) {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contact);
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(m.x, 0.03, m.z);
    shadow.scale.set(m.size.width * 1.45 + .4, m.size.depth * 1.45 + .4, 1); shadow.rotation.z = -m.rotation;
    shadow.renderOrder = 1; room.add(shadow);
  }
  const machines = layout.map(createEquipmentModel); room.add(...machines);
  const selection = makeSelectionHalo(); room.add(selection);

  const actor = makeCoach(); room.add(actor.model);
  return { room, machines, selection, coach: actor.model, animateCoach: actor.animate, onCoachReady: actor.onReady, disposeCoach: actor.dispose };
}
