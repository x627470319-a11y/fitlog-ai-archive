"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, X, Check, Sparkles, MapPin, Layers } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import type { GymEquipment } from "./demo";
import { gymAsset, ZONE_LABELS, type AssetZone } from "./assets";
import { MachineSymbol } from "./MachineSymbol";
import { baseId } from "./layout";

function Thumb({ machine }: { machine: GymEquipment }) {
  const [failed, setFailed] = useState(false);
  return <span className="gym-asset-thumb" aria-hidden="true">
    {failed ? <MachineSymbol kind={machine.kind} /> : <img src={assetPath(gymAsset(machine.kind).thumbnail)} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />}
  </span>;
}

// Equipment asset library: each entry is an independent asset (3D model, top icon, thumbnail, footprint).
export function GymLibraryPicker({ catalog, ids, onAdd, onLocate, onClose }: { catalog: readonly GymEquipment[]; ids: readonly string[]; onAdd: (id: string) => void; onLocate?: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  // QA #14: only auto-focus with a mouse/trackpad; on phones it pops the keyboard over the list.
  useEffect(() => { if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) searchRef.current?.focus({ preventScroll: true }); }, []);
  const placedCount = (id: string) => ids.filter(x => baseId(x) === id).length;
  const q = query.trim().toLowerCase();
  // Exercise hits: show which zone / equipment each matching exercise lives on, so it can be added directly.
  const actionHits = useMemo(() => !q ? [] : catalog.flatMap(machine => machine.actions.filter(a => a.name.toLowerCase().includes(q)).map(action => ({ action, machine })))
    .sort((a, b) => Number(b.action.name.toLowerCase() === q) - Number(a.action.name.toLowerCase() === q) || a.action.name.length - b.action.name.length).slice(0, 8), [q, catalog]);
  const [zone, setZone] = useState<AssetZone | "all" | "featured">("all");
  const filtered = useMemo(() => catalog.filter(m => {
    const asset = gymAsset(m.kind);
    if (zone === "featured" ? !asset.featured : zone !== "all" && asset.zone !== zone) return false;
    return `${m.name} ${asset.label} ${m.actions.map(a => a.name).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a, b) => Number(gymAsset(b.kind).featured) - Number(gymAsset(a.kind).featured)), [query, zone, catalog]);
  const zones = (["all", "featured", "rack", "machine", "free", "cardio", "functional"] as const).filter(z => z === "all" || z === "featured" || catalog.some(m => gymAsset(m.kind).zone === z));
  return <section className="gym-library" aria-label="器材库">
    <div className="gym-library-heading"><div><h2>器材库</h2><p>每件器材都是独立素材：三维模型、俯视图标、缩略图和占地尺寸。添加后自动吸附到网格空位，只加载场地里用到的模型。</p></div><button type="button" aria-label="收起器材库" onClick={onClose}><X size={18} /></button></div>
    <label className="gym-library-search"><Search size={18} /><input ref={searchRef} type="search" enterKeyHint="search" aria-label="搜索器材或动作" placeholder="搜索器材或动作，例如胸推、腿举" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="gym-library-tabs" role="tablist" aria-label="器材分类">
      {zones.map(z => <button key={z} type="button" role="tab" aria-selected={zone === z} onClick={() => setZone(z)}>{z === "all" ? "全部" : z === "featured" ? "常用精细" : ZONE_LABELS[z]}</button>)}
    </div>
    {actionHits.length ? <div className="gym-library-actions" aria-label="匹配的动作">
      <p>匹配的动作 · 在哪个训练区做</p>
      <ul>{actionHits.map(({ action, machine }) => {
        const asset = gymAsset(machine.kind), count = placedCount(machine.id), canAdd = asset.multi || !count;
        return <li key={`${machine.id}:${action.id}`}>
          <Thumb machine={machine} />
          <span><strong>{action.name}</strong><small><MapPin size={12} />{machine.name} · {ZONE_LABELS[asset.zone]}{count ? ` · 场馆已有 ${count} ${machine.kind === "mat" ? "块" : asset.multi ? "个" : "件"}` : ""}</small></span>
          {canAdd ? <button type="button" className="is-add" aria-label={`添加${machine.name}（${action.name}）`} onClick={() => onAdd(machine.id)}><Plus size={15} />{count ? (machine.kind === "mat" ? "再加一块" : "再加一个") : "添加"}</button>
            : <button type="button" aria-label={`定位${machine.name}（${action.name}）`} onClick={() => onLocate?.(machine.id)}><MapPin size={15} />定位</button>}
        </li>;
      })}</ul>
    </div> : null}
    <p className="gym-library-count">{filtered.length} 件器材 / 训练区 · 场馆已摆放 {ids.length} 件</p>
    <div className="gym-library-grid">{filtered.map(machine => {
      const asset = gymAsset(machine.kind), count = placedCount(machine.id), added = count > 0 && !asset.multi;
      return <button type="button" key={machine.id} disabled={added} aria-label={`${added ? "已添加" : "添加"}${machine.name}`} onClick={() => onAdd(machine.id)}>
        <Thumb machine={machine} />
        <span><strong>{machine.name}</strong><small>{asset.footprint.w} × {asset.footprint.d} 米 · {machine.actions.length} 个动作</small>
          {asset.multi ? <em className="is-multi"><Layers size={11} />{machine.kind === "mat" ? "可放多块" : "可放多个"}{count ? ` · 已放 ${count}` : ""}</em> : asset.featured ? <em className="is-featured"><Sparkles size={11} />精细模型</em> : machine.kind === "generic" ? <em>通用模型</em> : <em>{ZONE_LABELS[asset.zone]}</em>}</span>
        {added ? <Check size={17} /> : <Plus size={17} />}
      </button>;
    })}</div>
    {!filtered.length ? <p className="gym-empty">没有匹配的器材，换个词试试。</p> : null}
  </section>;
}
