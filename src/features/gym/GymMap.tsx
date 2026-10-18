"use client";

import { useEffect, useRef } from "react";
import { type GymMachine, type GymRoom } from "./demo";
import { Dumbbell, ChevronsUp } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import { EquipmentArtwork } from "./EquipmentArtwork";

const CARDIO = new Set(["treadmill", "bike", "rower", "elliptical", "stairs", "air-bike", "ski"]);

export function GymMap({ selectedId, onSelect, showCoach, motion, machines, room }: { machines: readonly GymMachine[]; room: GymRoom; selectedId: string | null; onSelect: (id: string) => void; showCoach: boolean; motion: boolean }) {
  const viewport = useRef<HTMLDivElement>(null);
  const selected = machines.find(machine => machine.id === selectedId);
  const selectedTop = selected ? (selected.z / room.depth + 0.5) * 100 : 0;
  const hasCardio = machines.some(machine => CARDIO.has(machine.kind));
  useEffect(() => {
    const map = viewport.current;
    const machine = map?.querySelector<HTMLElement>(`[data-machine-id="${CSS.escape(selectedId ?? "")}"]`);
    if (!map || !machine) return;
    const left = machine.offsetLeft + machine.offsetWidth / 2 - map.clientWidth / 2;
    map.scrollTo({ left: Math.max(0, left), behavior: motion ? "smooth" : "auto" });
  }, [selectedId, motion]);
  return <div ref={viewport} className="gym-map" aria-label="训练馆二维地图">
    <div className="gym-map-floor" style={{minWidth: room.columns * 168, minHeight: room.rows * 188}}>
      <div className="gym-map-zones" aria-hidden="true">
        <span className="gym-map-zone-band is-strength" />
        <span className="gym-map-zone-band is-aisle" />
        <span className={`gym-map-zone-band is-cardio${hasCardio ? "" : " is-empty"}`} />
      </div>
      <span className="gym-map-zone"><Dumbbell size={16}/>力量训练区</span>
      {hasCardio ? <span className="gym-map-zone is-cardio">有氧区</span> : null}
      <span className="gym-map-entry"><ChevronsUp size={13}/>入口<ChevronsUp size={13}/></span>
      <ul className="gym-map-legend" aria-label="图例">
        <li><i className="is-machine" /><span>器械</span></li>
        <li><i className="is-selected" /><span>已选中</span></li>
        <li><i className="is-coach" /><span>教练</span></li>
      </ul>
      <i className="gym-map-plant plant-one" aria-hidden="true"/><i className="gym-map-plant plant-two" aria-hidden="true"/>
      {machines.map((machine, index) => <button
        type="button" key={machine.id} data-machine-id={machine.id}
        className={`gym-map-machine${selectedId === machine.id ? " is-selected" : ""}${CARDIO.has(machine.kind) ? " is-cardio" : ""}`}
        style={{ left: `${(machine.x / room.width + 0.5) * 100}%`, top: `${(machine.z / room.depth + 0.5) * 100}%` }}
        aria-label={`地图选择${machine.name}`} aria-pressed={selectedId === machine.id} onClick={() => onSelect(machine.id)}
      ><span className="gym-map-number">{String(index + 1).padStart(2, "0")}</span><EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/><span className="gym-map-name">{machine.name}</span>
      </button>)}
      {selected && showCoach ? <span className="gym-map-coach" data-placement={selectedTop > 68 ? "above" : "below"} aria-label={`肌肉马教练已移动到${selected.name}`} style={{ left: `${(selected.x / room.width + 0.5) * 100}%`, top: `${selectedTop}%` }}>
        <img src={assetPath("/gym-assets/horse-coach/map-avatar.png")} alt="肌肉马教练" />
      </span> : null}
    </div>
  </div>;
}
