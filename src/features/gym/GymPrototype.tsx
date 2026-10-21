"use client";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Box, Check, ChevronRight, Dumbbell, Home, Info, Map, MapPin, PlayCircle, RotateCcw, X, Plus, Trash2, Undo2, Save, Move, RotateCw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, LayoutGrid, PersonStanding } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { TrainingViews } from "@/components/TrainingViews";
import { type DemoSet, type GymMachine } from "./demo";
import { autoPlace, catalogMap, footprintCells, instanceNumber, nextInstanceId, placeLayout, placementProblem, PROBLEM_TEXT, tidyLayout, type LayoutItem, type Rot } from "./layout";
import { planWalk, sampleWalk, type CoachWalk } from "./nav";
import { gymAsset, ZONE_LABELS } from "./assets";
import { demoSpec, type DemoName } from "./demos";
import { demoForAction } from "./actionDemo";
import { GymMap } from "./GymMap";
import { GymScene } from "./GymScene";
import { EquipmentArtwork } from "./EquipmentArtwork";
import { useGymLibrary } from "./useGymLibrary";
import { GymLibraryPicker } from "./GymLibraryPicker";
import "./gym.css";
import "./gym-redo.css";
import "./gym-qa.css";
import "./gym-mobile.css";

export function GymPrototype() {
  const library = useGymLibrary();
  const [showLibrary, setShowLibrary] = useState(false);
  const [removed, setRemoved] = useState<{item: LayoutItem; name: string} | null>(null);
  const [editMessage, setEditMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const catalogById = useMemo(() => catalogMap(library.catalog), [library.catalog]);
  const {machines, room} = useMemo(() => placeLayout(library.layout, library.catalog), [library.layout, library.catalog]);
  const ids = useMemo(() => library.layout.items.map(item => item.id), [library.layout]);
  const [view, setView] = useState<"2d" | "3d">("3d");
  const [resetKey, setResetKey] = useState(0);
  const backToOverview = () => { setFocusId(null); setResetKey(k => k + 1); };
  const [exitingView, setExitingView] = useState<"2d" | "3d" | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>("lat");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [motion, setMotion] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [showCoach, setShowCoach] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [records, setRecords] = useState<DemoSet[]>([]);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync(); query.addEventListener("change", sync); return () => query.removeEventListener("change", sync);
  }, []);
  const animate = motion && !reducedMotion;
  useEffect(() => {
    if (!exitingView) return;
    const timer = window.setTimeout(() => setExitingView(null), 500);
    return () => window.clearTimeout(timer);
  }, [exitingView, view]);
  function switchView(next: "2d" | "3d") {
    if (next === view) return;
    setExitingView(animate ? view : null); setView(next);
    if (next === "3d") setUnavailable(false);
  }
  const selectMachine = useCallback((id: string) => { setSelectedId(id); setFocusId(id); }, []);
  const fallBack = useCallback(() => { setUnavailable(true); setExitingView(null); setView("2d"); }, []);
  const addRecord = useCallback((record: Omit<DemoSet, "id">) => {
    setRecords(current => [...current, { ...record, id: (current.at(-1)?.id ?? 0) + 1 }]);
  }, []);
  const selected = machines.find(machine => machine.id === selectedId) ?? machines[0];
  const activeId = selected?.id ?? null;
  const activeFocus = machines.some(m => m.id === focusId) ? focusId : null;

  // QA2 #3: remember the action picked per machine so the coach demonstrates that exercise.
  const [actionByMachine, setActionByMachine] = useState<Record<string, string>>({});
  const selectedActionName = selected ? (selected.actions.find(a => a.id === actionByMachine[selected.id]) ?? selected.actions[0])?.name : undefined;
  const selectedDemo: DemoName | undefined = selected ? demoForAction(selected.kind, gymAsset(selected.kind).demo, selectedActionName) : undefined;
  const pickAction = useCallback((machineId: string, actionId: string) => setActionByMachine(current => ({ ...current, [machineId]: actionId })), []);

  // Coach walk: one timeline shared by the 2D map and the 3D scene.
  const [walk, setWalk] = useState<CoachWalk>(() => planWalk({ x: 0, z: 0 }, undefined, [], { width: 1, depth: 1, lengthCells: 2, depthCells: 2, aisle: { z0: 0, z1: 0 }, entrance: { x: 0, z: 0 } }, 0));
  const walkRef = useRef(walk); walkRef.current = walk;
  const plannedFor = useRef<string>("");
  useEffect(() => {
    if (library.loading || library.error) return;
    const target = machines.find(m => m.id === activeId);
    const key = target ? `${target.id}:${target.col}:${target.row}:${target.rot}:${selectedDemo}` : `none:${room.width}`;
    if (plannedFor.current === key) return;
    const first = plannedFor.current === "";
    plannedFor.current = key;
    const now = performance.now();
    const from = first ? { x: room.entrance.x - 0.5, z: room.entrance.z } : sampleWalk(walkRef.current, now, animate);
    setWalk(planWalk({ x: from.x, z: from.z }, target, machines, room, now, selectedDemo));
  }, [activeId, machines, room, animate, library.loading, library.error, selectedDemo]);

  function commit(items: LayoutItem[], length = library.layout.length) { library.update({ length, items }); }
  function tryPlace(item: LayoutItem): string | null {
    const layout = library.layout;
    const problem = placementProblem(item, layout, catalogById);
    if (problem) return PROBLEM_TEXT[problem];
    commit(layout.items.map(x => x.id === item.id ? item : x));
    return null;
  }
  const checkMove = useCallback((id: string, col: number, row: number) => {
    const item = library.layout.items.find(x => x.id === id); if (!item) return null;
    const problem = placementProblem({ ...item, col, row }, library.layout, catalogById);
    return problem ? `放不下：${PROBLEM_TEXT[problem]}` : null;
  }, [library.layout, catalogById]);
  const moveTo = useCallback((id: string, col: number, row: number) => {
    const item = library.layout.items.find(x => x.id === id); if (!item) return;
    const problem = tryPlace({ ...item, col, row });
    setEditMessage(problem ? `没有移动：${problem}。` : `已移动${catalogById.get(id)?.name}，吸附到 0.5 米网格。`);
    setSelectedId(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library.layout, catalogById]);
  function nudge(dc: number, dr: number) {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id); if (!item) return;
    // Jump over blocked cells so a machine can hop past the aisle or a neighbour.
    for (let step = 1; step <= 12; step++) {
      const candidate = { ...item, col: item.col + dc * step, row: item.row + dr * step };
      if (!placementProblem(candidate, library.layout, catalogById)) { commit(library.layout.items.map(x => x.id === item.id ? candidate : x)); setEditMessage(`已移动${selected.name} ${step * 0.5} 米。`); return; }
    }
    setEditMessage(`${selected.name}这个方向放不下了（场地边界、通道或间距不足）。`);
  }
  function rotate() {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id), equipment = catalogById.get(selected.id); if (!item || !equipment) return;
    const rot = (item.rot + 1) % 4 as Rot;
    const before = footprintCells(equipment, item.rot), after = footprintCells(equipment, rot);
    const col = item.col + Math.round((before.w - after.w) / 2), row = item.row + Math.round((before.d - after.d) / 2);
    const offsets = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2], [-2, 0], [2, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]];
    for (const [dc, dr] of offsets) {
      const candidate = { ...item, rot, col: col + dc, row: row + dr };
      if (!placementProblem(candidate, library.layout, catalogById)) { commit(library.layout.items.map(x => x.id === item.id ? candidate : x)); setEditMessage(`已将${selected.name}旋转 90°。`); return; }
    }
    setEditMessage(`${selected.name}旋转后放不下，请先移到更空的位置。`);
  }
  function tidy() { library.update(tidyLayout(library.layout, catalogById)); setEditMessage("已按固定间距重新整理，并收紧场地长度。"); }
  function addMachine(equipmentId: string) {
    const equipment = catalogById.get(equipmentId); if (!equipment) return;
    // Multi-instance assets (floor mats) get a fresh placement id each time: mat, mat#2, …
    const id = nextInstanceId(equipment, ids); if (!id) return;
    const next = autoPlace([id], library.layout, catalogById);
    if (!next.items.some(item => item.id === id)) { setEditMessage(`场地已满，放不下${equipment.name}。`); return; }
    library.update(next); setSelectedId(id); setFocusId(null);
    if (removed?.item.id === id) setRemoved(null);
    const grew = next.length > library.layout.length, n = instanceNumber(id);
    setEditMessage(`已添加${equipment.name}${n > 1 ? ` ${n}` : ""}，吸附到最近的空位${grew ? "，场地已加长" : ""}。`);
  }
  function locateMachine(equipmentId: string) {
    const placed = machines.find(m => m.id === equipmentId); if (!placed) return;
    setShowLibrary(false); selectMachine(placed.id); setEditMessage(`${placed.name}已在场馆里，已为你定位。`);
  }
  function removeMachine() {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id); if (!item) return;
    const next = library.layout.items.filter(x => x.id !== selected.id);
    setRemoved({ item, name: selected.name });
    commit(next); setSelectedId(next[0]?.id ?? null); setFocusId(null);
    setEditMessage(`已从场馆移除${selected.name}，训练库和记录保留。`);
  }
  function undoRemove() {
    if (!removed || ids.includes(removed.item.id)) return;
    const ok = !placementProblem(removed.item, library.layout, catalogById);
    library.update(ok ? { ...library.layout, items: [...library.layout.items, removed.item] } : autoPlace([removed.item.id], library.layout, catalogById));
    setSelectedId(removed.item.id); setFocusId(null); setRemoved(null); setEditMessage(ok ? "已恢复器械到原位置。" : "已恢复器械，原位置被占用，已放到最近的空位。");
  }
  const sceneState = useMemo(() => ({ selectedId: activeId, focusId: activeFocus, motion: animate, showCoach, walk, editing }), [activeId, activeFocus, animate, showCoach, walk, editing]);
  return <div className="page-stack gym-page" data-motion={animate}>
    <PageHeader title="我的训练馆" description="点选熟悉的器械，开始今天的训练。" />
    <div className="gym-intro"><TrainingViews active="gym" /><p><Info size={15} />布局保存到账号 · 试记仅本页演示 · 预览版</p></div>
    <section className="gym-workspace" aria-label="训练馆体验样机">
      <div className="gym-toolbar">
        <strong className="gym-room-title"><Box size={20} />我的场馆 <small>{library.loading ? "读取中…" : `${machines.length} 件器材 · ${room.width} × ${room.depth} 米`}</small></strong>
        <div className="gym-view-switch" role="group" aria-label="地图视图">
          <button type="button" aria-pressed={view === "2d"} onClick={() => switchView("2d")}><Map size={17} />2D 地图</button>
          <button type="button" aria-pressed={view === "3d"} onClick={() => switchView("3d")}><Box size={17} />3D 场馆</button>
        </div>
        <button type="button" className="gym-overview" onClick={backToOverview}><Home size={17} />回到全馆</button>
        <label className="gym-toggle"><input type="checkbox" checked={motion && !reducedMotion} disabled={reducedMotion} onChange={event => setMotion(event.target.checked)} />动效</label>
        <label className="gym-toggle"><input type="checkbox" checked={showCoach} onChange={event => setShowCoach(event.target.checked)} />教练</label>
      </div>
      <div className="gym-manage"><button type="button" className="gym-add-button" disabled={library.loading || Boolean(library.error)} aria-expanded={showLibrary} onClick={() => setShowLibrary(v => !v)}><Plus size={17}/>器材库</button><button type="button" className={`gym-edit-button${editing ? " is-active" : ""}`} aria-pressed={editing} disabled={library.loading || Boolean(library.error)} onClick={() => setEditing(v => !v)}><Move size={17}/>{editing ? "完成摆放" : "调整摆放"}</button>{editing ? <button type="button" className="gym-tidy-button" onClick={tidy}><LayoutGrid size={17}/>自动整理</button> : null}<button type="button" className="gym-save-button" disabled={library.loading || Boolean(library.error) || library.saving} onClick={async () => { if (await library.save()) setShowLibrary(false); }}><Save size={17}/>{library.saving ? "保存中…" : "保存场馆"}</button><div className="gym-manage-status"><span className={`gym-save-badge ${library.dirty ? "is-dirty" : ""}`}>{library.loading ? "读取中" : library.error ? "未加载" : library.saving ? "保存中" : library.dirty ? "未保存" : "已保存"}</span><p role="status">{library.saveMessage}</p></div></div>
      {library.loading ? <p className="gym-notice" role="status">正在读取训练库和场馆布局…</p> : null}
      {library.error ? <div className="gym-notice" role="alert">{library.error}<button type="button" onClick={library.retry}>重新加载</button></div> : null}
      {showLibrary && !library.loading && !library.error ? <GymLibraryPicker catalog={library.catalog} ids={ids} onAdd={addMachine} onLocate={locateMachine} onClose={() => setShowLibrary(false)}/> : null}
      <div className="gym-edit-status" role="status">{editMessage}{removed ? <button type="button" onClick={undoRemove}><Undo2 size={15}/>撤销移除</button> : null}</div>
      {unavailable ? <p className="gym-notice" role="status">三维视图暂不可用，已切换到 2D 地图，仍可点选器械和试记。</p> : null}
      {reducedMotion ? <p className="gym-notice">已跟随系统减少动态效果。</p> : null}
      {!library.loading && !library.error ? <div className="gym-columns">
        <section className="gym-stage" aria-label="场馆地图">
          {<div className={`gym-viewport${view === "2d" && machines.length ? " is-map" : ""}`}>
            {(["3d", "2d"] as const).map(layer => view === layer || (animate && exitingView === layer) ? <div key={layer} className={`gym-view-layer ${view === layer ? "is-active" : "is-exiting"}`} aria-hidden={view !== layer} inert={view !== layer}>
              {layer === "3d" ? <GymScene machines={machines} room={room} state={sceneState} onSelect={selectMachine} onUnavailable={fallBack} resetKey={resetKey} /> : <GymMap machines={machines} room={room} selectedId={activeId} onSelect={selectMachine} showCoach={showCoach && !editing} motion={animate} walk={walk} editing={editing} checkMove={checkMove} onMove={moveTo} />}
            </div> : null)}
            {/* Mobile #11: view switch + overview float on the map corner (the toolbar row is hidden on phones). */}
            <div className="gym-float-view" role="group" aria-label="地图视图（悬浮）">
              <button type="button" aria-pressed={view === "3d"} onClick={() => switchView("3d")}>3D</button>
              <button type="button" aria-pressed={view === "2d"} onClick={() => switchView("2d")}>2D</button>
              <button type="button" aria-label="回到全馆" onClick={backToOverview}><Home size={18} /></button>
            </div>
            {/* Mobile #14: placement controls sit on the map, in thumb reach, while a machine is being moved. */}
            {editing && selected ? <div className="gym-float-edit" role="toolbar" aria-label="摆放微调">
              <button type="button" aria-label="向左移动 0.5 米" onClick={() => nudge(-1, 0)}><ArrowLeft size={20}/></button>
              <button type="button" aria-label="向上移动 0.5 米" onClick={() => nudge(0, -1)}><ArrowUp size={20}/></button>
              <button type="button" aria-label="向下移动 0.5 米" onClick={() => nudge(0, 1)}><ArrowDown size={20}/></button>
              <button type="button" aria-label="向右移动 0.5 米" onClick={() => nudge(1, 0)}><ArrowRight size={20}/></button>
              <button type="button" aria-label="旋转 90°" onClick={rotate}><RotateCw size={20}/></button>
              <button type="button" className="gym-float-done" onClick={() => setEditing(false)}><Check size={18}/>完成</button>
            </div> : null}
            {!machines.length ? <div className="gym-empty-overlay"><Box size={30}/><h2>空场地 {room.width} × {room.depth} 米</h2><p>从器材库挑选常用器材，会自动吸附到网格空位并留出通道。</p><button type="button" onClick={() => setShowLibrary(true)}>打开器材库</button></div> : null}
          </div>}
          <div className="gym-picker-wrap"><div className="gym-picker-head"><div><strong><Dumbbell size={18}/>器械选择</strong><span>点击器械，快速定位</span></div><small><MapPin size={15}/>当前区域：{selected ? ZONE_LABELS[gymAsset(selected.kind).zone] : "全馆"}</small></div>
            <div className="gym-picker" role="group" aria-label="选择器械">
              {machines.map((machine, index) => <button type="button" key={machine.id} aria-pressed={activeId === machine.id} aria-label={`选择${machine.name}`} onClick={() => selectMachine(machine.id)}>
                <span className="gym-picker-number">{String(index + 1).padStart(2, "0")}</span><EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/><strong title={machine.name}>{machine.name}</strong><ChevronRight className="gym-picker-arrow" size={17}/>
              </button>)}
            </div>
          </div>
          <p className="gym-map-caption">{editing ? (view === "2d" ? "拖动器材吸附到 0.5 米网格；红色表示放不下。也可用摆放按钮移动、旋转。" : "网格已显示。用摆放按钮移动、旋转选中的器材，或切到 2D 拖动。") : view === "2d" ? "网格地图：教练沿通道绕开器材走到所选器械。可左右滑动查看。" : "点选编号或下方器械，教练会走过去演示，镜头同时靠近。"}</p>
        </section>
        {selected ? <MachinePanel key={selected.id} actionId={actionByMachine[selected.id] ?? selected.actions[0]?.id} onPickAction={pickAction} demoName={selectedDemo ?? gymAsset(selected.kind).demo} onRemove={removeMachine} machine={selected} showCoach={showCoach} records={records} onAdd={addRecord} editing={editing} onNudge={nudge} onRotate={rotate} /> : null}
      </div> : null}
    </section>
    <section className="gym-session" aria-label="本页演示记录">
      <div><strong>本页演示记录 <span data-testid="demo-total">{records.length} 组</span></strong><p>仅本页有效，刷新或离开页面后清空；不会计入训练历史。</p></div>
      <button type="button" disabled={!records.length} onClick={() => setRecords([])}><RotateCcw size={15} />清空演示</button>
      {records.length ? <ul>{records.slice(-6).reverse().map(record => <li key={record.id}><Check size={15} /><span>{record.machineName} · {record.actionName}</span><b>{formatDemoSet(record)}</b></li>)}</ul> : null}
    </section>
  </div>;
}

