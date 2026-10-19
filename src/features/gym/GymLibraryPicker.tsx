"use client";
import { useMemo, useState } from "react";
import { Plus, Search, X, Check, Sparkles } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import type { GymEquipment } from "./demo";
import { gymAsset, ZONE_LABELS, type AssetZone } from "./assets";
import { MachineSymbol } from "./MachineSymbol";

function Thumb({ machine }: { machine: GymEquipment }) {
  const [failed, setFailed] = useState(false);
  return <span className="gym-asset-thumb" aria-hidden="true">
    {failed ? <MachineSymbol kind={machine.kind} /> : <img src={assetPath(gymAsset(machine.kind).thumbnail)} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />}
  </span>;
}

// Equipment asset library: each entry is an independent asset (3D model, top icon, thumbnail, footprint).
export function GymLibraryPicker({ catalog, ids, onAdd, onClose }: { catalog: readonly GymEquipment[]; ids: readonly string[]; onAdd: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [zone, setZone] = useState<AssetZone | "all" | "featured">("all");
  const filtered = useMemo(() => catalog.filter(m => {
    const asset = gymAsset(m.kind);
    if (zone === "featured" ? !asset.featured : zone !== "all" && asset.zone !== zone) return false;
    return `${m.name} ${asset.label} ${m.actions.map(a => a.name).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a, b) => Number(gymAsset(b.kind).featured) - Number(gymAsset(a.kind).featured)), [query, zone, catalog]);
  const zones = (["all", "featured", "rack", "machine", "free", "cardio", "functional"] as const).filter(z => z === "all" || z === "featured" || catalog.some(m => gymAsset(m.kind).zone === z));
  return <section className="gym-library" aria-label="器材库">
    <div className="gym-library-heading"><div><h2>器材库</h2><p>每件器材都是独立素材：三维模型、俯视图标、缩略图和占地尺寸。添加后自动吸附到网格空位，只加载场地里用到的模型。</p></div><button type="button" aria-label="收起器材库" onClick={onClose}><X size={18} /></button></div>
    <label className="gym-library-search"><Search size={18} /><input autoFocus aria-label="搜索器材或动作" placeholder="搜索器材或动作，例如胸推、腿举" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="gym-library-tabs" role="tablist" aria-label="器材分类">
      {zones.map(z => <button key={z} type="button" role="tab" aria-selected={zone === z} onClick={() => setZone(z)}>{z === "all" ? "全部" : z === "featured" ? "常用精细" : ZONE_LABELS[z]}</button>)}
    </div>
    <p className="gym-library-count">{filtered.length} 件器材 / 训练区 · 场馆已摆放 {ids.length} 件</p>
    <div className="gym-library-grid">{filtered.map(machine => {
      const added = ids.includes(machine.id), asset = gymAsset(machine.kind);
      return <button type="button" key={machine.id} disabled={added} aria-label={`${added ? "已添加" : "添加"}${machine.name}`} onClick={() => onAdd(machine.id)}>
        <Thumb machine={machine} />
        <span><strong>{machine.name}</strong><small>{asset.footprint.w} × {asset.footprint.d} 米 · {machine.actions.length} 个动作</small>
          {asset.featured ? <em className="is-featured"><Sparkles size={11} />精细模型</em> : machine.kind === "generic" ? <em>通用模型</em> : <em>{ZONE_LABELS[asset.zone]}</em>}</span>
        {added ? <Check size={17} /> : <Plus size={17} />}
      </button>;
    })}</div>
    {!filtered.length ? <p className="gym-empty">没有匹配的器材，换个词试试。</p> : null}
  </section>;
}
