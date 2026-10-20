// 3D gym looks. Default is V4b 「烟熏玻璃」; dev toggle ?look=current|v1|v2|v3|v4|v4b|v5.
// A look only changes lighting, room shell, props, labels and halo; equipment geometry is shared.
export type LookId = "current" | "v1" | "v2" | "v3" | "v4" | "v4b" | "v5";
import { APP_PALETTES, gymTokens, mix, readPaletteFromDom, type AppPaletteTokens } from "./gymPalette";
export type Look = {
  id: Exclude<LookId, "current">; name: string;
  /** Theme-driven extras (V5). */
  equip?: Record<string, string>; pill?: Record<string, string>;
  /** Scene background (flat) and fog colour. */
  bg: string; fogDensity: number;
  exposure: number; envIntensity: number;
  hemi: { sky: string; ground: string; intensity: number };
  key: { color: string; intensity: number; dir: [number, number, number]; spread: number };
  fill: { color: string; intensity: number; dir: [number, number, number] };
  rim?: { color: string; intensity: number; dir: [number, number, number] };
  fov: number;
  coach: { shirt: string; shirtDark: string; sole: string; shorts: string };
  halo: string;
  /** Glass looks: walls become glass panes, equipment guards/plates turn frosted acrylic. */
  glass?: { tint: string; opacity: number; roughness: number; frost: string; edge: string; edgeGlow: number; sky: [string, string, string]; caustic: string; etch: string; dark: boolean; attenuation?: string };
  room: {
    plinth: string; plinthEdge: string;
    floor: [string, string, string]; floorKind: "concrete" | "polished";
    zone: string; zoneSeam: string; zoneKind: "rubber" | "oak";
    track: string; trackLine: string; trackGlow: boolean;
    wall: string; wallShade: string; rib: string; baseboard: string; cap: string;
    brandPanel: string; brandText: string; brandSub: string;
    strip: string; stripIntensity: number;
    windows: "slim" | "tall" | "none"; windowGlow: string;
    mirror: boolean; beams: boolean; slats: boolean; wash: string; washOpacity: number;
    accentFloor: boolean;
    wood: string; pot: string; leaf: [string, string];
  };
};