function formatDemoSet(record: DemoSet) {
  switch (record.mode) {
    case "timed": return `${record.minutes} 分钟`;
    case "hold": return `${record.seconds} 秒`;
    case "reps": return `徒手 × ${record.reps} 次`;
    default: return record.timed ? `${record.minutes} 分钟` : `${record.weight} kg × ${record.reps} 次`;
  }
}

function MachinePanel({ actionId, onPickAction, demoName, machine, showCoach, records, onAdd, onRemove, editing, onNudge, onRotate }: { actionId: string; onPickAction: (machineId: string, actionId: string) => void; demoName: DemoName; editing: boolean; onNudge: (dc: number, dr: number) => void; onRotate: () => void; onRemove: () => void; machine: GymMachine; showCoach: boolean; records: DemoSet[]; onAdd: (record: Omit<DemoSet, "id">) => void }) {
  const setActionId = (id: string) => onPickAction(machine.id, id);
  const [weight, setWeight] = useState("0"), [reps, setReps] = useState("10"), [minutes, setMinutes] = useState("5"), [seconds, setSeconds] = useState("30");
  const [showTeaching, setShowTeaching] = useState(false), [message, setMessage] = useState("");
  const action = machine.actions.find(item => item.id === actionId) ?? machine.actions[0];
  const count = records.filter(record => record.machineId === machine.id && record.actionId === actionId).length;
  const mode = action.mode ?? (action.timed ? "timed" : "load");
  const demo = demoSpec(demoName);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (records.length >= 200) { setMessage("本页演示已达 200 组，请清空后继续体验。"); return; }
    const w = mode === "load" ? Number(weight) : 0, r = Number(reps), m = Number(minutes), sec = Number(seconds);
    const validReps = Number.isInteger(r) && r >= 1 && r <= 500;
    const invalid = mode === "timed" ? !Number.isFinite(m) || m <= 0 || m > 600
      : mode === "hold" ? !Number.isInteger(sec) || sec < 1 || sec > 3600
      : mode === "reps" ? !validReps
      : !Number.isFinite(w) || w < 0 || w > 1000 || !validReps;
    if (invalid) { setMessage("请填写有效的演示数值。"); return; }
    onAdd({ machineId: machine.id, machineName: machine.name, timed: mode === "timed", mode, actionId, actionName: action.name, weight: w, reps: mode === "load" || mode === "reps" ? r : 0, minutes: mode === "timed" ? m : 0, seconds: mode === "hold" ? sec : 0 });
    setMessage(`已试记「${action.name}」一组，仅保留在本页。`);
  }
  return <aside className="gym-detail" aria-label="器械动作面板">
    <div className="gym-detail-heading"><h2>{machine.name}</h2><span>{machine.note}</span></div>
    {/* QA #9: one coach. The panel describes what the 3D/2D coach is actually doing on this machine. */}
    <div className="gym-coach" data-testid="coach-guidance" data-hidden={!showCoach || undefined}>
      <span className="gym-coach-face" aria-hidden="true"><PersonStanding size={30} strokeWidth={2} /></span>
      <div className="gym-coach-content" data-testid="coach-demo">
        <p><strong>燃记教练{showCoach ? "" : "（已隐藏）"}</strong>{demo.specific ? `演示：${demo.label}` : demoName === "neutral" ? `动作示意：${action.name}` : "通用讲解示范"}</p>
        <small>{demo.specific
          ? `教练走到器械旁就位后循环演示。${demo.label === action.name ? "" : `「${action.name}」与它共用这套演示。`}`
          : demoName === "neutral"
            ? `「${action.name}」暂无专属动画，教练在旁示意，动作要领请看「查看教学」。`
            : "该器械暂用通用示范，专属演示制作中。"}</small>
      </div>
      <span className={`gym-coach-tag${demo.specific ? " is-specific" : ""}`} data-demo={demoName}>{demo.specific ? "专属动作" : demoName === "neutral" ? "动作示意" : "通用姿势"}</span>
    </div>
    {editing ? <div className="gym-place-tools" aria-label="摆放工具"><p>占地 {machine.footprint.w} × {machine.footprint.d} 米 · 使用面朝{["下", "左", "上", "右"][machine.rot]}（地图方向）</p>
      <div><button type="button" aria-label="向左移动 0.5 米" onClick={() => onNudge(-1, 0)}><ArrowLeft size={16}/></button><button type="button" aria-label="向上移动 0.5 米" onClick={() => onNudge(0, -1)}><ArrowUp size={16}/></button><button type="button" aria-label="向下移动 0.5 米" onClick={() => onNudge(0, 1)}><ArrowDown size={16}/></button><button type="button" aria-label="向右移动 0.5 米" onClick={() => onNudge(1, 0)}><ArrowRight size={16}/></button><button type="button" className="gym-rotate" onClick={onRotate}><RotateCw size={16}/>旋转 90°</button></div></div> : null}
    <button type="button" className="gym-remove-button" onClick={onRemove}><Trash2 size={15}/>从场馆移除</button>
    <fieldset className="gym-actions"><legend>训练库动作 · {machine.actions.length}</legend>{machine.actions.map(item => <label key={item.id} className={actionId === item.id ? "is-selected" : ""}>
      <input type="radio" name={`gym-action-${machine.id}`} value={item.id} checked={actionId === item.id} onChange={() => { setActionId(item.id); setShowTeaching(false); setMessage(""); }} /><span>{item.name}</span>
    </label>)}</fieldset>
    <form className="gym-record-form" onSubmit={submit}>
      <div className="gym-record-heading"><h3>演示记录</h3><span>当前动作 {count} 组</span></div>
      <div className="gym-fields">
        {mode === "timed" ? <label><span>时长（分钟）</span><input aria-label="演示时长（分钟）" type="number" inputMode="decimal" enterKeyHint="done" min="0.5" max="600" step="0.5" required value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
          : mode === "hold" ? <label><span>保持（秒）</span><input aria-label="演示保持时间（秒）" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="3600" step="1" required value={seconds} onChange={e => setSeconds(e.target.value)} /></label>
          : mode === "reps" ? <label><span>次数（次） · 徒手，无需重量</span><input aria-label="演示次数" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
          : <>
          <label><span>重量（kg）</span><input aria-label="演示重量（kg）" type="number" inputMode="decimal" enterKeyHint="next" min="0" max="1000" step="0.5" required value={weight} onChange={e => setWeight(e.target.value)} /></label>
          <label><span>次数（次）</span><input aria-label="演示次数" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
        </>}
      </div>
      <button type="submit" className="gym-primary">试记一组</button>
      <button type="button" className="gym-teaching-button" aria-expanded={showTeaching} aria-controls="gym-teaching" onClick={() => setShowTeaching(value => !value)}><PlayCircle size={18} />查看教学</button>
      <p className="gym-feedback" role="status">{message || "数值仅用于操作演示，不是训练建议。"}</p>
    </form>
    {showTeaching ? <section className="gym-teaching" id="gym-teaching" aria-label="教学资料">
      <div><strong>{action.name}</strong><button type="button" aria-label="关闭教学" onClick={() => setShowTeaching(false)}><X size={16} /></button></div>
      {action.steps ? <p>{action.steps}</p> : null}
      {action.image ? <><ExerciseMedia url={action.image} alt={`${action.name}现有教学图卡`} sizesAttr="(min-width: 1024px) 360px, 92vw" /><p>现有动作库图卡，非视频；图卡需结合动作说明理解。</p></> : <p>此动作暂无教学图卡。</p>}
      <p>样机阶段尚未接入视频。视频链接、文件上传和默认教学将在下一阶段加入。</p>
    </section> : null}
  </aside>;
}
