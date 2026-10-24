// Equipment asset registry: one entry per equipment kind.
// Pure data (no three.js import) so the 2D map and library panel can use it
// without downloading any 3D code. Each 3D model lives in its own module and
// is only imported when that kind is actually placed in the gym.
import type { MachineKind } from "./demo";
import type { DemoName } from "./demos";

export type AssetZone = "rack" | "machine" | "free" | "cardio" | "functional";
export type AssetBand = "back" | "front";
export type AssetModule = { buildModel: (kit: import("./models/kit").ModelKit, kind: MachineKind) => import("./models/kit").BuiltModel };

export type GymAsset = {
  kind: MachineKind;
  label: string;
  zone: AssetZone;
  /** Grid footprint in metres (multiples of 0.5) before rotation. Width is X, depth is Z. */
  footprint: { w: number; d: number };
  /** Real-world model size in metres (fits inside the footprint). */
  size: { width: number; height: number; depth: number };
  /** Default rotation in 90° clockwise steps; 0 = user side (+Z) faces the aisle in the back row. */
  defaultRotation: 0 | 1 | 2 | 3;
  /** Preferred wall row when auto-placing. */
  band: AssetBand;
  /** Detailed hand-built model (the ~10 most common machines). */
  featured: boolean;
  /** Coach demonstration bound to this asset. */
  demo: DemoName;
  thumbnail: string;
  topIcon: string;
  load: () => Promise<AssetModule>;
  /** Several copies may be placed (e.g. floor mats); each placement gets its own instance id. */
  multi: boolean;
};

const standard = () => import("./models/standard");
/** Bump when any file under public/gym-assets changes: the folder is cached for a year (next.config.mjs). */
export const GYM_ASSET_VERSION = "20261020";
export const gymAssetUrl = (path: string) => `${path}?v=${GYM_ASSET_VERSION}`;
const thumb = (kind: string) => gymAssetUrl(`/gym-assets/library/thumb/${kind}.webp`);
const top = (kind: string) => gymAssetUrl(`/gym-assets/library/top/${kind}.webp`);
const snap = (v: number) => Math.max(0.5, Math.ceil(v / 0.5 - 1e-6) * 0.5);

