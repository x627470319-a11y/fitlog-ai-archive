import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { GymRoom } from "./demo";
import { CELL } from "./layout";
import { mergeStatic } from "./models/kit";

// Long, narrow gym shell: rubber tile floor, green turf walkway, back wall with
// black wainscot, mirror band, LED strip and sign, window end wall, entrance frame.
function canvas(w: number, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function rubberTile() {
  const c = canvas(256), g = c.getContext("2d")!;
  g.fillStyle = "#2e3432"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const r = Math.random();
    g.fillStyle = r < 0.08 ? "#56635c" : r < 0.13 ? "#2f6b4f" : r < 0.55 ? "#272c2a" : "#3a413e";
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 1.8, 1 + Math.random() * 1.8);
  }
  g.strokeStyle = "#1c201f"; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
  return c;
}
function turf() {
  const c = canvas(256, 128), g = c.getContext("2d")!;
  g.fillStyle = "#1f7a52"; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    g.fillStyle = v < 0.35 ? "#23905f" : v < 0.6 ? "#1a6a47" : v < 0.63 ? "#2fae74" : "#1e7a51";
    g.fillRect(Math.random() * 256, Math.random() * 128, 1, 1 + Math.random() * 2.5);
  }
  return c;
}
function wallPanels() {
  const c = canvas(512, 256), g = c.getContext("2d")!;
  g.fillStyle = "#dcdfdb"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 6000; i++) { const v = 205 + Math.random() * 30 | 0; g.fillStyle = `rgba(${v},${v + 2},${v},.5)`; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  g.strokeStyle = "#c5c9c4"; g.lineWidth = 2; g.strokeRect(0, 0, 512, 256);
  for (const [x, y] of [[14, 14], [498, 14], [14, 242], [498, 242]]) { g.fillStyle = "#b9beb9"; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  return c;
}
function sign() {
  const c = canvas(1024, 256), g = c.getContext("2d")!;
  g.fillStyle = "#111514"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#22c982"; g.fillRect(0, 226, 1024, 8);
  g.font = "bold 128px 'PingFang SC','Noto Sans CJK SC','Microsoft YaHei',sans-serif"; g.textBaseline = "middle";
  g.fillStyle = "#ffffff"; g.fillText("燃记", 70, 120);
  g.fillStyle = "#29d891"; g.font = "800 112px Arial, Helvetica, sans-serif"; g.fillText("FITLOG", 400, 124);
  g.fillStyle = "#8fa39a"; g.font = "600 34px Arial, sans-serif"; g.fillText("TRAIN · RECORD · REPEAT", 404, 202);
  return c;
}

export function buildRoom(room: GymRoom) {
  const group = new THREE.Group(); group.name = "场地";
  const W = room.width, D = room.depth, H = 3.1;
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const box = (size: [number, number, number], pos: [number, number, number], material: THREE.Material, cast = false, r = 0.01) => {
    const geometry = own(r > 0 ? new RoundedBoxGeometry(size[0], size[1], size[2], 1, Math.min(r, Math.min(...size) / 2.1)) : new THREE.BoxGeometry(...size));
    const m = new THREE.Mesh(geometry, material); m.position.set(...pos); m.receiveShadow = true; m.castShadow = cast; group.add(m); return m;
  };
  const std = (o: THREE.MeshStandardMaterialParameters) => own(new THREE.MeshStandardMaterial(o));
  // Floor: 1 m rubber tiles on a dark plinth.
  box([W + 0.6, 0.25, D + 0.5], [0, -0.13, 0.05], std({ color: "#161a19", roughness: 0.6, metalness: 0.2 }), false, 0.04);
  box([W, 0.04, D], [0, -0.02, 0], std({ color: "#ffffff", map: own(tex(rubberTile(), [W, D])), roughness: 0.93 }), false, 0);
  // Green turf walkway with white edge lines along the aisle.
  const aisleW = room.aisle.z1 - room.aisle.z0, aisleZ = (room.aisle.z0 + room.aisle.z1) / 2;
  box([W, 0.012, aisleW], [0, 0.006, aisleZ], std({ color: "#ffffff", map: own(tex(turf(), [W / 2, aisleW / 1])), roughness: 1 }), false, 0);
  const line = std({ color: "#f2f5f3", roughness: 0.7 });
  for (const z of [room.aisle.z0 + 0.04, room.aisle.z1 - 0.04]) box([W, 0.004, 0.05], [0, 0.014, z], line, false, 0);
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 2) box([0.5, 0.004, 0.04], [x, 0.014, aisleZ], line, false, 0);
  // Back wall: panels, black wainscot with green pin-stripe, mirror band, LED strip and sign.
  const wallMat = std({ color: "#ffffff", map: own(tex(wallPanels(), [W / 2.4, H / 1.2])), roughness: 0.85 });
  box([W + 0.3, H, 0.16], [0, H / 2, -D / 2 - 0.08], wallMat, true, 0);
  const wainscot = std({ color: "#1b201f", roughness: 0.55, metalness: 0.25 });
  box([W + 0.3, 0.95, 0.04], [0, 0.475, -D / 2 + 0.02], wainscot, false, 0);
  box([W + 0.3, 0.035, 0.012], [0, 0.97, -D / 2 + 0.04], std({ color: "#1fb37a", emissive: "#0f8a59", emissiveIntensity: 0.6 }), false, 0);
  const mirror = own(new THREE.MeshPhysicalMaterial({ color: "#b8c4c2", metalness: 1, roughness: 0.06, envMapIntensity: 1.2 }));
  const mirrorW = Math.min(W * 0.32, 6);
  box([mirrorW, 1.2, 0.02], [W * 0.18, 1.62, -D / 2 + 0.012], mirror, false, 0);
  box([mirrorW + 0.06, 0.03, 0.03], [W * 0.18, 1.02, -D / 2 + 0.02], wainscot, false, 0);
  box([mirrorW + 0.06, 0.03, 0.03], [W * 0.18, 2.23, -D / 2 + 0.02], wainscot, false, 0);
  box([W + 0.3, 0.05, 0.05], [0, H - 0.12, -D / 2 + 0.03], std({ color: "#ffffff", emissive: "#fffaf0", emissiveIntensity: 1.2 }), false, 0);
  const signTex = own(tex(sign()));
  const signMat = std({ map: signTex, roughness: 0.5, emissive: "#ffffff", emissiveMap: signTex, emissiveIntensity: 0.45 });
  box([2.6, 0.65, 0.03], [-W * 0.18, 2.35, -D / 2 + 0.02], signMat, false, 0.005);
  // Left end wall with tall windows.
  box([0.16, H, D + 0.16], [-W / 2 - 0.08, H / 2, 0], wallMat, true, 0);
  box([0.04, 0.95, D], [-W / 2 + 0.02, 0.475, 0], wainscot, false, 0);
  const glass = std({ color: "#cfe9f4", emissive: "#bfe6f2", emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1 });
  const frame = std({ color: "#202625", roughness: 0.5, metalness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const z = -D / 2 + 1.2 + i * (D - 2.4) / 2;
    box([0.05, 1.7, 1.25], [-W / 2 + 0.01, 1.85, z], frame, false, 0.004);
    box([0.03, 1.6, 1.15], [-W / 2 + 0.03, 1.85, z], glass, false, 0);
  }
  // Entrance frame at the right end of the walkway.
  const doorMat = std({ color: "#1b201f", roughness: 0.45, metalness: 0.5 });
  for (const z of [room.aisle.z0, room.aisle.z1]) box([0.12, 2.3, 0.12], [W / 2 - 0.06, 1.15, z], doorMat, true, 0.01);
  box([0.12, 0.14, aisleW + 0.12], [W / 2 - 0.06, 2.3, aisleZ], doorMat, true, 0.01);
  box([0.02, 0.1, 0.5], [W / 2 - 0.13, 2.3, aisleZ], std({ color: "#1fb37a", emissive: "#1fb37a", emissiveIntensity: 0.8 }), false, 0);
  // Front edge trim.
  box([W + 0.3, 0.06, 0.08], [0, 0.03, D / 2 + 0.02], std({ color: "#c8cdca", roughness: 0.5, metalness: 0.4 }), false, 0.01);

  // Snap grid overlay (shown while arranging).
  const pts: number[] = [];
  for (let c = 0; c <= room.lengthCells; c++) { const x = c * CELL - W / 2; pts.push(x, 0.02, -D / 2, x, 0.02, D / 2); }
  for (let r = 0; r <= room.depthCells; r++) { const z = r * CELL - D / 2; pts.push(-W / 2, 0.02, z, W / 2, 0.02, z); }
  const gridGeo = own(new THREE.BufferGeometry()); gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const grid = new THREE.LineSegments(gridGeo, own(new THREE.LineBasicMaterial({ color: "#7df0bd", transparent: true, opacity: 0.35 })));
  grid.visible = false; group.add(grid);
  const noGo = box([W, 0.006, aisleW], [0, 0.024, aisleZ], own(new THREE.MeshBasicMaterial({ color: "#ff9a6b", transparent: true, opacity: 0.18, depthWrite: false })), false, 0);
  noGo.visible = false; noGo.userData.dynamic = true;
  mergeStatic(group);
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = false; o.receiveShadow = true; } });
  return { group, setEditing(on: boolean) { grid.visible = on; noGo.visible = on; }, dispose() { owned.forEach(o => o.dispose()); } };
}
