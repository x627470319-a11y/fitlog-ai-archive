"use client";
import { useState } from "react";
import { gymAsset, gymAssetUrl } from "./assets";
import { assetPath } from "@/lib/shared/basePath";
import { MachineSymbol } from "./MachineSymbol";
import type { MachineKind } from "./demo";
import { Activity, CircleHelp, Dumbbell, Footprints, PersonStanding, StretchHorizontal } from "lucide-react";



const SINGLE_IMAGES: Record<string, string> = {
  dumbbells: "dumbbells", bench: "adjustable-bench", squat: "squat", smith: "smith",
  row: "seated-row", treadmill: "treadmill",
  "equipment:哑铃": "dumbbells", "equipment:杠铃": "barbell",
  "equipment:平板凳": "flat-bench", "equipment:平板训练凳": "flat-bench",
  "equipment:可调训练凳": "adjustable-bench", "equipment:杠铃片架": "plates",
  "equipment:壶铃": "kettlebells", "equipment:壶铃架": "kettlebells",
  "equipment:六角杠": "trap-bar", "equipment:六角杠铃": "trap-bar",
  "equipment:划船机": "rowing-machine", "equipment:动感单车": "spin-bike",
  "equipment:风阻单车": "air-bike", "equipment:椭圆机": "elliptical",
  "equipment:爬楼机": "stair-climber", "equipment:登山机": "stair-climber",
  "equipment:滑雪机": "ski-erg", "equipment:弧形跑步机": "curved-treadmill",
  "equipment:腿弯举机": "leg-curl",
};

function EquipmentFallback({kind, name}: {kind: MachineKind; name: string}) {
  if (kind !== "generic") return <MachineSymbol kind={kind}/>;
  const Icon = /弹力带|拉伸|瑜伽/.test(name) ? StretchHorizontal
    : /自重|单杠|双杠/.test(name) ? PersonStanding
    : /跑|步|登山|爬楼/.test(name) ? Footprints
    : /球|绳|有氧/.test(name) ? Activity
    : /机|架|铃|推|举|凳/.test(name) ? Dumbbell : CircleHelp;
  return <Icon className="gym-machine-symbol" strokeWidth={1.8}/>;
}

function ModelArtwork({kind,name}:{kind:MachineKind;name:string}) {
  // Pre-rendered thumbnail of the same 3D asset; no WebGL needed at runtime.
  const [failed,setFailed]=useState(false);
  return <span className={`gym-equipment-art ${failed?"is-symbol":"is-single"}`} aria-hidden="true" data-model-art={kind}>
    {failed?<EquipmentFallback kind={kind} name={name}/>:<img src={assetPath(gymAsset(kind).thumbnail)} alt="" draggable={false} loading="lazy" onError={()=>setFailed(true)}/>}
  </span>;
}
export function EquipmentArtwork({id, kind, name}: {id: string; kind: MachineKind; name: string}) {
  const single = SINGLE_IMAGES[id] ?? SINGLE_IMAGES[`equipment:${name}`];
  if (single) return <span className="gym-equipment-art is-single" aria-hidden="true">
    <img src={assetPath(gymAssetUrl(`/gym-assets/equipment/${single}.webp`))} alt="" draggable={false} loading="lazy"/>
  </span>;
  return <ModelArtwork kind={kind} name={name}/>;
}