type Def = [label: string, zone: AssetZone, size: [number, number, number], band: AssetBand, demo: DemoName, load?: () => Promise<AssetModule>, extra?: { multi?: boolean; topIcon?: string; footprint?: { w: number; d: number } }];
const DEFS: Record<MachineKind, Def> = {
  // Featured: real-scale, individually modelled.
  dumbbells: ["哑铃架", "free", [2.4, 0.95, 0.8], "front", "dumbbell-curl", () => import("./models/dumbbells")],
  bench: ["训练凳", "free", [0.65, 0.5, 1.45], "front", "bench-press", () => import("./models/bench")],
  squat: ["深蹲架", "rack", [2.2, 2.3, 1.4], "back", "barbell-squat", () => import("./models/squat")],
  smith: ["史密斯机", "rack", [2.2, 2.3, 1.45], "back", "smith-squat", () => import("./models/smith")],
  lat: ["高位下拉机", "machine", [1.3, 2.3, 1.45], "back", "lat-pulldown", () => import("./models/lat")],
  row: ["坐姿划船机", "machine", [0.95, 1.6, 2.4], "back", "seated-row", () => import("./models/row")],
  cable: ["龙门架", "machine", [3.3, 2.4, 1.2], "back", "cable-fly", () => import("./models/cable")],
  treadmill: ["跑步机", "cardio", [0.9, 1.5, 1.95], "front", "treadmill-run", () => import("./models/treadmill")],
  "leg-press": ["腿举机", "machine", [1.4, 1.55, 2.3], "front", "leg-press", () => import("./models/legPress")],
  "pec-deck": ["蝴蝶机", "machine", [1.4, 2.0, 1.4], "front", "pec-deck", () => import("./models/pecDeck")],
  // Standard: lighter procedural models sharing one module, each with its matched exercise demo.
  generic: ["通用训练位", "functional", [1.25, 1.55, 1.5], "front", "generic"],
  // Floor mat zone for bodyweight moves: 2 × 1 m, several may be placed.
  mat: ["垫上训练区", "functional", [1.9, 0.32, 0.95], "front", "push-up", () => import("./models/mat"), { multi: true, topIcon: gymAssetUrl("/gym-assets/library/top/mat.svg"), footprint: { w: 2, d: 1 } }],
  // Freestanding pull-up bar: 1 × 1 m, several may be placed. Low-poly style sample.
  pullup: ["单杠站", "functional", [0.95, 2.3, 0.95], "back", "pull-up", () => import("./models/pullup"), { multi: true, footprint: { w: 1, d: 1 } }],
  bodyweight: ["自重训练区", "functional", [2.4, 2.3, 2.2], "back", "dip-station"],
  "leg-extension": ["腿屈伸机", "machine", [1.15, 1.55, 1.55], "back", "leg-extension"],
  "leg-curl": ["腿弯举机", "machine", [1.15, 1.5, 1.85], "back", "leg-curl"],
  "chest-press": ["胸推机", "machine", [1.55, 1.85, 1.5], "back", "chest-press"],
  "assisted-pullup": ["辅助引体机", "machine", [1.45, 2.4, 1.5], "back", "assisted-pullup"],
  "chest-row": ["胸托划船机", "machine", [1.3, 1.6, 1.8], "back", "chest-row"],
  "tbar-row": ["T杠划船机", "free", [1.15, 1.25, 2.1], "front", "tbar-row"],
  "rear-delt": ["反向蝴蝶机", "machine", [1.85, 2.05, 1.4], "back", "rear-delt"],
  "shoulder-press": ["肩推机", "machine", [1.6, 2.05, 1.5], "back", "shoulder-press"],
  "lateral-raise": ["侧平举机", "machine", [1.45, 1.65, 1.4], "back", "machine-lateral"],
  "hack-squat": ["哈克深蹲机", "machine", [1.6, 2.05, 2.2], "back", "hack-squat"],
  "hip-abduction": ["髋外展机", "machine", [1.7, 1.6, 1.6], "back", "hip-abduction"],
  "hip-adduction": ["髋内收机", "machine", [1.7, 1.6, 1.6], "back", "hip-abduction"],
  "hip-thrust": ["臀推机", "machine", [1.6, 1.05, 1.8], "front", "hip-thrust"],
  calf: ["小腿机", "machine", [1.15, 1.35, 1.4], "back", "calf-raise"],
  preacher: ["牧师弯举机", "machine", [1.1, 1.4, 1.4], "front", "preacher-curl"],
  triceps: ["三头训练机", "machine", [1.2, 1.6, 1.4], "back", "machine-triceps"],
  ab: ["腹肌训练机", "machine", [1.25, 1.7, 1.5], "back", "machine-ab"],
  "roman-chair": ["罗马椅", "functional", [0.85, 1.05, 1.4], "front", "roman-chair"],
  elliptical: ["椭圆机", "cardio", [0.85, 1.75, 1.95], "front", "elliptical-run"],
  rower: ["划船机", "cardio", [0.65, 1.1, 2.35], "front", "erg-row"],
  bike: ["动感单车", "cardio", [0.65, 1.3, 1.25], "front", "bike-ride"],
  stairs: ["爬楼机", "cardio", [0.95, 1.95, 1.65], "front", "stair-climb"],
  ski: ["滑雪机", "cardio", [0.9, 2.2, 1.25], "front", "ski-erg"],
  "air-bike": ["风阻单车", "cardio", [0.75, 1.35, 1.35], "front", "bike-ride"],
};

export const GYM_ASSETS = Object.fromEntries(Object.entries(DEFS).map(([kind, [label, zone, [width, height, depth], band, demo, load, extra]]) => [kind, {
  kind: kind as MachineKind, label, zone, band, demo,
  size: { width, height, depth },
  footprint: extra?.footprint ?? { w: snap(width), d: snap(depth) },
  defaultRotation: band === "back" ? 0 : 2,
  featured: Boolean(load),
  thumbnail: thumb(kind), topIcon: extra?.topIcon ?? top(kind),
  load: load ?? standard, multi: Boolean(extra?.multi),
} satisfies GymAsset])) as Record<MachineKind, GymAsset>;

export function gymAsset(kind: MachineKind): GymAsset { return GYM_ASSETS[kind] ?? GYM_ASSETS.generic; }
export const FEATURED_KINDS = (Object.keys(GYM_ASSETS) as MachineKind[]).filter(kind => GYM_ASSETS[kind].featured);
export const ZONE_LABELS: Record<AssetZone, string> = { rack: "力量架", machine: "固定器械", free: "自由重量", cardio: "有氧", functional: "功能训练" };

const moduleCache = new Map<() => Promise<AssetModule>, Promise<AssetModule>>();
/** Imports the 3D module for a kind once; standard kinds share one module. */
export function loadAssetModule(kind: MachineKind) {
  const loader = gymAsset(kind).load;
  let promise = moduleCache.get(loader);
  if (!promise) { promise = loader(); moduleCache.set(loader, promise); promise.catch(() => moduleCache.delete(loader)); }
  return promise;
}
