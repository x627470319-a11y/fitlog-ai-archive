"use client";

import { useEffect, useRef, useState } from "react";
import { type GymMachine, type GymRoom } from "./demo";
import type { createGymScene, SceneState } from "./scene";

const HINT_KEY = "fitlog.gym.gestureHint";

export function GymScene({ state, onSelect, onUnavailable, machines, room, resetKey = 0 }: { machines: readonly GymMachine[]; room: GymRoom; state: SceneState; onSelect: (id: string) => void; onUnavailable: () => void; resetKey?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const runtime = useRef<ReturnType<typeof createGymScene> | null>(null);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => { runtime.current?.resetView(); }, [resetKey]);
  // Mobile #12: tell touch users once that the scene can be turned and zoomed.
  useEffect(() => {
    if (!ready || !window.matchMedia("(pointer: coarse)").matches) return;
    try { if (localStorage.getItem(HINT_KEY)) return; localStorage.setItem(HINT_KEY, "1"); } catch { return; }
    setHint(true);
    const timer = window.setTimeout(() => setHint(false), 2600);
    return () => window.clearTimeout(timer);
  }, [ready]);
  const latest = useRef({ state, machines, room, onSelect, onUnavailable });
  latest.current = { state, machines, room, onSelect, onUnavailable };
  useEffect(() => { runtime.current?.update(state); }, [state]);
  useEffect(() => { runtime.current?.setLayout(machines, room); }, [machines, room]);
  useEffect(() => {
    let cancelled = false; setReady(false);
    // three.js and the scene code are loaded only when the 3D view is opened.
    import("./scene").then(({ createGymScene: create }) => {
      if (cancelled || !host.current) return;
      const l = latest.current;
      const instance = create(host.current, labels.current, id => latest.current.onSelect(id), () => latest.current.onUnavailable(), l.machines, l.room);
      runtime.current = instance; instance?.update(latest.current.state); setReady(true);
    }).catch(() => { if (!cancelled) latest.current.onUnavailable(); });
    return () => { cancelled = true; runtime.current?.dispose(); runtime.current = null; };
  }, []);
  const nextMachineId = state.routePath?.toId ?? null;
  const nextBadgeText = state.routePath?.stepBadge ?? "";
  return <div className="gym-scene" ref={host} data-testid="gym-scene" aria-busy={!ready}>
    {!ready ? <div className="gym-scene-loading" role="status">正在搭建三维场馆…</div> : null}
    {hint ? <div className="gym-gesture-hint" role="status" onClick={() => setHint(false)}>单指左右滑动转视角 · 双指缩放</div> : null}
    {state.routePath ? (
      <div className="gym-scene-route-hud" data-testid="gym-route-hud">
        <span className="gym-scene-route-dot" aria-hidden="true" />
        <span>地面发光路线引导：<b>{state.routePath.stepBadge}</b> · {state.routePath.stepLabel}</span>
      </div>
    ) : null}
    {machines.map((machine, index) => {
      const isSelected = state.selectedId === machine.id;
      const isNext = nextMachineId === machine.id && !isSelected;
      return <button key={machine.id} type="button"
        ref={element => { if (element) labels.current.set(machine.id, element); else labels.current.delete(machine.id); }}
        className={`gym-scene-label ${isSelected ? "is-selected" : ""}${isNext ? " is-next-target" : ""}${state.highlightIds ? (state.highlightIds.has(machine.id) ? " is-program" : " is-dimmed") : ""}`}
        style={{ visibility: ready ? "visible" : "hidden" }}
        aria-label={`三维选择${machine.name}`} aria-pressed={isSelected}
        onClick={() => onSelect(machine.id)}>
        <span />
        {isSelected ? machine.name : isNext ? `${nextBadgeText} · ${machine.name}` : String(index + 1).padStart(2, "0")}
      </button>;
    })}
  </div>;
}
