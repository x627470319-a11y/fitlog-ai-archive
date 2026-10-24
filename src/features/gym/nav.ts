// Coach navigation on the shared layout: grid A* around equipment footprints,
// line-of-sight smoothing, and a time-based walk that 2D and 3D sample identically.
import type { GymMachine, GymRoom } from "./demo";
import { localToWorld } from "./layout";
import { demoSpec, type DemoName } from "./demos";
import { gymAsset } from "./assets";

export type Vec2 = { x: number; z: number };
export type CoachWalk = {
  targetId: string | null;
  points: Vec2[];
  /** Cumulative distance at each point. */
  distances: number[];
  startedAt: number;
  speed: number;
  /** Final heading (three.js rotation.y; 0 faces +Z). */
  facing: number;
  demo: DemoName;
};
const NAV = 0.25, RADIUS = 0.22, WALK_SPEED = 1.7, MAX_WALK_SECONDS = 2.0;

type Box = { x0: number; x1: number; z0: number; z1: number };
function obstacles(machines: readonly GymMachine[], skipIds: ReadonlySet<string>): Box[] {
  return machines.filter(m => !skipIds.has(m.id)).map(m => ({
    x0: m.x - m.footprint.w / 2 - RADIUS, x1: m.x + m.footprint.w / 2 + RADIUS,
    z0: m.z - m.footprint.d / 2 - RADIUS, z1: m.z + m.footprint.d / 2 + RADIUS,
  }));
}
function makeGrid(room: GymRoom, boxes: Box[]) {
  const cols = Math.round(room.width / NAV), rows = Math.round(room.depth / NAV);
  const blocked = new Uint8Array(cols * rows);
  const toWorld = (c: number, r: number): Vec2 => ({ x: (c + 0.5) * NAV - room.width / 2, z: (r + 0.5) * NAV - room.depth / 2 });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const p = toWorld(c, r);
    const wall = p.x < -room.width / 2 + RADIUS || p.x > room.width / 2 - RADIUS || p.z < -room.depth / 2 + RADIUS || p.z > room.depth / 2 - RADIUS;
    blocked[r * cols + c] = wall || boxes.some(b => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) ? 1 : 0;
  }
  const toCell = (p: Vec2) => ({ c: Math.min(cols - 1, Math.max(0, Math.floor((p.x + room.width / 2) / NAV))), r: Math.min(rows - 1, Math.max(0, Math.floor((p.z + room.depth / 2) / NAV))) });
  return { cols, rows, blocked, toWorld, toCell };
}
type Grid = ReturnType<typeof makeGrid>;
function nearestFree(grid: Grid, c: number, r: number) {
  if (!grid.blocked[r * grid.cols + c]) return { c, r };
  for (let radius = 1; radius < Math.max(grid.cols, grid.rows); radius++) {
    let best: { c: number; r: number; d: number } | null = null;
    for (let dr = -radius; dr <= radius; dr++) for (let dc = -radius; dc <= radius; dc++) {
      if (Math.max(Math.abs(dr), Math.abs(dc)) !== radius) continue;
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= grid.cols || rr >= grid.rows || grid.blocked[rr * grid.cols + cc]) continue;
      const d = dc * dc + dr * dr; if (!best || d < best.d) best = { c: cc, r: rr, d };
    }
    if (best) return best;
  }
  return { c, r };
}
function astar(grid: Grid, start: { c: number; r: number }, goal: { c: number; r: number }) {
  const { cols, rows, blocked } = grid, n = cols * rows;
  const g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const s = start.r * cols + start.c, t = goal.r * cols + goal.c;
  const h = (i: number) => { const dc = Math.abs(i % cols - goal.c), dr = Math.abs(Math.floor(i / cols) - goal.r); return Math.max(dc, dr) + 0.4142 * Math.min(dc, dr); };
  const open: number[] = [s]; const f = new Float32Array(n).fill(Infinity); g[s] = 0; f[s] = h(s);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur === t) break;
    closed[cur] = 1;
    const cc = cur % cols, cr = Math.floor(cur / cols);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = cc + dc, nr = cr + dr; if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const ni = nr * cols + nc; if (blocked[ni] || closed[ni]) continue;
      if (dr && dc && (blocked[cr * cols + nc] || blocked[nr * cols + cc])) continue;
      const cost = g[cur] + (dr && dc ? 1.4142 : 1);
      if (cost < g[ni]) { g[ni] = cost; f[ni] = cost + h(ni); from[ni] = cur; if (!open.includes(ni)) open.push(ni); }
    }
  }
  if (from[t] === -1 && s !== t) return null;
  const cells: number[] = []; for (let i = t; i !== -1; i = from[i]) cells.unshift(i);
  return cells.map(i => grid.toWorld(i % cols, Math.floor(i / cols)));
}
function clear(boxes: Box[], a: Vec2, b: Vec2) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08);
  for (let i = 1; i < steps; i++) {
    const x = a.x + (b.x - a.x) * i / steps, z = a.z + (b.z - a.z) * i / steps;
    if (boxes.some(o => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)) return false;
  }
  return true;
}
function smooth(points: Vec2[], boxes: Box[]) {
  if (points.length < 3) return points;
  const out = [points[0]]; let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1 && !clear(boxes, points[i], points[j])) j--;
    out.push(points[j]); i = j;
  }
  return out;
}

