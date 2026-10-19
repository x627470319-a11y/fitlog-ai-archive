"use client";

import { useEffect, useRef, useState } from "react";
import { type GymMachine, type GymRoom } from "./demo";
import type { createGymScene, SceneState } from "./scene";

export function GymScene({ state, onSelect, onUnavailable, machines, room }: { machines: readonly GymMachine[]; room: GymRoom; state: SceneState; onSelect: (id: string) => void; onUnavailable: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const runtime = useRef<ReturnType<typeof createGymScene> | null>(null);
  const [ready, setReady] = useState(false);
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
      runtime.current = instance; instance.update(latest.current.state); setReady(true);
    }).catch(() => { if (!cancelled) latest.current.onUnavailable(); });
    return () => { cancelled = true; runtime.current?.dispose(); runtime.current = null; };
  }, []);
  return <div className="gym-scene" ref={host} data-testid="gym-scene" aria-busy={!ready}>
    {!ready ? <div className="gym-scene-loading" role="status">正在搭建三维场馆…</div> : null}
    {machines.map((machine, index) => <button key={machine.id} type="button"
      ref={element => { if (element) labels.current.set(machine.id, element); else labels.current.delete(machine.id); }}
      className={`gym-scene-label ${state.selectedId === machine.id ? "is-selected" : ""}`}
      style={{ visibility: ready ? "visible" : "hidden" }}
      aria-label={`三维选择${machine.name}`} aria-pressed={state.selectedId === machine.id}
      onClick={() => onSelect(machine.id)}><span />{state.selectedId === machine.id ? machine.name : String(index + 1).padStart(2, "0")}</button>)}
  </div>;
}
