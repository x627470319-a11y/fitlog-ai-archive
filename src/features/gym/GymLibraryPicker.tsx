"use client";
import {useMemo, useState} from "react";
import {Plus, Search, X, Check} from "lucide-react";
import type {GymEquipment} from "./demo";
import {EquipmentArtwork} from "./EquipmentArtwork";

export function GymLibraryPicker({catalog, ids, onAdd, onClose}: {catalog: readonly GymEquipment[]; ids: readonly string[]; onAdd:(id:string)=>void; onClose:()=>void}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => catalog.filter(m => `${m.name} ${m.actions.map(a => a.name).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())), [query, catalog]);
  return <section className="gym-library" aria-label="训练库器械">
    <div className="gym-library-heading"><div><h2>从训练库添加</h2><p>选择器械后自动排列，关联动作来自现有训练库。</p></div><button type="button" aria-label="收起器械库" onClick={onClose}><X size={18}/></button></div>
    <label className="gym-library-search"><Search size={18}/><input autoFocus aria-label="搜索训练库器械或动作" placeholder="搜索器械或动作，例如胸推、腿举" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <p className="gym-library-count">{filtered.length} 类器械 / 训练区 · 场馆已添加 {ids.length} 类</p>
    <div className="gym-library-grid">{filtered.map(machine => {
      const added=ids.includes(machine.id);
      return <button type="button" key={machine.id} disabled={added} aria-label={`${added ? "已添加" : "添加"}${machine.name}`} onClick={()=>onAdd(machine.id)}>
        <EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/><span><strong>{machine.name}</strong><small>{machine.actions.length} 个库内动作{machine.kind === "generic" ? " · 通用模型" : ""}</small></span>{added ? <Check size={17}/> : <Plus size={17}/>}
      </button>;
    })}</div>
    {!filtered.length ? <p className="gym-empty">没有匹配的器械或动作，换个词试试。</p> : null}
  </section>;
}