/** Where the coach stands/sits for a machine, and the final in-machine position for demos. */
export function coachTarget(machine: GymMachine, demo: DemoName = gymAsset(machine.kind).demo) {
  const spec = demoSpec(demo);
  const useSpec = spec.use ?? { x: 0, z: 0.16, yaw: 0 };
  const halfD = machine.rot % 2 ? machine.footprint.w / 2 : machine.footprint.d / 2;
  const approach = localToWorld(machine, useSpec.x, halfD + 0.42);
  const use = localToWorld(machine, useSpec.x, useSpec.z);
  const facing = machine.rotation + useSpec.yaw;
  return { approach, use, facing };
}

export function planWalk(from: Vec2, machine: GymMachine | undefined, machines: readonly GymMachine[], room: GymRoom, startedAt: number, demoOverride?: DemoName): CoachWalk {
  if (!machine) return { targetId: null, points: [from], distances: [0], startedAt, speed: WALK_SPEED, facing: 0, demo: "generic" };
  const demo = demoOverride ?? gymAsset(machine.kind).demo;
  const target = coachTarget(machine, demo);
  const finalPt = target.use ?? target.approach;

  // If the coach is already stationed at this machine (e.g. switching actions on the same machine),
  // move directly to the exact use point without walking out to the aisle and back.
  const inSameMachine =
    Math.hypot(from.x - finalPt.x, from.z - finalPt.z) < 0.55 ||
    (Math.abs(from.x - machine.x) <= machine.footprint.w / 2 + 0.28 &&
      Math.abs(from.z - machine.z) <= machine.footprint.d / 2 + 0.28);
  if (inSameMachine) {
    return {
      targetId: machine.id,
      points: [finalPt],
      distances: [0],
      startedAt,
      speed: WALK_SPEED,
      facing: target.facing,
      demo,
    };
  }

  // Exclude the target machine and any machine currently containing 'from' from obstacle boxes
  // so entry/exit points inside machine footprints are never blocked.
  const skipIds = new Set<string>([machine.id]);
  for (const m of machines) {
    if (
      Math.abs(from.x - m.x) <= m.footprint.w / 2 + RADIUS + 0.05 &&
      Math.abs(from.z - m.z) <= m.footprint.d / 2 + RADIUS + 0.05
    ) {
      skipIds.add(m.id);
    }
  }
  const boxes = obstacles(machines, skipIds);
  const grid = makeGrid(room, boxes);
  const s0 = grid.toCell(from), g0 = grid.toCell(target.approach);
  const s = nearestFree(grid, s0.c, s0.r), g = nearestFree(grid, g0.c, g0.r);
  const route = astar(grid, s, g) ?? [grid.toWorld(s.c, s.r), grid.toWorld(g.c, g.r)];
  let points = [from, ...smooth(route, boxes)];
  points[points.length - 1] = clear(boxes, points[points.length - 2] ?? from, target.approach) ? target.approach : points[points.length - 1];
  if (target.use) points.push(target.use);
  points = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 0.02);
  const distances = [0]; for (let i = 1; i < points.length; i++) distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  const total = distances[distances.length - 1];
  return { targetId: machine.id, points, distances, startedAt, speed: Math.max(WALK_SPEED, total / MAX_WALK_SECONDS), facing: target.facing, demo };
}

export type CoachSample = { x: number; z: number; heading: number; walking: boolean; arrived: boolean; demoTime: number; progress: number };
/** Samples the walk at a timestamp; with motion off the coach is placed at the destination. */
export function sampleWalk(walk: CoachWalk, now: number, animate: boolean): CoachSample {
  const total = walk.distances[walk.distances.length - 1];
  const travelled = animate ? Math.max(0, (now - walk.startedAt) / 1000 * walk.speed) : total;
  const end = walk.points[walk.points.length - 1];
  if (travelled >= total) {
    return { x: end.x, z: end.z, heading: walk.facing, walking: false, arrived: walk.targetId !== null, demoTime: animate ? (travelled - total) / walk.speed : 0, progress: 1 };
  }
  let i = 1; while (i < walk.distances.length - 1 && walk.distances[i] < travelled) i++;
  const a = walk.points[i - 1], b = walk.points[i], span = walk.distances[i] - walk.distances[i - 1] || 1;
  const t = (travelled - walk.distances[i - 1]) / span;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(b.x - a.x, b.z - a.z), walking: true, arrived: false, demoTime: 0, progress: total ? travelled / total : 1 };
}
export function walkDuration(walk: CoachWalk) { return walk.distances[walk.distances.length - 1] / walk.speed * 1000; }
