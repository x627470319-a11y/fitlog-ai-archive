import * as THREE from "three";
import type { BuiltModel, ModelKit } from "./kit";

// Commercial treadmill: deck with scrolling belt, side rails, motor hood, uprights, console and handrails.
export function buildModel(k: ModelKit): BuiltModel {
  const g = new THREE.Group(), { m } = k;
  const c = document.createElement("canvas"); c.width = 32; c.height = 128;
  const ctx = c.getContext("2d")!; ctx.fillStyle = "#1a1d1c"; ctx.fillRect(0, 0, 32, 128);
  ctx.fillStyle = "#2a2f2d"; for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 32, 2);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 6);
  const beltMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  k.box(g, [0.86, 0.16, 1.82], [0, 0.11, 0.06], m.graphite, 0.03);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 1.55), beltMat); belt.userData.dynamic = true; belt.position.set(0, 0.215, 0.12); belt.receiveShadow = true; g.add(belt);
  for (const s of [-1, 1]) {
    k.box(g, [0.13, 0.03, 1.6], [s * 0.36, 0.205, 0.1], m.plastic, 0.01);
    k.box(g, [0.1, 0.006, 1.5], [s * 0.36, 0.222, 0.1], m.rubber, 0.002);
    k.cyl(g, 0.05, 0.025, [s * 0.34, 0.05, 0.92], "x", m.rubber, 16);
  }
  k.cyl(g, 0.05, 0.84, [0, 0.1, 0.94], "x", m.plastic, 20);
  // Motor hood with green inset.
  k.box(g, [0.86, 0.26, 0.34], [0, 0.17, -0.76], m.plastic, 0.06);
  k.box(g, [0.5, 0.012, 0.14], [0, 0.305, -0.74], m.accent, 0.004);
  for (const s of [-1, 1]) {
    k.beam(g, [s * 0.38, 0.25, -0.8], [s * 0.36, 1.25, -0.86], 0.07, m.frame);
    k.tube(g, [s * 0.36, 1.08, -0.82], [s * 0.36, 1.08, -0.3], 0.02, m.chrome);
    k.tube(g, [s * 0.36, 1.08, -0.3], [s * 0.36, 1.0, -0.26], 0.02, m.chrome);
  }
  const console_ = k.group(g, [0, 1.33, -0.86]); console_.rotation.x = -0.45;
  k.box(console_, [0.8, 0.3, 0.1], [0, 0, 0], m.plastic, 0.03);
  k.box(console_, [0.42, 0.2, 0.012], [0, 0.01, 0.052], m.screen, 0.004);
  for (const x of [-0.31, 0.31]) k.box(console_, [0.1, 0.18, 0.012], [x, 0.0, 0.052], m.graphite, 0.004);
  k.box(console_, [0.7, 0.04, 0.12], [0, -0.17, 0.02], m.frame, 0.015);
  return { group: g, realScale: true, animate(a) { if (a.active) tex.offset.y = (a.time * 2.2) % 1; } };
}
