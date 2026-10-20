// Gym ← app theme bridge. The 3D gym reads a small set of derived tokens from the app palette
// (same token names/values as src/lib/shared/theme.ts on the theme-system branch).
// Live app: read CSS vars from <html data-palette> (getComputedStyle). Look-dev: ?pal=dawn|charcoal|lime|peach|sea.
export type AppPaletteTokens = { page: string; surface: string; card: string; block: string; onBlock: string; accent: string; accent2: string; text: string; muted: string; line: string; f1: string; f3: string; brand: string; dark?: boolean };
export const APP_PALETTES: Record<string, AppPaletteTokens & { name: string }> = {
  dawn: { name: "晨光橙", page: "#FFC9A3", surface: "#FFF4EA", card: "#FFFFFF", block: "#231A14", onBlock: "#FFF4EA", accent: "#FF8A3D", accent2: "#E8702A", text: "#231A14", muted: "#9A8678", line: "#EADCCF", f1: "#3A2C22", f3: "#C9B6A6", brand: "#FF5A1F" },
  charcoal: { name: "炭黑力量", dark: true, page: "#0B0B0C", surface: "#161618", card: "#222225", block: "#ECE8E1", onBlock: "#161618", accent: "#FF5A1F", accent2: "#D9481A", text: "#F2EFEA", muted: "#86837E", line: "#34343A", f1: "#3A3A3F", f3: "#8E8A84", brand: "#FF5A1F" },
  lime: { name: "草绿活力", page: "#A8C94A", surface: "#EEF5D6", card: "#FFFFFF", block: "#111111", onBlock: "#FFFFFF", accent: "#A8C94A", accent2: "#8FB136", text: "#111111", muted: "#7C8466", line: "#D5E2AE", f1: "#1E1E1E", f3: "#9AA08C", brand: "#FF5A1F" },
  peach: { name: "蜜桃奶油", page: "#F5C9C3", surface: "#FFF5F1", card: "#FFFFFF", block: "#4A2C35", onBlock: "#FFF5F1", accent: "#F6A99E", accent2: "#E88E83", text: "#4A2C35", muted: "#A88A90", line: "#F2DCD6", f1: "#6B4450", f3: "#E6C6C6", brand: "#FF6A3D" },
  sea: { name: "海盐蓝", page: "#9DD0E4", surface: "#EEF8FB", card: "#FFFFFF", block: "#0F2A3D", onBlock: "#EEF8FB", accent: "#7CC6E2", accent2: "#5AAFD0", text: "#0F2A3D", muted: "#6F8C9C", line: "#D2E8F0", f1: "#1C3D52", f3: "#A9C6D3", brand: "#FF5A1F" },
};

/** Reads the live theme from CSS variables if the theme system is present (returns null otherwise). */
export function readPaletteFromDom(): AppPaletteTokens | null {
  if (typeof document === "undefined") return null;
  const cs = getComputedStyle(document.documentElement), v = (n: string) => cs.getPropertyValue(`--${n}`).trim();
  if (!/^#[0-9a-f]{6}$/i.test(v("accent")) || !v("surface")) return null;
  const t = { page: v("page"), surface: v("surface"), card: v("card"), block: v("block"), onBlock: v("on-block"), accent: v("accent"), accent2: v("accent2"), text: v("text"), muted: v("muted"), line: v("line"), f1: v("f1"), f3: v("f3"), brand: v("brand") };
  return { ...t, dark: lum(t.surface) < 0.3 };
}

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a: string, b: string, t: number) => "#" + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t).toString(16).padStart(2, "0")).join("");
export const rgba = (h: string, a: number) => `rgba(${rgb(h).join(",")},${a})`;
export const lum = (h: string) => { const [r, g, b] = rgb(h).map(x => x / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** Derived gym tokens (the only thing the 3D scene needs from the theme). */
export function gymTokens(p: AppPaletteTokens) {
  const dark = Boolean(p.dark);
  return {
    dark,
    glassTint: mix(p.accent, "#ffffff", dark ? 0.3 : 0.62),     // pane colour (transmission colour)
    glassAttenuation: p.accent,                                    // colour gained through thickness
    glassFrost: mix(p.accent, dark ? p.surface : "#ffffff", dark ? 0.55 : 0.72),
    glassEdge: dark ? p.accent : mix(p.accent2, "#ffffff", 0.15), // thin glowing frame edges
    caustic: rgba(mix(p.accent, "#ffffff", 0.35), dark ? 0.35 : 0.5),
    sky: [mix(p.page, dark ? "#000000" : "#ffffff", dark ? 0.1 : 0.45), mix(p.surface, p.page, 0.25), p.surface] as [string, string, string],
    floor: dark ? [p.surface, mix(p.surface, p.card, 0.4), mix(p.surface, "#000000", 0.15)] as [string, string, string] : [mix(p.surface, "#ffffff", 0.35), p.surface, mix(p.surface, "#ffffff", 0.6)] as [string, string, string],
    zone: dark ? p.card : mix(p.f3, p.f1, 0.18),
    zoneSeam: dark ? mix(p.card, "#000000", 0.2) : mix(p.f3, p.f1, 0.3),
    track: dark ? mix(p.surface, p.accent, 0.12) : mix(p.surface, p.accent, 0.22),
    trackLine: p.accent2,
    frame: mix("#3b3e44", p.f1, 0.45),                             // equipment body: charcoal nudged toward the palette's dark tone
    frameDark: mix("#2a2c31", p.f1, 0.35),
    pad: mix("#45484f", p.f1, 0.35),
    cap: p.brand,                                                  // orange caps = brand mark, constant across palettes
    etch: dark ? rgba("#ffffff", 0.85) : rgba(p.text, 0.85),
    plinth: dark ? p.page : mix(p.surface, p.f3, 0.25), plinthEdge: p.accent,
    coach: p.accent2,
    // Label pills follow the soft skin: no border, pill radius, soft shadow, translucent card + blur.
    pill: { bg: rgba(p.card, dark ? 0.55 : 0.6), fg: p.text, dot: p.accent, selBg: p.block, selFg: p.onBlock, shadow: "0 10px 24px -14px rgba(0,0,0,.35)" },
  };
}
