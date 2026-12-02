// 燃记 主题系统：配色层 palette × 皮肤层 skin（与 logo 无关，logo 永远是 V3a 橙色）

export const PALETTE_TOKENS = [
  "page", "surface", "card", "block", "on-block", "accent", "accent2", "on-accent",
  "text", "muted", "line", "f1", "f2", "f3", "brand", "brand2", "cream", "cream2", "success", "accent-ink"
] as const;

export type PaletteToken = (typeof PALETTE_TOKENS)[number];
export type PaletteColors = Record<PaletteToken, string>;
export type PresetPaletteId = "dawn" | "charcoal" | "lime" | "peach" | "sea";
export type PaletteId = PresetPaletteId | "custom";
export type SkinId = "flat" | "soft";
export const MUSCLE_STYLES = [
  { value: "group", label: "部位分色" },
  { value: "theme", label: "主题同色" },
  { value: "contrast", label: "高对比" }
] as const;
export type MuscleStyle = typeof MUSCLE_STYLES[number]["value"];

export type ThemePreference = {
  palette: PaletteId;
  skin: SkinId;
  muscleStyle: MuscleStyle;
  customColor: string;
};

export const DEFAULT_THEME: ThemePreference = { palette: "dawn", skin: "soft", muscleStyle: "group", customColor: "#7C5CFF" };
export const THEME_STORAGE_KEY = "fitlog.theme.v1";
export const THEME_COOKIE = "fitlog_theme";

export const PALETTES: Record<PresetPaletteId, { name: string; note: string; dark?: boolean; c: PaletteColors }> = {
  dawn: { name: "晨光橙", note: "默认 · 中性", c: { page: "#FFC9A3", surface: "#FFF4EA", card: "#FFFFFF", block: "#231A14", "on-block": "#FFF4EA", accent: "#FF8A3D", accent2: "#E8702A", "on-accent": "#231A14", text: "#231A14", muted: "#7D6B5E", line: "#EADCCF", f1: "#3A2C22", f2: "#5C4A3E", f3: "#C9B6A6", brand: "#FF5A1F", brand2: "#FF7A3D", cream: "#FFE2C2", cream2: "#FFD2A6", success: "#3FA66B", "accent-ink": "#B84A00" } },
  charcoal: { name: "炭黑力量", note: "深色 · 硬朗", dark: true, c: { page: "#0B0B0C", surface: "#161618", card: "#222225", block: "#ECE8E1", "on-block": "#161618", accent: "#FF5A1F", accent2: "#D9481A", "on-accent": "#161618", text: "#F2EFEA", muted: "#9A9690", line: "#34343A", f1: "#3A3A3F", f2: "#55555B", f3: "#8E8A84", brand: "#FF5A1F", brand2: "#FF7A3D", cream: "#FFE2C2", cream2: "#FFD2A6", success: "#4FCF83", "accent-ink": "#FF5A1F" } },
  lime: { name: "草绿活力", note: "清新 · 活力", c: { page: "#A8C94A", surface: "#EEF5D6", card: "#FFFFFF", block: "#111111", "on-block": "#FFFFFF", accent: "#A8C94A", accent2: "#8FB136", "on-accent": "#111111", text: "#111111", muted: "#676F58", line: "#D5E2AE", f1: "#1E1E1E", f2: "#3C3C3C", f3: "#9AA08C", brand: "#FF5A1F", brand2: "#FF7A3D", cream: "#FFE2C2", cream2: "#FFD2A6", success: "#6E9B22", "accent-ink": "#5E7022" } },
  peach: { name: "蜜桃奶油", note: "柔和 · 温暖", c: { page: "#F5C9C3", surface: "#FFF5F1", card: "#FFFFFF", block: "#4A2C35", "on-block": "#FFF5F1", accent: "#F6A99E", accent2: "#E88E83", "on-accent": "#4A2C35", text: "#4A2C35", muted: "#8B666C", line: "#F2DCD6", f1: "#6B4450", f2: "#8E6470", f3: "#E6C6C6", brand: "#FF6A3D", brand2: "#FF8A5C", cream: "#FFE6D6", cream2: "#FFD6C2", success: "#5FA97A", "accent-ink": "#B04A40" } },
  sea: { name: "海盐蓝", note: "清爽 · 冷静", c: { page: "#9DD0E4", surface: "#EEF8FB", card: "#FFFFFF", block: "#0F2A3D", "on-block": "#EEF8FB", accent: "#7CC6E2", accent2: "#5AAFD0", "on-accent": "#0F2A3D", text: "#0F2A3D", muted: "#5B7383", line: "#D2E8F0", f1: "#1C3D52", f2: "#35596F", f3: "#A9C6D3", brand: "#FF5A1F", brand2: "#FF7A3D", cream: "#FFE2C2", cream2: "#FFD2A6", success: "#2FA58A", "accent-ink": "#227697" } }
};

export const PRESET_IDS = Object.keys(PALETTES) as PresetPaletteId[];

export const SKINS: Record<SkinId, { name: string; note: string }> = {
  soft: { name: "柔和", note: "默认 · 无描边 · 更圆 · 轻阴影" },
  flat: { name: "扁平", note: "粗描边 · 大圆角" }
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toUpperCase();
  return HEX_RE.test(v) ? v.toUpperCase() : null;
}

