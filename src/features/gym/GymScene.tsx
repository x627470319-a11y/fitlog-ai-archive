"use client";

import { useEffect, useRef, useState } from "react";
import { MACHINES, type MachineKind } from "./demo";
import type { createGymScene, SceneState } from "./scene";

export function GymScene({ state, onSelect, onUnavailable }: { state: SceneState; onSelect: (id: MachineKind) => void; onUnavailable: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<MachineKind, HTMLButtonElement>());
  const runtime = useRef<ReturnType<typeof createGymScene> | null>(null);
  const [ready, setReady] = useState(false);
  const latestState = useRef(state);
  useEffect(() => { latestState.current = state; runtime.current?.update(state); }, [state]);
  useEffect(() => {
    let cancelled = false;
    import("./scene").then(({ createGymScene: create }) => {
      if (cancelled || !host.current) return;
      const instance = create(host.current, labels.current, onSelect, onUnavailable);
      runtime.current = instance; instance.update(latestState.current); setReady(true);
    }).catch(() => { if (!cancelled) onUnavailable(); });
    return () => { cancelled = true; runtime.current?.dispose(); runtime.current = null; };
  }, [onSelect, onUnavailable]);
  return <div className="gym-scene" ref={host} data-testid="gym-scene" aria-busy={!ready}>
    {!ready ? <div className="gym-scene-loading" role="status">正在搭建三维场馆…</div> : null}
    {MACHINES.map(machine => <button key={machine.id} type="button"
      ref={element => { if (element) labels.current.set(machine.id, element); else labels.current.delete(machine.id); }}
      className={`gym-scene-label ${state.selectedId === machine.id ? "is-selected" : ""}`}
      style={{ visibility: ready ? "visible" : "hidden" }}
      aria-label={`三维选择${machine.name}`} aria-pressed={state.selectedId === machine.id}
      onClick={() => onSelect(machine.id)}><span />{machine.name}</button>)}
  </div>;
}
