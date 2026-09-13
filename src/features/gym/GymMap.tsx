import { type GymMachine, type GymRoom } from "./demo";
import { Dumbbell, UserRound, ChevronsUp } from "lucide-react";
import { EquipmentArtwork } from "./EquipmentArtwork";

export function GymMap({ selectedId, onSelect, showCoach, machines, room }: { machines: readonly GymMachine[]; room: GymRoom; selectedId: string | null; onSelect: (id: string) => void; showCoach: boolean }) {
  return <div className="gym-map" aria-label="训练工作室二维地图">
    <div className="gym-map-floor" style={{minWidth: room.columns * 160, minHeight: room.rows * 180}}>
      <span className="gym-map-zone"><Dumbbell size={16}/>力量训练区</span>
      <span className="gym-map-entry"><ChevronsUp size={13}/>入口<ChevronsUp size={13}/></span>
      <i className="gym-map-plant plant-one" aria-hidden="true"/><i className="gym-map-plant plant-two" aria-hidden="true"/>
      {machines.map((machine, index) => <button
        type="button" key={machine.id} className={`gym-map-machine ${selectedId === machine.id ? "is-selected" : ""}`}
        style={{ left: `${(machine.x / room.width + 0.5) * 100}%`, top: `${(machine.z / room.depth + 0.5) * 100}%` }}
        aria-label={`地图选择${machine.name}`} aria-pressed={selectedId === machine.id} onClick={() => onSelect(machine.id)}
      ><span className="gym-map-number">{String(index + 1).padStart(2, "0")}</span><EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/><span className="gym-map-name">{machine.name}</span>
        {selectedId === machine.id && showCoach ? <span className="gym-map-coach" aria-label="引导教练"><UserRound size={13}/>教练</span> : null}
      </button>)}
    </div>
  </div>;
}