export function normalizeTheme(input: Partial<Record<keyof ThemePreference, unknown>> | null | undefined): ThemePreference {
  const palette = input?.palette;
  const skin = input?.skin;
  return {
    palette: palette === "custom" || PRESET_IDS.includes(palette as PresetPaletteId) ? (palette as PaletteId) : DEFAULT_THEME.palette,
    skin: skin === "flat" || skin === "soft" ? skin : DEFAULT_THEME.skin,
    muscleStyle: input?.muscleStyle === "theme" || input?.muscleStyle === "contrast" ? input.muscleStyle : DEFAULT_THEME.muscleStyle,
    customColor: normalizeHex(input?.customColor) ?? DEFAULT_THEME.customColor
  };
}

// ---- color math ----
type Rgb = [number, number, number];
function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]: Rgb) {
  return `#${[r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}
function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h * 360, s, l];
}
function hsl(h: number, s: number, l: number) {
  s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 用户只选一个主色，其余颜色自动推导；保证正文与色块文字对比度 ≥ 4.5 */
export function deriveCustomPalette(main: string): PaletteColors {
  const accent = normalizeHex(main) ?? DEFAULT_THEME.customColor;
  const [h, s] = rgbToHsl(hexToRgb(accent));
  const sat = Math.min(s, 0.75);
  const block = hsl(h, Math.min(sat, 0.35), 0.12);
  const text = block;
  const onAccent = contrastRatio(accent, block) >= contrastRatio(accent, "#FFFFFF") ? block : "#FFFFFF";
  let muted = hsl(h, Math.min(sat, 0.18), 0.42);
  if (contrastRatio(muted, "#FFFFFF") < 4.5) muted = hsl(h, Math.min(sat, 0.18), 0.36);
  const [, , al] = rgbToHsl(hexToRgb(accent));
  // accent used as text/number colour on light surfaces: darken until >= 4.5:1 (QA #23)
  let accentInk = accent;
  for (let l = al; contrastRatio(accentInk, "#FFFFFF") < 4.6 && l > 0.05; l -= 0.03) accentInk = hsl(h, s, l);
  return {
    page: hsl(h, sat * 0.8, 0.8),
    surface: hsl(h, sat * 0.6, 0.96),
    card: "#FFFFFF",
    block,
    "on-block": hsl(h, sat * 0.6, 0.96),
    accent,
    accent2: hsl(h, s, Math.max(0.15, al - 0.1)),
    "on-accent": onAccent,
    text,
    muted,
    line: hsl(h, sat * 0.45, 0.88),
    f1: hsl(h, Math.min(sat, 0.3), 0.2),
    f2: hsl(h, Math.min(sat, 0.25), 0.32),
    f3: hsl(h, Math.min(sat, 0.2), 0.74),
    brand: "#FF5A1F",
    brand2: "#FF7A3D",
    cream: "#FFE2C2",
    cream2: "#FFD2A6",
    success: "#3FA66B",
    "accent-ink": accentInk
  };
}

export function paletteColors(theme: ThemePreference): PaletteColors {
  return theme.palette === "custom" ? deriveCustomPalette(theme.customColor) : PALETTES[theme.palette].c;
}

export function isDarkPalette(theme: ThemePreference) {
  return luminance(paletteColors(theme).surface) < 0.2;
}

/** 写到 <html> 上：data-palette / data-skin，custom 时附加 inline CSS 变量 */
export function applyThemeToDocument(theme: ThemePreference, root: HTMLElement = document.documentElement) {
  root.dataset.palette = theme.palette;
  root.dataset.skin = theme.skin;
  root.dataset.muscleStyle = theme.muscleStyle;
  for (const token of PALETTE_TOKENS) root.style.removeProperty(`--${token}`);
  if (theme.palette === "custom") {
    const c = deriveCustomPalette(theme.customColor);
    for (const token of PALETTE_TOKENS) root.style.setProperty(`--${token}`, c[token]);
  }
  root.style.colorScheme = isDarkPalette(theme) ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", paletteColors(theme).surface);
}

export function storeThemeLocally(theme: ThemePreference) {
  try {
    const vars = theme.palette === "custom" ? deriveCustomPalette(theme.customColor) : null;
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ ...theme, vars }));
  } catch {
    // ignore
  }
}

/** 首屏前执行的内联脚本：读 localStorage，避免闪烁 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;if(/RanjiApp\\//.test(navigator.userAgent)){d.setAttribute("data-shell","apk");var fm=/RanjiFontScale\\/([0-9.]+)/.exec(navigator.userAgent);var fz=fm?Math.min(1.5,Math.max(1,parseFloat(fm[1])||1)):1;if(fz>1.01){var st=document.createElement("style");st.id="ranji-font-scale";st.textContent="html{font-size:"+Math.round(fz*100)+"% !important}";(document.head||d).appendChild(st);d.setAttribute("data-text-scale",String(Math.round(fz*100)));}}if(/MicroMessenger/i.test(navigator.userAgent))d.setAttribute("data-wx","1");var t=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||"null");if(!t)return;if(t.palette)d.setAttribute("data-palette",t.palette);if(t.skin)d.setAttribute("data-skin",t.skin);if(t.muscleStyle==="theme"||t.muscleStyle==="contrast")d.setAttribute("data-muscle-style",t.muscleStyle);if(t.palette==="custom"&&t.vars){for(var k in t.vars){d.style.setProperty("--"+k,t.vars[k]);}}if(t.palette==="charcoal")d.style.colorScheme="dark";}catch(e){}})();`;
