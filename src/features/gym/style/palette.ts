// 燃记 gym visual language v1 — "low-poly charcoal + ember orange".
// Shared by the 3D low-poly kit (lowPoly.ts) and the 2D icon tiles (StyleTile.tsx).
// To roll the style out to another model, add its kind to STYLED_KINDS and build it with lowPolyKit().
import type { MachineKind } from "../demo";

export const PALETTE = {
  /** Main frame / body colour of equipment. */
  charcoal: "#3b3e44",
  /** Darker secondary parts (bases, rubber, heads). */
  charcoalDark: "#2a2c31",
  /** Upholstery and soft parts. */
  pad: "#45484f",
  /** Bars, rods and other bare metal, kept matte. */
  steel: "#9aa0a8",
  /** Brand accent for caps, joints, feet and handles. */
  ember: "#ff6a1a",
  /** Warm light-grey floor facets. */
  floor: "#d8d2ca",
  floorDark: "#c9c2b9",
  /** 2D tile colours. */
  tileLight: "#aab6c4",
  tileDark: "#4a4d53",
  icon: "#ffffff",
} as const;

/** Kinds that already use the new style (3D model + 2D tile). Everything else keeps the detailed look for now. */
export const STYLED_KINDS: ReadonlySet<MachineKind> = new Set<MachineKind>(["mat", "pullup", "squat", "lat", "dumbbells"]);
export function isStyled(kind: MachineKind) { return STYLED_KINDS.has(kind); }
