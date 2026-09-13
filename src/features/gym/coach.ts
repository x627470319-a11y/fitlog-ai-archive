import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type CoachMove = "flex" | "curl" | "squat" | "press";
type Pose = { shoulderX: number; shoulderZ: number; elbowX: number; elbowZ: number; knee: number };

export function makeCoach() {
  const model = new THREE.Group(); model.name = "积木教练"; model.rotation.y = 0.45;
  const plastic = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.05 });
  const skin = plastic("#edbe84"), shirt = plastic("#087c57"), shirtLight = plastic("#1ea575");
  const dark = plastic("#202a28"), white = plastic("#f0f1e9"), orange = plastic("#d88646"), metal = plastic("#899b96");
  function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, pos: [number, number, number]) {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function block(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], material: THREE.Material, radius = 0.025) {
    return add(parent, new RoundedBoxGeometry(...size, 2, radius), material, pos);
  }
  function joint(parent: THREE.Object3D, pos: [number, number, number]) { const group = new THREE.Group(); group.position.set(...pos); parent.add(group); return group; }

  const hips = joint(model, [0, 0.84, 0]);
  block(hips, [0.44, 0.18, 0.28], [0, 0.015, 0], dark);
  block(hips, [0.40, 0.05, 0.29], [0, 0.09, 0], white, 0.01);
  const torso = joint(hips, [0, 0.10, 0]);
  // A tapered minifigure torso with separate pectoral and abdominal planes.
  const outline = new THREE.Shape();
  outline.moveTo(-0.20, 0); outline.lineTo(0.20, 0); outline.lineTo(0.30, 0.42); outline.lineTo(-0.30, 0.42); outline.closePath();
  const chest = new THREE.ExtrudeGeometry(outline, {depth:0.27,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:0.018,bevelThickness:0.018});
  add(torso, chest, shirt, [0, 0, -0.135]);
  for (const x of [-0.14, 0.14]) {
    block(torso, [0.23, 0.16, 0.07], [x, 0.29, 0.16], shirtLight, 0.035);
    for (const y of [0.09, 0.17]) block(torso, [0.10, 0.055, 0.025], [x * 0.44, y, 0.149], shirtLight, 0.012);
  }
  add(torso, new THREE.CylinderGeometry(0.078, 0.078, 0.10, 16), skin, [0, 0.48, 0]);
  const head = joint(torso, [0, 0.66, 0]);
  add(head, new THREE.CylinderGeometry(0.175, 0.175, 0.30, 24), skin, [0, 0, 0]);
  add(head, new THREE.CylinderGeometry(0.075, 0.075, 0.055, 16), skin, [0, 0.175, 0]);
  const hair = add(head, new THREE.SphereGeometry(0.186, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dark, [0, 0.09, -0.014]); hair.scale.y = 0.75;
  block(head, [0.23, 0.05, 0.065], [0.025, 0.115, 0.13], dark, 0.016).rotation.z = -0.10;
  for (const x of [-0.064, 0.064]) {
    add(head, new THREE.SphereGeometry(0.016, 10, 8), dark, [x, 0.005, 0.164]);
    block(head, [0.054, 0.014, 0.009], [x, 0.047, 0.166], dark, 0.004).rotation.z = x > 0 ? -0.12 : 0.12;
  }
  const smile = add(head, new THREE.TorusGeometry(0.047, 0.006, 6, 18, Math.PI * 0.75), dark, [0, -0.025, 0.174]);
  smile.rotation.z = Math.PI * 1.125;

  const arms = [-1, 1].map(side => {
    const shoulder = joint(torso, [side * 0.34, 0.34, 0]);
    const deltoid = add(shoulder, new THREE.SphereGeometry(0.145, 16, 12), skin, [0, -0.03, 0]); deltoid.scale.set(0.95, 1, 0.94);
    block(shoulder, [0.19, 0.26, 0.22], [0, -0.18, 0], skin, 0.065);
    const bicep = add(shoulder, new THREE.SphereGeometry(0.115, 16, 10), skin, [0, -0.16, 0.055]); bicep.scale.set(0.86, 1.15, 0.88);
    const elbow = joint(shoulder, [0, -0.32, 0]);
    block(elbow, [0.15, 0.23, 0.17], [0, -0.10, 0], skin, 0.042);
    const hand = joint(elbow, [0, -0.25, 0]);
    const grip = add(hand, new THREE.TorusGeometry(0.069, 0.027, 8, 18, Math.PI * 1.5), skin, [0, 0, 0.01]); grip.rotation.y = Math.PI / 2;
    const dumbbell = joint(hand, [0, 0, 0]);
    const bar = add(dumbbell, new THREE.CylinderGeometry(0.025, 0.025, 0.32, 12), metal, [0, 0, 0]); bar.rotation.z = Math.PI / 2;
    for (const x of [-0.14, 0.14]) {
      const weight = add(dumbbell, new THREE.CylinderGeometry(0.115, 0.115, 0.065, 8), dark, [x, 0, 0]); weight.rotation.z = Math.PI / 2;
      const cap = add(dumbbell, new THREE.CylinderGeometry(0.055, 0.055, 0.07, 12), orange, [x, 0, 0]); cap.rotation.z = Math.PI / 2;
    }
    return { side, shoulder, elbow, dumbbell, bicep };
  });
  const legs = [-1, 1].map(side => {
    const thigh = joint(hips, [side * 0.135, 0, 0]);
    block(thigh, [0.225, 0.35, 0.27], [0, -0.165, 0], dark, 0.035);
    const knee = joint(thigh, [0, -0.37, 0]);
    block(knee, [0.19, 0.30, 0.22], [0, -0.15, 0], skin, 0.025);
    block(knee, [0.192, 0.08, 0.224], [0, -0.28, 0], white, 0.018);
    const foot = joint(knee, [0, -0.37, 0]);
    block(foot, [0.23, 0.12, 0.37], [0, 0.005, 0.065], white, 0.025);
    block(foot, [0.24, 0.035, 0.38], [0, -0.044, 0.065], dark, 0.01);
    return { thigh, knee, foot };
  });
  const pose: Pose = { shoulderX:0, shoulderZ:0.15, elbowX:0, elbowZ:0, knee:0 };
  let previousTime = 0;
  function animate(time: number, enabled: boolean, move: CoachMove) {
    const phase = enabled ? (1 - Math.cos(time * Math.PI * 2 / 4.8)) / 2 : 0.45;
    const target: Pose = move === "flex"
      ? { shoulderX:0, shoulderZ:1.28 + phase * 0.06, elbowX:-0.08, elbowZ:1.25, knee:0.03 }
      : move === "curl"
      ? { shoulderX:0.04, shoulderZ:0.13, elbowX:-0.10 - phase * 1.95, elbowZ:0, knee:0.02 }
      : move === "press"
      ? { shoulderX:0, shoulderZ:1.18 + phase * 1.55, elbowX:0, elbowZ:1.05 * (1 - phase), knee:0.02 }
      : { shoulderX:-0.3 - phase * 1.05, shoulderZ:0.12, elbowX:-0.12, elbowZ:0, knee:0.06 + phase * 0.85 };
    const blend = enabled ? 1 - Math.exp(-Math.min(time - previousTime || 1 / 30, 0.05) * 12) : 1; previousTime = time;
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (target[key] - pose[key]) * blend;
    hips.position.y = 0.062 + 0.74 * Math.cos(pose.knee);
    hips.position.z = -0.08 * Math.sin(pose.knee);
    torso.rotation.x = move === "squat" ? pose.knee * 0.18 : 0;
    for (const arm of arms) {
      arm.shoulder.rotation.set(pose.shoulderX, 0, arm.side * pose.shoulderZ);
      arm.elbow.rotation.set(pose.elbowX, 0, arm.side * pose.elbowZ);
      arm.dumbbell.visible = move === "curl" || move === "press";
      arm.bicep.scale.z = 0.88 + Math.abs(Math.sin(pose.elbowX)) * 0.15;
    }
    for (const leg of legs) { leg.thigh.rotation.x = -pose.knee; leg.knee.rotation.x = pose.knee * 2; leg.foot.rotation.x = -pose.knee; }
  }
  return { model, animate };
}