const ember = "#ff6a1a";
export const LOOKS: Record<Exclude<Look["id"], "v5">, Look> = {
  v1: {
    id: "v1", name: "暖灰精品",
    bg: "#e9e4dd", fogDensity: 0.012, exposure: 1.0, envIntensity: 0.35,
    hemi: { sky: "#fff6ea", ground: "#8a7f74", intensity: 0.9 },
    key: { color: "#fff0dc", intensity: 2.4, dir: [-0.45, 1, 0.55], spread: 1.15 },
    fill: { color: "#dfe6f0", intensity: 0.45, dir: [0.8, 0.5, 0.6] },
    fov: 22,
    coach: { shirt: "#3b3e44", shirtDark: "#2a2c31", sole: ember, shorts: "#24262a" },
    halo: ember,
    room: {
      plinth: "#4a4540", plinthEdge: ember,
      floor: ["#cfc8bf", "#c7c0b6", "#d6cfc6"], floorKind: "concrete",
      zone: "#55524f", zoneSeam: "#4a4744", zoneKind: "rubber",
      track: "#96705f", trackLine: "#efe4d6", trackGlow: false,
      wall: "#e7e1d8", wallShade: "#ddd5ca", rib: "#d3cabe", baseboard: "#3e3b38", cap: "#3e3b38",
      brandPanel: "#3b3e44", brandText: "#f5efe6", brandSub: "#b9b0a5",
      strip: "#ffe2b8", stripIntensity: 1.6,
      windows: "slim", windowGlow: "#f6efe2",
      mirror: true, beams: true, slats: false, wash: "#ffcf96", washOpacity: 0.22,
      accentFloor: false,
      wood: "#b98a5e", pot: "#e9e2d7", leaf: ["#6f8a5a", "#5b7449"],
    },
  },
  v2: {
    id: "v2", name: "暗夜工业",
    bg: "#16171a", fogDensity: 0.018, exposure: 1.3, envIntensity: 0.3,
    hemi: { sky: "#aab4c4", ground: "#1d1e22", intensity: 0.6 },
    key: { color: "#e8eefc", intensity: 1.9, dir: [-0.25, 1, 0.35], spread: 1.1 },
    fill: { color: "#ffb27a", intensity: 0.35, dir: [0.9, 0.35, 0.4] },
    rim: { color: "#ff8a3d", intensity: 1.3, dir: [0.1, 0.6, -1] },
    fov: 22,
    coach: { shirt: "#ff6a1a", shirtDark: "#c94a0c", sole: "#f2f2f2", shorts: "#1c1d21" },
    halo: ember,
    room: {
      plinth: "#0d0e10", plinthEdge: ember,
      floor: ["#45464a", "#3e3f43", "#4b4c50"], floorKind: "concrete",
      zone: "#232427", zoneSeam: "#1b1c1f", zoneKind: "rubber",
      track: "#2a2b2f", trackLine: ember, trackGlow: true,
      wall: "#2b2c30", wallShade: "#26272b", rib: "#202125", baseboard: "#121316", cap: "#121316",
      brandPanel: "#111214", brandText: "#f5f5f5", brandSub: "#8c8f96",
      strip: "#fff4e6", stripIntensity: 2.4,
      windows: "none", windowGlow: "#000000",
      mirror: true, beams: true, slats: true, wash: "#ff7a2a", washOpacity: 0.28,
      accentFloor: true,
      wood: "#5a4636", pot: "#1c1d21", leaf: ["#4f6b4a", "#3e5539"],
    },
  },
  v3: {
    id: "v3", name: "明亮展厅",
    bg: "#f3f1ee", fogDensity: 0.008, exposure: 1.0, envIntensity: 0.5,
    hemi: { sky: "#ffffff", ground: "#b9b2a8", intensity: 1.0 },
    key: { color: "#fff4e4", intensity: 2.6, dir: [-1, 0.62, 0.32], spread: 1.45 },
    fill: { color: "#e6eef8", intensity: 0.55, dir: [0.7, 0.6, 0.8] },
    fov: 22,
    coach: { shirt: "#ff6a1a", shirtDark: "#d9520f", sole: "#ffffff", shorts: "#3b3e44" },
    halo: ember,
    room: {
      plinth: "#e3ded7", plinthEdge: "#cfc8be",
      floor: ["#ecebe8", "#e6e4e0", "#f1f0ed"], floorKind: "polished",
      zone: "#d4b48c", zoneSeam: "#c4a27a", zoneKind: "oak",
      track: "#dedad4", trackLine: "#bdb5aa", trackGlow: false,
      wall: "#fbfaf8", wallShade: "#f1efeb", rib: "#ecebe7", baseboard: "#d4b48c", cap: "#e1ddd7",
      brandPanel: "#d4b48c", brandText: "#3b3e44", brandSub: "#6f6a63",
      strip: "#ffffff", stripIntensity: 1.2,
      windows: "tall", windowGlow: "#fffaf0",
      mirror: false, beams: false, slats: false, wash: "#fff3dc", washOpacity: 0.0,
      accentFloor: false,
      wood: "#d4b48c", pot: "#ffffff", leaf: ["#7a9a62", "#5f7f4c"],
    },
  },
  v4: {
    id: "v4", name: "通透玻璃",
    bg: "#e8eef3", fogDensity: 0.01, exposure: 1.05, envIntensity: 0.9,
    hemi: { sky: "#ffffff", ground: "#c9d2da", intensity: 1.0 },
    key: { color: "#fff7ec", intensity: 2.3, dir: [-0.6, 1, 0.45], spread: 1.25 },
    fill: { color: "#dbe8f5", intensity: 0.6, dir: [0.8, 0.5, 0.7] },
    fov: 22,
    coach: { shirt: "#ff6a1a", shirtDark: "#d9520f", sole: "#ffffff", shorts: "#3b3e44" },
    halo: ember,
    glass: { tint: "#eaf3f8", opacity: 0.22, roughness: 0.05, frost: "#f4f8fb", edge: "#ffffff", edgeGlow: 1.25, sky: ["#cfe3f1", "#eef3f6", "#f7f3ee"], caustic: "rgba(255,255,255,0.55)", etch: "rgba(60,66,74,0.9)", dark: false },
    room: {
      plinth: "#f4f6f8", plinthEdge: "#d6dde3",
      floor: ["#eef1f4", "#e7ebef", "#f3f5f7"], floorKind: "polished",
      zone: "#d3d9df", zoneSeam: "#c6cdd4", zoneKind: "rubber",
      track: "#e9edf0", trackLine: "#ff8a4a", trackGlow: false,
      wall: "#ffffff", wallShade: "#f1f4f6", rib: "#e9edf0", baseboard: "#c9d1d8", cap: "#ffffff",
      brandPanel: "#ffffff", brandText: "#3b3e44", brandSub: "#8a929a",
      strip: "#ffffff", stripIntensity: 1.3,
      windows: "none", windowGlow: "#ffffff",
      mirror: false, beams: false, slats: false, wash: "#ffffff", washOpacity: 0,
      accentFloor: false,
      wood: "#d9c3a5", pot: "#ffffff", leaf: ["#7fa36a", "#628a52"],
    },
  },
  v4b: {
    id: "v4b", name: "烟熏玻璃",
    bg: "#1b2026", fogDensity: 0.016, exposure: 1.25, envIntensity: 0.8,
    hemi: { sky: "#b8c6d6", ground: "#1e2329", intensity: 0.7 },
    key: { color: "#f1f4ff", intensity: 1.9, dir: [-0.4, 1, 0.45], spread: 1.2 },
    fill: { color: "#ffb27a", intensity: 0.35, dir: [0.9, 0.35, 0.4] },
    rim: { color: "#ff8a3d", intensity: 1.0, dir: [0.1, 0.6, -1] },
    fov: 22,
    coach: { shirt: "#ff6a1a", shirtDark: "#c94a0c", sole: "#f2f2f2", shorts: "#1c1d21" },
    halo: ember,
    glass: { tint: "#55606c", opacity: 0.38, roughness: 0.08, frost: "#3a424c", edge: "#ffb27a", edgeGlow: 0.75, sky: ["#0f1418", "#1d252d", "#2b2a2c"], caustic: "rgba(255,170,110,0.35)", etch: "rgba(255,255,255,0.8)", dark: true },
    room: {
      plinth: "#101316", plinthEdge: ember,
      floor: ["#2c3136", "#272b30", "#30353a"], floorKind: "polished",
      zone: "#22262b", zoneSeam: "#1a1d21", zoneKind: "rubber",
      track: "#2a2f34", trackLine: ember, trackGlow: true,
      wall: "#2a2f34", wallShade: "#24282d", rib: "#1e2226", baseboard: "#14171a", cap: "#14171a",
      brandPanel: "#14171a", brandText: "#f5f5f5", brandSub: "#8c8f96",
      strip: "#fff4e6", stripIntensity: 1.8,
      windows: "none", windowGlow: "#000000",
      mirror: false, beams: false, slats: false, wash: "#ff7a2a", washOpacity: 0,
      accentFloor: true,
      wood: "#5a4636", pot: "#1c1d21", leaf: ["#4f6b4a", "#3e5539"],
    },
  },
};

