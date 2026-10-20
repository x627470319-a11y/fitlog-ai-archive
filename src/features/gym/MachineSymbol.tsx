import type { MachineKind } from "./demo";
import { DETAILED_SIZES } from "./equipmentKinds";

// Code-native equipment silhouettes, shared by the map and accessible picker.
export function MachineSymbol({ kind }: { kind: MachineKind }) {
  return <svg viewBox="0 0 64 54" fill="none" aria-hidden="true" className="gym-machine-symbol">
    <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {kind in DETAILED_SIZES ? <>
        {kind === "bike" || kind === "air-bike" || kind === "elliptical" ? <><circle cx="18" cy="39" r="9"/><path d="M18 39l13-21 12 21H18m13-21h8m-5-2V9h13M43 39l7-13M27 13h10"/></>
          : kind === "rower" ? <><circle cx="16" cy="30" r="11"/><path d="M18 42h39M30 34h17m-9 0v8M19 19V8h10"/></>
          : kind === "stairs" ? <path d="M10 48h45V10H43v10H32v10H21v10H10zM9 34V8h44"/>
          : kind === "ski" || kind === "bodyweight" || kind === "assisted-pullup" ? <><path d="M12 48V7h40v41M8 48h48M17 9v17m30-17v17"/><path d="M20 36h24" stroke="#18b875" strokeWidth="6"/></>
          : kind === "leg-press" || kind === "hack-squat" || kind === "roman-chair" || kind === "tbar-row" ? <><path d="M8 48h48M16 44L43 9m-7 35L53 13M12 36h14m14-22h13"/><path d="M25 32l8-12" stroke="#18b875" strokeWidth="8"/></>
          : <><path d="M12 48V8h15v40M8 48h48M38 44V31m-5-15h19v14M30 25l-2-9M47 32l9 8"/><path d="M33 33h17M34 18v9" stroke="#18b875" strokeWidth="5"/></>}
      </> : null}
      {kind === "dumbbells" ? <><path d="M10 46V17h44v29M10 33h44M8 47h8m32 0h8" />{[20, 32, 44].map(x => <g key={x}><path d={`M${x - 3} 12v10m6-10v10m-6-5h6M${x - 3} 29v10m6-10v10m-6-5h6`} /></g>)}</> : null}
      {kind === "bench" ? <><path d="M12 28h40v7H12zM21 36v12m23-12v12M14 48h13m10 0h14" /><path d="M14 25h26" stroke="#18b875" strokeWidth="6" /></> : null}
      {kind === "squat" || kind === "smith" ? <><path d="M14 48V7h36v41M14 7l7 5h22l7-5M10 48h12m21 0h12M7 27h50M10 21v12m44-12v12" />{kind === "smith" ? <path d="M21 12v34m22-34v34" stroke="#18b875" /> : <path d="M14 17h5m26 0h5" />}</> : null}
      {kind === "lat" ? <><path d="M17 48V7h25v13M26 20l16-5 12 5M42 21v16M15 48h38M36 37v11" /><path d="M30 34h17" stroke="#18b875" strokeWidth="6" /><path d="M21 16v23" strokeWidth="7" /></> : null}
      {kind === "row" ? <><path d="M10 46V10h13v36M10 46h44M22 23h24M43 20v6M42 36v10" /><path d="M36 33h15" stroke="#18b875" strokeWidth="6" /><path d="M15 18v16" strokeWidth="5" /></> : null}
      {kind === "cable" ? <><path d="M9 48V8h46v40M7 48h10m32 0h10M16 13v25m32-25v25M16 25l8 6m24-6-8 6M22 29v6m20-6v6" /><path d="M12 34v8m40-8v8" stroke="#18b875" strokeWidth="5" /></> : null}
      {kind === "mat" ? <><rect x="5" y="34" width="54" height="13" rx="4" /><circle cx="49" cy="17" r="3.5" fill="currentColor" stroke="none"/><path d="M44 21L28 26 13 31M43 22l1 11" /><path d="M9 44h46" stroke="#18b875" strokeWidth="4" /></> : null}
      {kind === "pullup" ? <><path d="M14 48V8h36v40M8 48h12m24 0h12M10 10h44" /><circle cx="32" cy="22" r="3.5" fill="currentColor" stroke="none"/><path d="M26 10l3 9m9-9l-3 9M32 26v12m0 0l-4 8m4-8l4 8" /></> : null}
      {kind === "generic" ? <><path d="M12 47V9h40v38M8 48h48M25 35v12M40 35v12" /><path d="M23 31h20M26 16h16v12H26z" stroke="#18b875" /></> : null}
      {kind === "treadmill" ? <><path d="M17 48h33l-7-21H10zM16 46l-6-27 4-10h26l3 18M14 10l4 10h22M19 25h13" /><path d="M19 31h20l4 11H22z" fill="#18b875" stroke="none" /></> : null}
    </g>
  </svg>;
}
