import * as THREE from "three";
import { MACHINES, ROOM, type GymMachine } from "./demo";

export function makeGymModels() {
  const steel = new THREE.MeshStandardMaterial({ color: "#74817c", metalness: 0.65, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: "#28332e", roughness: 0.8 });
  const pad = new THREE.MeshStandardMaterial({ color: "#178b61", roughness: 0.8 });
  const orange = new THREE.MeshStandardMaterial({ color: "#eb9955", roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: "#e9eee9", roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: "#dca77e", roughness: 0.8 });
  const floor = new THREE.MeshStandardMaterial({ color: "#39433e", roughness: 1 });
  const room = new THREE.Group();

  function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], material = steel) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function tube(parent: THREE.Object3D, a: [number, number, number], b: [number, number, number], radius = 0.055, material = steel) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 10), material);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }
  function plate(parent: THREE.Object3D, x: number, y: number, z: number, radius = 0.36, material = orange) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.13, 20), material);
    mesh.rotation.z = Math.PI / 2; mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh);
    tube(parent, [x - 0.1, y, z], [x + 0.1, y, z], 0.065, steel);
  }
  function stack(parent: THREE.Object3D, x: number, z: number) {
    for (let y = 0.22; y < 1.3; y += 0.095) box(parent, [0.56, 0.07, 0.38], [x, y, z], dark);
    tube(parent, [x - 0.22, 0.1, z], [x - 0.22, 2.65, z], 0.025);
    tube(parent, [x + 0.22, 0.1, z], [x + 0.22, 2.65, z], 0.025);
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
    group.position.set(machine.x, 0.07, machine.z); group.rotation.y = machine.rotation;
    const base = box(group, [2.3, 0.07, 2.4], [0, 0.01, 0], floor);
    base.castShadow = false;
    switch (machine.id) {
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
        stack(group, 0, -0.8); bench(group, 0.65);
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
    return group;
  }

  box(room, [ROOM.width + 0.4, 0.35, ROOM.depth + 0.4], [0, -0.16, 0], floor);
  const grid = new THREE.GridHelper(14, 14, "#7c8780", "#65736b");
  grid.scale.z = ROOM.depth / ROOM.width; grid.position.y = 0.025; room.add(grid);
  box(room, [ROOM.width + 0.4, 2.7, 0.18], [0, 1.2, -ROOM.depth / 2], white);
  box(room, [0.18, 1.3, ROOM.depth], [-ROOM.width / 2, 0.5, 0], white);
  // Recessed window panels and mullions give scale without external textures.
  for (const x of [1.8, 3.5, 5.2]) {
    box(room, [1.48, 1.65, 0.04], [x, 1.55, -4.89], new THREE.MeshStandardMaterial({ color: "#b5d7c9", roughness: 0.6 }));
    box(room, [0.07, 1.65, 0.07], [x, 1.55, -4.84], white);
  }
  const machines = MACHINES.map(machineModel); room.add(...machines);
  const selection = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.41, 64), new THREE.MeshBasicMaterial({ color: "#3be5a2", side: THREE.DoubleSide }));
  selection.rotation.x = -Math.PI / 2; selection.position.y = 0.12; room.add(selection);

  const coach = new THREE.Group(); coach.name = "引导教练";
  for (const x of [-0.12, 0.12]) {
    tube(coach, [x, 0.12, 0], [x, 0.68, 0], 0.1, dark);
    box(coach, [0.19, 0.12, 0.32], [x, 0.08, 0.06], white);
  }
  box(coach, [0.49, 0.48, 0.28], [0, 0.88, 0], pad);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), skin); head.position.y = 1.32; head.castShadow = true; coach.add(head);
  box(coach, [0.33, 0.13, 0.31], [0, 1.45, -0.025], dark);
  tube(coach, [-0.29, 1.02, 0], [-0.35, 0.65, 0.16], 0.07, skin);
  tube(coach, [0.29, 1.02, 0], [0.48, 0.92, 0.2], 0.07, skin);
  tube(coach, [0.48, 0.92, 0.2], [0.66, 1.14, 0.28], 0.065, skin);
  room.add(coach);
  return { room, machines, selection, coach };
}