/** V5 「彩色玻璃」: tinted glass derived from the app palette. */
export function makeColorGlass(p: AppPaletteTokens, palId = "custom"): Look {
  const t = gymTokens(p);
  return {
    id: "v5", name: `彩色玻璃 · ${palId}`,
    bg: t.sky[2], fogDensity: t.dark ? 0.016 : 0.01, exposure: t.dark ? 1.2 : 0.92, envIntensity: t.dark ? 0.8 : 0.85,
    hemi: { sky: "#ffffff", ground: t.dark ? "#1d1e22" : p.f3, intensity: t.dark ? 0.7 : 0.95 },
    key: { color: "#fff6ea", intensity: t.dark ? 1.9 : 2.1, dir: [-0.6, 1, 0.45], spread: 1.25 },
    fill: { color: mix(p.accent, "#ffffff", 0.6), intensity: 0.5, dir: [0.8, 0.5, 0.7] },
    rim: t.dark ? { color: p.accent, intensity: 1.0, dir: [0.1, 0.6, -1] } : undefined,
    fov: 22,
    coach: { shirt: t.coach, shirtDark: mix(t.coach, "#000000", 0.2), sole: "#ffffff", shorts: t.frame },
    halo: p.accent,
    equip: { frame: t.frame, graphite: t.frameDark, rubber: t.frameDark, pad: t.pad, accent: t.cap, orange: t.cap },
    pill: t.pill,
    glass: { tint: t.glassTint, attenuation: t.glassAttenuation, opacity: t.dark ? 0.4 : 0.26, roughness: 0.04, frost: t.glassFrost, edge: t.glassEdge, edgeGlow: t.dark ? 0.55 : 1.05, sky: t.sky, caustic: t.caustic, etch: t.etch, dark: t.dark },
    room: {
      plinth: t.plinth, plinthEdge: t.plinthEdge,
      floor: t.floor, floorKind: "polished",
      zone: t.zone, zoneSeam: t.zoneSeam, zoneKind: "rubber",
      track: t.track, trackLine: t.trackLine, trackGlow: t.dark,
      wall: "#ffffff", wallShade: "#ffffff", rib: "#ffffff", baseboard: t.frame, cap: "#ffffff",
      brandPanel: "#ffffff", brandText: p.text, brandSub: p.muted,
      strip: "#ffffff", stripIntensity: 1.2,
      windows: "none", windowGlow: "#ffffff",
      mirror: false, beams: false, slats: false, wash: "#ffffff", washOpacity: 0,
      accentFloor: t.dark,
      wood: "#d9c3a5", pot: t.dark ? p.card : "#ffffff", leaf: ["#7fa36a", "#628a52"],
    },
  };
}
export const DEFAULT_LOOK: Look = LOOKS.v4b;

export function readLook(): Look | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search), id = q.get("look");
  if (id === "v5") {
    const pal = q.get("pal");
    const tokens = (pal && APP_PALETTES[pal]) || readPaletteFromDom() || APP_PALETTES.dawn;
    return makeColorGlass(tokens, pal && APP_PALETTES[pal] ? pal : "dawn");
  }
  // 默认（线上）使用 V4b「烟熏玻璃」；?look=current 回到旧场景，?look=v1…v4 / v5 供对比测试。
  if (id === "current") return null;
  return id && id in LOOKS ? LOOKS[id as keyof typeof LOOKS] : DEFAULT_LOOK;
}
