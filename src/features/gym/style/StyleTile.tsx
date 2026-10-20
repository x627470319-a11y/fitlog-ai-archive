import type { MachineKind } from "../demo";
import { PALETTE } from "./palette";

// 2D icon tile of the new visual language: a flat rounded tile with a white pictogram.
// Light blue-grey tiles mark open floor zones (mats); charcoal tiles mark equipment.
const LIGHT_KINDS: ReadonlySet<MachineKind> = new Set<MachineKind>(["mat"]);

const S = { fill: "none", stroke: PALETTE.icon, strokeWidth: 7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** White pictograms on a 100 × 100 canvas. */
export function StylePictogram({ kind }: { kind: MachineKind }) {
  switch (kind) {
    case "mat": // push-up plank, head to the right
      return <g {...S} strokeWidth={8}><circle cx="82" cy="44" r="9" fill={PALETTE.icon} stroke="none" /><path d="M70 52L14 64M66 53l2 15M14 64v4" /></g>;
    case "pullup": // hanging pull-up
      return <g {...S}><path d="M14 14h72M26 14v-4M74 14v-4" /><path d="M34 14l8 20M66 14l-8 20" /><circle cx="50" cy="34" r="8" fill={PALETTE.icon} stroke="none" /><path d="M50 44v26M50 70l-8 20M50 70l8 20M42 48h16" /></g>;
    case "squat": // rack with barbell
      return <g {...S}><path d="M28 12v80M72 12v80M18 92h20M62 92h20" /><path d="M10 40h80" /><path d="M12 30v20M20 32v16M88 30v20M80 32v16" strokeWidth="6" /></g>;
    case "lat": // seated pulldown
      return <g {...S}><path d="M22 10v82M22 10h40v14" /><path d="M42 30h40" /><circle cx="62" cy="44" r="7" fill={PALETTE.icon} stroke="none" /><path d="M62 52v18h-16M46 70v20M48 30l10 18M76 30l-10 18M38 90h44" /></g>;
    case "dumbbells": // dumbbell
      return <g {...S}><path d="M30 50h40" /><path d="M22 34v32M14 40v20M78 34v32M86 40v20" strokeWidth="9" /></g>;
    case "cable": // cable crossover: two towers, pulleys, handles
      return <g {...S}><path d="M18 10v82M82 10v82M18 12h64M10 92h16M74 92h16" /><circle cx="18" cy="34" r="5" fill={PALETTE.icon} stroke="none" /><circle cx="82" cy="34" r="5" fill={PALETTE.icon} stroke="none" /><path d="M20 36l18 26M80 36l-18 26" strokeWidth="5" /></g>;
    case "smith": // smith machine: frame, guide rods, bar
      return <g {...S}><path d="M22 12v80M78 12v80M12 92h20M68 92h20M22 12h56" /><path d="M36 14v76M64 14v76" strokeWidth="4" /><path d="M8 48h84" /></g>;
    case "bench": // adjustable bench
      return <g {...S}><path d="M14 58h44l26-24" /><path d="M26 58v28M62 58v28M18 86h52" /></g>;
    case "treadmill": // treadmill: deck and console
      return <g {...S}><path d="M10 76h66l10-12" /><path d="M70 62l8-40M66 22h24" /><path d="M16 76v10M70 76v10" /></g>;
    case "row": // seated row: seat, cable to handle
      return <g {...S}><path d="M10 82h80M80 82V22M80 34H42" /><path d="M30 70h22M38 70v12" /><circle cx="36" cy="34" r="6" fill={PALETTE.icon} stroke="none" /></g>;
    default: // generic station: plate on a stand
      return <g {...S}><circle cx="50" cy="44" r="22" /><circle cx="50" cy="44" r="6" fill={PALETTE.icon} stroke="none" /><path d="M50 66v20M32 88h36" /></g>;
  }
}

/** Fills its (rotated) container; the pictogram stays upright relative to the tile. */
export function StyleTile({ kind, compact = false }: { kind: MachineKind; compact?: boolean }) {
  const light = LIGHT_KINDS.has(kind);
  return <span className={`gym-style-tile${light ? " is-light" : ""}${compact ? " is-compact" : ""}`} style={{ background: light ? PALETTE.tileLight : PALETTE.tileDark }} aria-hidden="true">
    <svg viewBox="0 0 100 100" className="gym-style-icon"><StylePictogram kind={kind} /></svg>
  </span>;
}
