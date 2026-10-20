import * as THREE from "three";
import type { GymMachine, GymRoom } from "../demo";
import { CELL } from "../layout";
import { mergeStatic } from "../models/kit";
import { assetPath } from "@/lib/shared/basePath";
import type { Look } from "./looks";
import { mix } from "./gymPalette";

// Look-dev room shell: faceted floor, zone mats, muted track, ribbed walls, brand wall,
// cove/linear lights, windows and cheap baked AO. Same interface as buildRoom().
function canvas(w: number, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** 2 × 2 m tile of triangulated slabs, shaded per facet (reads as low-poly concrete). */
function facetFloor(look: Look) {
  const c = canvas(512), g = c.getContext("2d")!, r = rnd(7), n = 4, s = 512 / n;
  const [a, b, d] = look.room.floor;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s, y = j * s, flip = (i + j) % 2 === 0;
    const tris = flip ? [[[x, y], [x + s, y], [x + s, y + s]], [[x, y], [x + s, y + s], [x, y + s]]] : [[[x, y], [x + s, y], [x, y + s]], [[x + s, y], [x + s, y + s], [x, y + s]]];
    for (const t of tris) {
      const k = r(); g.fillStyle = k < 0.33 ? a : k < 0.66 ? b : d;
      if (look.room.floorKind === "polished") g.fillStyle = k < 0.5 ? a : d;
      g.beginPath(); g.moveTo(t[0][0], t[0][1]); g.lineTo(t[1][0], t[1][1]); g.lineTo(t[2][0], t[2][1]); g.closePath(); g.fill();
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.025 + r() * 0.03})`; g.fillRect(r() * 512, r() * 512, 1.5, 1.5); }
  g.strokeStyle = "rgba(0,0,0,0.10)"; g.lineWidth = 2;
  for (const p of [0, 256, 512]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
  return c;
}
function rubberMat(look: Look) {
  const c = canvas(256), g = c.getContext("2d")!, r = rnd(3);
  g.fillStyle = look.room.zone; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)"; g.fillRect(r() * 256, r() * 256, 1.4, 1.4); }
  g.strokeStyle = look.room.zoneSeam; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253);
  return c;
}
function oak(look: Look) {
  const c = canvas(512), g = c.getContext("2d")!, r = rnd(11), plank = 512 / 10;
  for (let row = 0; row < 10; row++) {
    let x = -r() * 200;
    while (x < 512) {
      const len = 160 + r() * 180, t = r();
      g.fillStyle = t < 0.33 ? look.room.zone : t < 0.66 ? look.room.zoneSeam : "#dcbf98";
      g.fillRect(x, row * plank, len, plank);
      g.fillStyle = "rgba(0,0,0,0.05)";
      for (let k = 0; k < 6; k++) g.fillRect(x, row * plank + r() * plank, len, 1);
      g.fillStyle = "rgba(90,60,30,0.35)"; g.fillRect(x, row * plank, 1.5, plank);
      x += len;
    }
    g.fillStyle = "rgba(90,60,30,0.25)"; g.fillRect(0, row * plank, 512, 1.2);
  }
  return c;
}
function gradient(w: number, h: number, stops: [number, string][], vertical = true) {
  const c = canvas(w, h), g = c.getContext("2d")!;
  const gr = vertical ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, w, h); return c;
}
function brandCanvas(look: Look, onReady: () => void) {
  const c = canvas(1024, 320), g = c.getContext("2d")!;
  const draw = (img?: HTMLImageElement) => {
    g.fillStyle = look.room.brandPanel; g.fillRect(0, 0, 1024, 320);
    if (img) g.drawImage(img, 70, 50, 220 * 564 / 804, 220);
    g.textBaseline = "middle"; g.fillStyle = look.room.brandText;
    g.font = "900 132px 'PingFang SC','Noto Sans CJK SC','Microsoft YaHei',sans-serif"; g.fillText("燃记", 290, 140);
    g.font = "800 46px Arial, Helvetica, sans-serif"; g.fillStyle = "#ff6a1a"; g.fillText("FITLOG", 296, 238);
    g.font = "600 26px Arial, sans-serif"; g.fillStyle = look.room.brandSub; g.fillText("TRAIN · RECORD · REPEAT", 500, 240);
  };
  draw();
  const img = new Image(); img.onload = () => { draw(img); onReady(); }; img.src = assetPath("/gym-assets/brand/ranji-mark.svg") ?? "";
  return c;
}

export function buildLookRoom(room: GymRoom, look: Look) {
  const L = look.room;
  const group = new THREE.Group(); group.name = "场地";
  const W = room.width, D = room.depth, H = 3.1;
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const box = (size: [number, number, number], pos: [number, number, number], material: THREE.Material, cast = false) => {
    const m = new THREE.Mesh(own(new THREE.BoxGeometry(...size)), material); m.position.set(...pos); m.receiveShadow = true; m.castShadow = cast; group.add(m); return m;
  };
  const flat = (o: THREE.MeshStandardMaterialParameters) => own(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, metalness: 0, ...o }));
  const glow = (color: string, intensity: number) => own(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false }));
  const decal = (map: THREE.Texture, opacity: number, additive = false) => own(new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false }));
  const plane = (w: number, h: number, pos: [number, number, number], rot: [number, number, number], material: THREE.Material, order = 1) => {
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), material); m.position.set(...pos); m.rotation.set(...rot); m.renderOrder = order; m.userData.dynamic = true; group.add(m); return m;
  };
  const aisleW = room.aisle.z1 - room.aisle.z0, aisleZ = (room.aisle.z0 + room.aisle.z1) / 2;

  // Diorama plinth with a thin accent line on the front edge.
  const M = 0.45;
  box([W + 2 * M, 0.3, D + M + 0.5], [0, -0.17, 0.02], flat({ color: L.plinth, roughness: 0.7 }));
  const edge = look.id === "v2" ? glow(L.plinthEdge, 1.4) : flat({ color: L.plinthEdge, roughness: 0.6 });
  box([W + 2 * M + 0.01, 0.025, 0.012], [0, -0.05, (D + M + 0.5) / 2 + 0.02 + 0.001], edge);
  // Floor.
  const floorTex = own(tex(facetFloor(look), [W / 2, D / 2]));
  box([W, 0.04, D], [0, -0.02, 0], flat({ map: floorTex, color: "#ffffff", roughness: L.floorKind === "polished" ? 0.45 : 0.92, metalness: 0 }));
  // Zone mats (back + front bands), inset from walls and aisle.
  const zoneTex = own(L.zoneKind === "oak" ? tex(oak(look), [W / 2, 1]) : tex(rubberMat(look), [W, 3]));
  const zoneMat = flat({ map: zoneTex, color: "#ffffff", roughness: L.zoneKind === "oak" ? 0.55 : 0.95 });
  const backD = room.aisle.z0 - (-D / 2) - 0.1, frontD = D / 2 - room.aisle.z1 - 0.1;
  if (L.zoneKind === "oak") zoneTex.repeat.set(W / 2, Math.max(backD, frontD) / 2);
  box([W - 0.3, 0.006, backD], [0.0, 0.003, -D / 2 + 0.1 + backD / 2], zoneMat);
  box([W - 0.3, 0.006, frontD], [0.0, 0.003, D / 2 - 0.1 - frontD / 2], zoneMat);
  // Track: muted surface + thin lines.
  box([W, 0.008, aisleW], [0, 0.004, aisleZ], flat({ color: L.track, roughness: 0.85 }));
  const lineMat = L.trackGlow ? glow(L.trackLine, 1.2) : flat({ color: L.trackLine, roughness: 0.7 });
  for (const z of [room.aisle.z0 + 0.12, room.aisle.z1 - 0.12]) box([W - 0.2, 0.002, 0.025], [0, 0.009, z], lineMat);
  for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 1.5) box([0.45, 0.002, 0.025], [x, 0.009, aisleZ], lineMat);
  if (L.trackGlow) {
    const spill = own(tex(gradient(8, 64, [[0, "rgba(255,106,26,0)"], [0.5, "rgba(255,106,26,0.55)"], [1, "rgba(255,106,26,0)"]])));
    for (const z of [room.aisle.z0 + 0.12, room.aisle.z1 - 0.12]) plane(W - 0.2, 0.32, [0, 0.017, z], [-Math.PI / 2, 0, 0], decal(spill, 0.45, true), 3);
  }

  if (look.glass) glassShell(look.glass);
  else {
  // Walls.
  const wallMat = flat({ color: L.wall, roughness: 0.92 });
  const shadeMat = flat({ color: L.wallShade, roughness: 0.92 });
  const ribMat = flat({ color: L.rib, roughness: 0.9 });
  const baseMat = flat({ color: L.baseboard, roughness: 0.7 });
  const capMat = flat({ color: L.cap, roughness: 0.7 });
  box([W + 0.24, H, 0.12], [0, H / 2, -D / 2 - 0.06], wallMat, true);
  box([0.12, H, D + 0.12], [-W / 2 - 0.06, H / 2, -0.0], wallMat, true);
  // Lower wall band (darker) and baseboard.
  box([W, 1.05, 0.02], [0, 0.525, -D / 2 + 0.01], shadeMat);
  box([0.02, 1.05, D], [-W / 2 + 0.01, 0.525, 0], shadeMat);
  box([W, 0.12, 0.035], [0, 0.06, -D / 2 + 0.0175], baseMat);
  box([0.035, 0.12, D], [-W / 2 + 0.0175, 0.06, 0], baseMat);
  // Top caps (the cut edge of the diorama).
  box([W + 0.28, 0.07, 0.16], [0, H + 0.035, -D / 2 - 0.06], capMat);
  box([0.16, 0.07, D + 0.16], [-W / 2 - 0.06, H + 0.035, 0], capMat);
  box([0.16, H, 0.16], [-W / 2 - 0.06, H / 2, D / 2 + 0.02], capMat);
  // Vertical ribs on the back wall (skipping brand + mirror zones).
  const brandX = -W * 0.2, brandW = 3.4, mirrorX = W * 0.2, mirrorW = Math.min(W * 0.3, 5);
  const free = (x: number) => Math.abs(x - brandX) > brandW / 2 + 0.25 && (!L.mirror || Math.abs(x - mirrorX) > mirrorW / 2 + 0.25);
  for (let x = -W / 2 + 0.6; x < W / 2 - 0.2; x += 0.6) if (free(x)) box([0.05, H - 0.2, 0.035], [x, 0.12 + (H - 0.2) / 2, -D / 2 + 0.017], ribMat);
  // Brand wall.
  const brandPanel = flat({ color: L.brandPanel, roughness: 0.8 });
  box([brandW + 0.3, H - 0.12, 0.05], [brandX, 0.12 + (H - 0.12) / 2, -D / 2 + 0.025], brandPanel);
  let brandTex: THREE.CanvasTexture;
  const brandCanvasEl = brandCanvas(look, () => { if (brandTex) brandTex.needsUpdate = true; });
  brandTex = own(tex(brandCanvasEl));
  const sign = box([brandW - 0.2, (brandW - 0.2) * 320 / 1024, 0.01], [brandX, 2.48, -D / 2 + 0.056], own(new THREE.MeshStandardMaterial({ map: brandTex, roughness: 0.8, emissive: "#ffffff", emissiveMap: brandTex, emissiveIntensity: look.id === "v2" ? 0.35 : 0.08 })));
  sign.userData.dynamic = true;
  // Mirror / glass.
  if (L.mirror) {
    const mirror = own(new THREE.MeshPhysicalMaterial({ color: look.id === "v2" ? "#3a4048" : "#c9cfd2", metalness: 1, roughness: 0.08, envMapIntensity: look.id === "v2" ? 0.8 : 1.0 }));
    box([mirrorW, 1.45, 0.02], [mirrorX, 1.75, -D / 2 + 0.025], mirror);
    box([mirrorW + 0.08, 0.04, 0.04], [mirrorX, 1.02, -D / 2 + 0.03], baseMat);
    box([mirrorW + 0.08, 0.04, 0.04], [mirrorX, 2.48, -D / 2 + 0.03], baseMat);
  }
  // Cove light at the top of the back wall with a soft wash below it.
  box([W, 0.04, 0.05], [0, H - 0.1, -D / 2 + 0.04], glow(L.strip, L.stripIntensity));
  if (L.washOpacity > 0) {
    const washTex = own(tex(gradient(8, 128, [[0, L.wash], [1, "rgba(0,0,0,0)"]])));
    washTex.colorSpace = THREE.SRGBColorSpace;
    plane(W, 1.4, [0, H - 0.8, -D / 2 + 0.06], [0, 0, 0], decal(washTex, L.washOpacity, true), 2);
  }
  // Ceiling beams cantilevered from the back wall + suspended linear light (cut-away ceiling).
  if (L.beams) {
    const beamMat = flat({ color: look.id === "v2" ? "#0f1012" : L.wood, roughness: 0.75 });
    for (let x = -W / 2 + 1.5; x < W / 2; x += 3) if (Math.abs(x - brandX) > brandW / 2 + 0.2) box([0.08, 0.12, 0.75], [x, H - 0.02, -D / 2 + 0.375], beamMat, false);
    box([W, 0.06, 0.08], [0, H - 0.05, -D / 2 + 0.75], beamMat, false);
    box([W - 0.4, 0.02, 0.05], [0, H - 0.09, -D / 2 + 0.75], glow(L.strip, L.stripIntensity));
  }
  // Left wall: windows or slats.
  if (L.windows !== "none") {
    const frame = flat({ color: L.windows === "tall" ? "#3b3e44" : L.baseboard, roughness: 0.6 });
    const pane = glow(L.windowGlow, 1.0);
    const n = L.windows === "tall" ? 1 : 3;
    const spanZ = L.windows === "tall" ? D - 1.2 : 1.1;
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0.1 : -D / 2 + 1.3 + i * (D - 2.6) / 2;
      const y0 = L.windows === "tall" ? 0.35 : 1.0, y1 = H - 0.35;
      box([0.03, y1 - y0, spanZ], [-W / 2 + 0.03, (y0 + y1) / 2, z], pane);
      for (const zz of [z - spanZ / 2, z + spanZ / 2]) box([0.06, y1 - y0 + 0.06, 0.06], [-W / 2 + 0.05, (y0 + y1) / 2, zz], frame);
      for (const yy of [y0, y1]) box([0.06, 0.06, spanZ + 0.06], [-W / 2 + 0.05, yy, z], frame);
      if (L.windows === "tall") for (let k = 1; k < 6; k++) box([0.05, y1 - y0, 0.04], [-W / 2 + 0.05, (y0 + y1) / 2, z - spanZ / 2 + k * spanZ / 6], frame);
    }
    if (L.windows === "tall") {
      // Fake sun patches on the floor coming through the window wall.
      const c = canvas(512, 256), g = c.getContext("2d")!;
      const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "rgba(255,240,215,0.85)"); gr.addColorStop(1, "rgba(255,240,215,0)");
      g.fillStyle = gr;
      for (let k = 0; k < 6; k++) { const y = 8 + k * 41; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + 60); g.lineTo(512, y + 92); g.lineTo(0, y + 34); g.closePath(); g.fill(); }
      plane(4.2, D - 1.0, [-W / 2 + 2.1, 0.022, 0.1], [-Math.PI / 2, 0, 0], decal(own(tex(c)), 0.24, true), 2);
    }
  }
  if (L.slats) {
    const slat = flat({ color: L.wood, roughness: 0.8 });
    for (let z = -D / 2 + 0.3; z < D / 2 - 0.2; z += 0.18) box([0.04, H - 0.4, 0.09], [-W / 2 + 0.04, 0.2 + (H - 0.4) / 2, z], slat);
  }
  }
  // Floor accent strip along the back baseboard (night look).
  if (L.accentFloor) box([W, 0.012, 0.02], [0, 0.125, -D / 2 + 0.04], glow("#ff6a1a", 1.6));
  // Entrance portal at the right end of the walkway.
  const portal = flat({ color: L.baseboard, roughness: 0.6 });
  for (const z of [room.aisle.z0, room.aisle.z1]) box([0.12, 2.4, 0.12], [W / 2 - 0.06, 1.2, z], portal, true);
  box([0.12, 0.14, aisleW + 0.12], [W / 2 - 0.06, 2.4, aisleZ], portal, true);
  box([0.02, 0.05, aisleW * 0.6], [W / 2 - 0.13, 2.33, aisleZ], glow("#ff6a1a", 1.3));
  // Baked contact AO along the wall/floor seams and in the corner.
  const aoTex = own(tex(gradient(8, 128, [[0, "rgba(0,0,0,0.55)"], [0.35, "rgba(0,0,0,0.18)"], [1, "rgba(0,0,0,0)"]])));
  const ao = decal(aoTex, look.glass ? 0.22 : look.id === "v2" ? 0.6 : 0.45);
  plane(W, 0.9, [0, 0.03, -D / 2 + 0.45], [-Math.PI / 2, 0, 0], ao, 2);
  plane(D, 0.9, [-W / 2 + 0.45, 0.031, 0], [-Math.PI / 2, 0, -Math.PI / 2], ao, 2);
  const aoV = own(tex(gradient(128, 8, [[0, "rgba(0,0,0,0.35)"], [1, "rgba(0,0,0,0)"]], false)));
  if (!look.glass) plane(0.6, H, [-W / 2 + 0.3 + 0.001, H / 2, -D / 2 + 0.04], [0, 0, 0], decal(aoV, 0.6), 2);


  /** Glass shell: clear panes on slim bright frames, frosted lower band, etched brand glass, caustic light on the floor. */
  function glassShell(G: NonNullable<Look["glass"]>) {
    const compact = Math.min(window.innerWidth, window.innerHeight) < 600;
    // Tinted glass (V5): real transmission with attenuation colour on desktop; tinted alpha on phones.
    const clear = G.attenuation && !compact
      ? own(new THREE.MeshPhysicalMaterial({ color: G.tint, transmission: 1, thickness: 0.2, ior: 1.5, attenuationColor: new THREE.Color(G.attenuation), attenuationDistance: 2.2, roughness: G.roughness, metalness: 0, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1 }))
      : own(new THREE.MeshPhysicalMaterial({ color: G.attenuation ? mix(G.tint, G.attenuation, 0.35) : G.tint, transparent: true, opacity: G.attenuation ? G.opacity + 0.14 : G.opacity, roughness: G.roughness, metalness: 0, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide }));
    // Frosted panes use real transmission on desktop (one extra pass); phones fall back to plain alpha.
    const frost = own(compact
      ? new THREE.MeshPhysicalMaterial({ color: G.frost, transparent: true, opacity: G.dark ? 0.6 : 0.55, roughness: 0.5, envMapIntensity: 0.8, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ color: G.frost, transmission: 1, thickness: G.attenuation ? 0.3 : 0.04, ior: 1.4, roughness: 0.42, metalness: 0, envMapIntensity: 0.8, ...(G.attenuation ? { attenuationColor: new THREE.Color(G.attenuation), attenuationDistance: 1.2 } : {}) }));
    const edgeMat = glow(G.edge, G.edgeGlow);
    const rail = flat({ color: G.dark ? "#14171a" : "#d4dbe1", roughness: 0.35, metalness: 0.6 });
    const pane = (len: number, along: "x" | "z", at: [number, number, number], h: number, mat: THREE.Material) => {
      const m = box(along === "x" ? [len, h, 0.02] : [0.02, h, len], at, mat); m.renderOrder = 4; m.receiveShadow = false; return m;
    };
    const wallRun = (along: "x" | "z", len: number, fixed: number) => {
      const n = Math.max(1, Math.round(len / 1.5)), w = len / n;
      const pos = (t: number, y: number): [number, number, number] => along === "x" ? [t, y, fixed] : [fixed, y, t];
      for (let i = 0; i < n; i++) {
        const c = -len / 2 + w * (i + 0.5);
        pane(w - 0.03, along, pos(c, 0.12 + 0.45), 0.9, frost);
        pane(w - 0.03, along, pos(c, 1.02 + (H - 1.02) / 2), H - 1.02, clear);
      }
      for (let i = 0; i <= n; i++) { const t = -len / 2 + w * i; box(along === "x" ? [0.025, H, 0.04] : [0.04, H, 0.025], pos(t, H / 2), edgeMat); }
      box(along === "x" ? [len, 0.025, 0.04] : [0.04, 0.025, len], pos(0, H), edgeMat);
      box(along === "x" ? [len, 0.02, 0.035] : [0.035, 0.02, len], pos(0, 1.02), edgeMat);
      box(along === "x" ? [len, 0.12, 0.05] : [0.05, 0.12, len], pos(0, 0.06), rail);
    };
    wallRun("x", W, -D / 2);
    wallRun("z", D, -W / 2);
    // Low glass balustrade along the open front edge of the plinth.
    pane(W, "x", [0, 0.2, D / 2 + 0.12], 0.4, clear);
    box([W, 0.02, 0.03], [0, 0.41, D / 2 + 0.12], edgeMat);
    // Etched glass brand panel floating in front of the back wall.
    const brandX = -W * 0.2, bw = 3.2, bh = bw * 320 / 1024;
    pane(bw + 0.2, "x", [brandX, 2.42, -D / 2 + 0.18], bh + 0.2, frost);
    for (const dx of [-(bw / 2 + 0.1), bw / 2 + 0.1]) box([0.02, bh + 0.2, 0.02], [brandX + dx, 2.42, -D / 2 + 0.19], edgeMat);
    for (const dx of [-bw / 2, bw / 2]) box([0.015, 0.015, 0.17], [brandX + dx, 2.42 + bh / 2, -D / 2 + 0.09], rail);
    const etchCanvas = canvas(1024, 320), eg = etchCanvas.getContext("2d")!;
    let etchTex: THREE.CanvasTexture | null = null;
    const drawEtch = (img?: HTMLImageElement) => {
      eg.clearRect(0, 0, 1024, 320);
      if (img) { eg.globalAlpha = 0.95; eg.drawImage(img, 70, 50, 220 * 564 / 804, 220); eg.globalAlpha = 1; }
      eg.textBaseline = "middle"; eg.fillStyle = G.etch;
      eg.font = "900 132px 'PingFang SC','Noto Sans CJK SC','Microsoft YaHei',sans-serif"; eg.fillText("燃记", 290, 140);
      eg.font = "800 46px Arial, Helvetica, sans-serif"; eg.fillStyle = "#ff6a1a"; eg.fillText("FITLOG", 296, 238);
      eg.font = "600 26px Arial, sans-serif"; eg.fillStyle = G.etch; eg.fillText("TRAIN · RECORD · REPEAT", 500, 240);
      if (etchTex) etchTex.needsUpdate = true;
    };
    drawEtch();
    etchTex = own(tex(etchCanvas));
    const logo = new Image(); logo.onload = () => drawEtch(logo); logo.src = assetPath("/gym-assets/brand/ranji-mark.svg") ?? "";
    plane(bw, bh, [brandX, 2.42, -D / 2 + 0.195], [0, 0, 0], own(new THREE.MeshBasicMaterial({ map: etchTex, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1, 1, 1).multiplyScalar(G.dark ? 1.1 : 0.85) })), 6);
    // Caustic-like light ripples on the floor near the glass walls.
    const cc = canvas(512, 256), cg = cc.getContext("2d")!, r = rnd(5);
    cg.strokeStyle = G.caustic; cg.lineCap = "round"; cg.shadowColor = G.caustic; cg.shadowBlur = 16;
    for (let k = 0; k < 34; k++) {
      const x = r() * 512, y = r() * 256, len = 20 + r() * 50, a = r() * Math.PI;
      cg.lineWidth = 3 + r() * 5; cg.beginPath(); cg.moveTo(x, y);
      cg.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 30, y + Math.sin(a) * len * 0.5 + (r() - 0.5) * 30, x + Math.cos(a) * len, y + Math.sin(a) * len); cg.stroke();
    }
    const fade = cg.createLinearGradient(0, 0, 0, 256); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)");
    cg.globalCompositeOperation = "destination-out"; cg.fillStyle = fade; cg.fillRect(0, 0, 512, 256);
    const caustic = decal(own(tex(cc, [Math.max(1, Math.round(W / 6)), 1])), G.dark ? 0.32 : 0.3, true);
    plane(W - 0.4, 1.4, [0, 0.025, -D / 2 + 0.75], [-Math.PI / 2, 0, 0], caustic, 3);
    plane(D - 0.4, 1.4, [-W / 2 + 0.75, 0.026, 0], [-Math.PI / 2, 0, -Math.PI / 2], caustic, 3);
  }

  // Snap grid overlay (editing).
  const pts: number[] = [];
  for (let c = 0; c <= room.lengthCells; c++) { const x = c * CELL - W / 2; pts.push(x, 0.03, -D / 2, x, 0.03, D / 2); }
  for (let r = 0; r <= room.depthCells; r++) { const z = r * CELL - D / 2; pts.push(-W / 2, 0.03, z, W / 2, 0.03, z); }
  const gridGeo = own(new THREE.BufferGeometry()); gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const grid = new THREE.LineSegments(gridGeo, own(new THREE.LineBasicMaterial({ color: "#ff6a1a", transparent: true, opacity: 0.35 })));
  grid.visible = false; grid.userData.dynamic = true; group.add(grid);
  const noGo = box([W, 0.006, aisleW], [0, 0.03, aisleZ], own(new THREE.MeshBasicMaterial({ color: "#ff9a6b", transparent: true, opacity: 0.18, depthWrite: false })));
  noGo.visible = false; noGo.userData.dynamic = true;
  mergeStatic(group);
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.receiveShadow = !(o.material as THREE.Material).transparent; } });
  return { group, setEditing(on: boolean) { grid.visible = on; noGo.visible = on; }, dispose() { owned.forEach(o => o.dispose()); } };
}

/** Low-poly décor (plants, water station, benches, plyo boxes) in the 0.5 m wall strips that layouts keep free. */
export function buildProps(room: GymRoom, machines: readonly GymMachine[], look: Look) {
  const L = look.room, W = room.width, D = room.depth;
  const group = new THREE.Group(); group.name = "装饰";
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => own(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra }));
  const pot = flat(L.pot), leafA = flat(L.leaf[0]), leafB = flat(L.leaf[1]), wood = flat(L.wood, { roughness: 0.7 });
  const charcoal = flat("#3b3e44"), ember = flat("#ff6a1a", { roughness: 0.6 }), water = flat("#bfe3f0", { roughness: 0.2, transparent: true, opacity: 0.85 });
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], parent: THREE.Object3D = group, scale?: [number, number, number]) => {
    const m = new THREE.Mesh(own(geo), mat); m.position.set(...pos); if (scale) m.scale.set(...scale); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const plant = (x: number, z: number, h = 1.1) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.38, 6), pot, [0, 0.19, 0], g);
    mesh(new THREE.IcosahedronGeometry(0.28, 0), leafA, [0, 0.38 + h * 0.35, 0], g, [1, 1.25, 1]);
    mesh(new THREE.IcosahedronGeometry(0.2, 0), leafB, [0.1, 0.38 + h * 0.62, 0.05], g, [1, 1.2, 1]);
    mesh(new THREE.IcosahedronGeometry(0.15, 0), leafA, [-0.08, 0.38 + h * 0.82, -0.04], g);
  };
  const cooler = (x: number, z: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    mesh(new THREE.BoxGeometry(0.36, 0.95, 0.34), charcoal, [0, 0.475, 0], g);
    mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), ember, [0, 0.72, 0.18], g);
    mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 7), water, [0, 1.15, 0], g);
  };
  const bench = (x: number, z: number, len = 1.4) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    mesh(new THREE.BoxGeometry(len, 0.07, 0.36), wood, [0, 0.43, 0], g);
    for (const dx of [-len / 2 + 0.12, len / 2 - 0.12]) mesh(new THREE.BoxGeometry(0.06, 0.4, 0.3), charcoal, [dx, 0.2, 0], g);
  };
  const plyo = (x: number, z: number) => {
    mesh(new THREE.BoxGeometry(0.5, 0.45, 0.4), wood, [x, 0.225, z]);
    mesh(new THREE.BoxGeometry(0.42, 0.3, 0.34), wood, [x + 0.05, 0.6, z], group).rotation.y = 0.18;
  };
  // Occupied x-intervals per band (machines are ≥ 0.5 m from walls, so the strip itself is free; prefer gaps for tall props).
  const occ = (back: boolean) => machines.filter(m => back ? m.z < room.aisle.z0 : m.z > room.aisle.z1).map(m => [m.x - (m.rot % 2 ? m.footprint.d : m.footprint.w) / 2, m.x + (m.rot % 2 ? m.footprint.d : m.footprint.w) / 2] as const);
  const gaps = (back: boolean, minW: number) => {
    const iv = [...occ(back)].sort((a, b) => a[0] - b[0]); const out: number[] = []; let cur = -W / 2 + 0.2;
    for (const [a, b] of iv) { if (a - cur >= minW) out.push((cur + a) / 2); cur = Math.max(cur, b); }
    if (W / 2 - 0.2 - cur >= minW) out.push((cur + W / 2 - 0.2) / 2);
    return out;
  };
  const backZ = -D / 2 + 0.26, frontZ = D / 2 - 0.25;
  const bg = gaps(true, 0.45);
  bg.forEach((x, i) => { if (i % 2 === 0) plant(x, backZ, 1.2); else cooler(x, backZ); });
  plant(-W / 2 + 0.28, backZ, 1.3);
  const fg = gaps(false, 0.6);
  fg.forEach((x, i) => { if (i % 3 === 0) plant(x, frontZ, 0.6); else if (i % 3 === 1) plyo(x, frontZ - 0.02); else bench(x, frontZ, 1.0); });
  // Plinth corners outside the room.
  plant(W / 2 + 0.25, -D / 2 + 0.3, 1.0);
  mergeStatic(group);
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, dispose() { group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); owned.forEach(o => o.dispose()); } };
}
