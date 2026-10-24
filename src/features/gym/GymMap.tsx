"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronsLeft, PersonStanding } from "lucide-react";
import type { GymMachine, GymRoom } from "./demo";
import { CELL, type Rot } from "./layout";
import { sampleWalk, type CoachWalk } from "./nav";
import { StyleTile } from "./style/StyleTile";
import { BrandWordmark } from "@/components/BrandWordmark";

type Drag = { id: string; startX: number; startY: number; col: number; row: number; dc: number; dr: number; moved: boolean };
export type MapMoveCheck = (id: string, col: number, row: number) => string | null;

function TopIcon({ machine }: { machine: GymMachine }) {
  // QA #12: every machine uses the flat tile language on the 2D map (the old line-art PNGs mixed two styles).
  // The tile fills the footprint and keeps its pictogram upright whatever the rotation.
  return <span className="gym-grid-icon is-tile"><StyleTile kind={machine.kind} /></span>;
}

export function GymMap({ machines, room, selectedId, onSelect, showCoach, motion, walk, editing, checkMove, onMove, highlightIds }: {
  machines: readonly GymMachine[]; room: GymRoom; selectedId: string | null; onSelect: (id: string) => void;
  showCoach: boolean; motion: boolean; walk: CoachWalk; editing: boolean;
  checkMove: MapMoveCheck; onMove: (id: string, col: number, row: number, rot?: Rot) => void;
  highlightIds?: ReadonlySet<string> | null;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const coachRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<SVGPolylineElement>(null);
  const [scale, setScale] = useState(44);
  const [drag, setDrag] = useState<Drag | null>(null);
  const W = room.width, D = room.depth;
  useLayoutEffect(() => {
    const el = viewport.current; if (!el) return;
    // Mobile #13: on phones the whole room fits the width (no sideways scrolling, nothing cut off);
    // the big picker list below the map is the comfortable tap target.
    const fit = () => { const narrow = el.clientWidth < 600; setScale(Math.max(narrow ? 16 : 30, Math.min(64, (el.clientWidth - (narrow ? 64 : 90)) / W))); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [W]);
  const px = (x: number) => (x + W / 2) * scale, pz = (z: number) => (z + D / 2) * scale;

  // Coach marker follows the shared walk timeline (same sampling as the 3D view).
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const s = sampleWalk(walk, performance.now(), motion);
      const el = coachRef.current;
      if (el) {
        // Mobile #15: once arrived, stand on the aisle side of the machine instead of on top of its tile.
        let x = s.x, z = s.z;
        const at = s.arrived && !s.walking ? machines.find(m => m.id === selectedId) : undefined;
        if (at) {
          const aisleMid = (room.aisle.z0 + room.aisle.z1) / 2, side = aisleMid >= at.z ? 1 : -1;
          const radius = (el.offsetHeight || 44) / 2 / scale + 0.08;
          z = at.z + side * (at.footprint.d / 2 + radius);
          x = Math.max(at.x - at.footprint.w / 2, Math.min(at.x + at.footprint.w / 2, s.x));
        }
        el.style.left = `${px(x)}px`; el.style.top = `${pz(z)}px`;
        el.dataset.state = s.walking ? "walking" : s.arrived ? "arrived" : "idle";
        el.style.setProperty("--heading", `${-s.heading}rad`);
      }
      if (trailRef.current) {
        const total = walk.distances[walk.distances.length - 1];
        const done = s.progress * total;
        const pts = [`${px(s.x)},${pz(s.z)}`, ...walk.points.filter((_, i) => walk.distances[i] > done).map(p => `${px(p.x)},${pz(p.z)}`)];
        trailRef.current.setAttribute("points", s.walking ? pts.join(" ") : "");
      }
      if (s.walking && motion) frame = requestAnimationFrame(tick);
    };
    tick();
    if (motion) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walk, motion, scale, W, D, showCoach, selectedId, machines]);

  useEffect(() => {
    const map = viewport.current, m = machines.find(x => x.id === selectedId);
    if (!map || !m) return;
    map.scrollTo({ left: Math.max(0, px(m.x) + 20 - map.clientWidth / 2), behavior: motion ? "smooth" : "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, motion]);

  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>, m: GymMachine) {
    if (!editing) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ id: m.id, startX: event.clientX, startY: event.clientY, col: m.col, row: m.row, dc: 0, dr: 0, moved: false });
  }
  function pointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag) return;
    const step = scale * CELL;
    const dc = Math.round((event.clientX - drag.startX) / step), dr = Math.round((event.clientY - drag.startY) / step);
    if (dc !== drag.dc || dr !== drag.dr || (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6)) setDrag({ ...drag, dc, dr, moved: true });
  }
  function pointerUp(m: GymMachine) {
    if (!drag) return;
    const d = drag; setDrag(null);
    if (!d.moved) { onSelect(m.id); return; }
    if (d.dc || d.dr) onMove(m.id, d.col + d.dc, d.row + d.dr);
  }
  const dragProblem = drag && drag.moved && (drag.dc || drag.dr) ? checkMove(drag.id, drag.col + drag.dc, drag.row + drag.dr) : null;
  const aisleTop = pz(room.aisle.z0), aisleH = (room.aisle.z1 - room.aisle.z0) * scale;

  return <div ref={viewport} className={`gym-grid-map${editing ? " is-editing" : ""}${scale < 34 ? " is-compact" : ""}`} aria-label="训练馆二维地图">
    <div className="gym-grid-floor" style={{ width: W * scale, height: D * scale, ["--cell" as string]: `${scale * CELL}px` }}>
      <span className="gym-grid-wall is-back" aria-hidden="true"><b><BrandWordmark height={11} label={null} /></b><i>镜面墙</i></span>
      <span className="gym-grid-wall is-left" aria-hidden="true" />
      <span className="gym-grid-aisle" style={{ top: aisleTop, height: aisleH }} aria-hidden="true"><em>通道</em></span>
      <span className="gym-grid-entry" style={{ top: aisleTop, height: aisleH }}><ChevronsLeft size={14} />入口</span>
      <svg className="gym-grid-trail" width={W * scale} height={D * scale} aria-hidden="true"><polyline ref={trailRef} points="" /></svg>
      {machines.map((m, index) => {
        const isDrag = drag?.id === m.id && drag.moved;
        const offX = isDrag ? drag.dc * CELL * scale : 0, offY = isDrag ? drag.dr * CELL * scale : 0;
        return <button type="button" key={m.id} data-machine-id={m.id}
          className={`gym-grid-machine${selectedId === m.id ? " is-selected" : ""}${highlightIds ? (highlightIds.has(m.id) ? " is-program" : " is-dimmed") : ""}${isDrag ? (dragProblem ? " is-invalid" : " is-dragging") : ""}`}
          style={{ left: px(m.x - m.footprint.w / 2) + offX, top: pz(m.z - m.footprint.d / 2) + offY, width: m.footprint.w * scale, height: m.footprint.d * scale }}
          aria-label={`地图选择${m.name}`} aria-pressed={selectedId === m.id}
          onPointerDown={e => pointerDown(e, m)} onPointerMove={pointerMove} onPointerUp={() => pointerUp(m)} onPointerCancel={() => setDrag(null)}
          onClick={() => { if (!editing) onSelect(m.id); }}>
          <TopIcon machine={m} />
          <span className="gym-grid-number">{String(index + 1).padStart(2, "0")}</span>
          {/* QA #12: the label never runs wider than its tile (+ a little) unless selected. */}
          <span className={`gym-grid-name${m.z > room.aisle.z1 ? " is-above" : ""}`} style={selectedId === m.id ? undefined : { maxWidth: Math.max(46, m.footprint.w * scale + 10) }} title={m.name}>{m.name}</span>
        </button>;
      })}
      {dragProblem ? <span className="gym-grid-warning" role="status">{dragProblem}</span> : null}
      {showCoach ? <span ref={coachRef} className="gym-grid-coach" aria-label="燃记教练">
        <i className="gym-grid-coach-dir" aria-hidden="true" />
        {/* QA #3/#9: same coach as the 3D scene, no 1.5 MB horse portrait. */}
        <span className="gym-grid-coach-face" aria-hidden="true"><PersonStanding size={24} strokeWidth={2.2} /></span>
      </span> : null}
    </div>
  </div>;
}
