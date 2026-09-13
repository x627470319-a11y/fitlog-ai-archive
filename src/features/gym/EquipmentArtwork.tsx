import { assetPath } from "@/lib/shared/basePath";
import { MachineSymbol } from "./MachineSymbol";
import type { MachineKind } from "./demo";
import type { CoachMove } from "./coach";

type Crop = { file: string; sheetWidth: number; sheetHeight: number; x: number; y: number; width: number; height: number };

const ARTWORK: Record<string, Crop> = {
  squat: {file:"free-weights.png", sheetWidth:1448, sheetHeight:1086, x:23, y:338, width:589, height:511},
  smith: {file:"strength-machines.png", sheetWidth:1448, sheetHeight:1086, x:0, y:32, width:316, height:530},
  cable: {file:"strength-machines.png", sheetWidth:1448, sheetHeight:1086, x:297, y:27, width:358, height:541},
  lat: {file:"strength-machines.png", sheetWidth:1448, sheetHeight:1086, x:608, y:16, width:297, height:551},
  row: {file:"strength-machines.png", sheetWidth:1448, sheetHeight:1086, x:867, y:64, width:297, height:498},
  dumbbells: {file:"free-weights.png", sheetWidth:1448, sheetHeight:1086, x:12, y:17, width:618, height:338},
  bench: {file:"free-weights.png", sheetWidth:1448, sheetHeight:1086, x:583, y:4, width:485, height:355},
  treadmill: {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:0, y:26, width:525, height:394},
  "equipment:划船机": {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:23, y:520, width:496, height:459},
  "equipment:动感单车": {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:704, y:26, width:416, height:407},
  "equipment:椭圆机": {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:1080, y:17, width:358, height:442},
  "equipment:爬楼机": {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:433, y:481, width:427, height:537},
  "equipment:滑雪机": {file:"cardio.png", sheetWidth:1448, sheetHeight:1086, x:831, y:485, width:346, height:520},
  "equipment:壶铃": {file:"functional.png", sheetWidth:1448, sheetHeight:1086, x:508, y:17, width:450, height:329},
  "equipment:瑜伽垫": {file:"functional.png", sheetWidth:1448, sheetHeight:1086, x:0, y:260, width:589, height:329},
  "equipment:弹力带": {file:"functional.png", sheetWidth:1448, sheetHeight:1086, x:1166, y:260, width:277, height:312},
  "equipment:战绳": {file:"functional.png", sheetWidth:1448, sheetHeight:1086, x:751, y:589, width:462, height:372},
};

function artworkFor(id: string, kind: MachineKind) {
  return ARTWORK[id] ?? ARTWORK[kind];
}

export function EquipmentArtwork({id, kind, name}: {id: string; kind: MachineKind; name: string}) {
  const crop = artworkFor(id, kind);
  if (!crop) return <span className="gym-equipment-art is-symbol"><MachineSymbol kind={kind}/></span>;
  return <span className="gym-equipment-art" style={{aspectRatio:`${crop.width} / ${crop.height}`}}>
    <img
      src={assetPath(`/gym-assets/${crop.file}`)}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{
        width:`${crop.sheetWidth / crop.width * 100}%`,
        height:`${crop.sheetHeight / crop.height * 100}%`,
        left:`${-crop.x / crop.width * 100}%`,
        top:`${-crop.y / crop.height * 100}%`,
      }}
    />
  </span>;
}

const COACH_CROPS: Record<CoachMove, Omit<Crop, "file">> = {
  flex: {sheetWidth:1448, sheetHeight:1086, x:1137, y:489, width:306, height:489},
  curl: {sheetWidth:1448, sheetHeight:1086, x:704, y:13, width:416, height:416},
  squat: {sheetWidth:1448, sheetHeight:1086, x:23, y:13, width:364, height:416},
  press: {sheetWidth:1448, sheetHeight:1086, x:704, y:13, width:416, height:416},
};

export function CoachArtwork({move}: {move: CoachMove}) {
  const crop = COACH_CROPS[move];
  return <span className="gym-coach-art">
    <img src={assetPath("/gym-assets/coach-poses.png")} alt="" aria-hidden="true" draggable={false} style={{
      width:`${crop.sheetWidth / crop.width * 100}%`, height:`${crop.sheetHeight / crop.height * 100}%`,
      left:`${-crop.x / crop.width * 100}%`, top:`${-crop.y / crop.height * 100}%`,
    }}/>
  </span>;
}
