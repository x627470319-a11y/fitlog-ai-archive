import { MACHINES, ROOM, type MachineKind } from "./demo";
import { MachineSymbol } from "./MachineSymbol";

export function GymMap({ selectedId, onSelect, showCoach }: { selectedId: MachineKind | null; onSelect: (id: MachineKind) => void; showCoach: boolean }) {
  return <div className="gym-map" aria-label="训练工作室二维地图">
    <div className="gym-map-floor">
      <span className="gym-map-zone">力量训练区</span>
      <span className="gym-map-entry">入口</span>
      {MACHINES.map((machine, index) => <button
        type="button" key={machine.id} className={`gym-map-machine ${selectedId === machine.id ? "is-selected" : ""}`}
        style={{ left: `${(machine.x / ROOM.width + 0.5) * 100}%`, top: `${(machine.z / ROOM.depth + 0.5) * 100}%` }}
        aria-label={`地图选择${machine.name}`} aria-pressed={selectedId === machine.id} onClick={() => onSelect(machine.id)}
      ><span className="gym-map-number">{String(index + 1).padStart(2, "0")}</span><MachineSymbol kind={machine.id} /><span>{machine.name}</span>
        {selectedId === machine.id && showCoach ? <span className="gym-map-coach" aria-label="引导教练">教练</span> : null}
      </button>)}
    </div>
  </div>;
}
