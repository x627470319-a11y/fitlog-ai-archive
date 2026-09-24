"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Box, Check, ChevronRight, Dumbbell, Home, Info, Map, MapPin, PlayCircle, RotateCcw, X, Plus, Trash2, Undo2, Save } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { TrainingViews } from "@/components/TrainingViews";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { todayLocalDate } from "@/lib/shared/date";
import { arrangeGym, type DemoSet, type GymMachine } from "./demo";
import { GymMap } from "./GymMap";
import { GymScene } from "./GymScene";
import { EquipmentArtwork } from "./EquipmentArtwork";
import { CoachArtwork } from "./CoachArtwork";
import type { CoachMove, CoachFrame } from "./horseFrames";
import { useCoachAnimation } from "./useCoachAnimation";
import { useGymLibrary } from "./useGymLibrary";
import { GymLibraryPicker } from "./GymLibraryPicker";
import "./gym.css";

export function GymPrototype() {
  const library = useGymLibrary();
  const [showLibrary, setShowLibrary] = useState(false);
  const [removed, setRemoved] = useState<{id:string; index:number; name:string} | null>(null);
  const [editMessage, setEditMessage] = useState("");
  const {machines, room} = useMemo(() => arrangeGym(library.ids.flatMap(id => { const item = library.catalog.find(m => m.id === id); return item ? [item] : []; })), [library.ids, library.catalog]);
  const [view, setView] = useState<"2d" | "3d">("3d");
  const [exitingView, setExitingView] = useState<"2d" | "3d" | null>(null);
  const [coachMove, setCoachMove] = useState<CoachMove>("auto");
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
  function addMachine(id: string) {
    if (library.ids.includes(id)) return;
    library.update([...library.ids, id]); setSelectedId(id); setFocusId(null);
    if (removed?.id === id) setRemoved(null);
    setEditMessage(`已添加${library.catalog.find(m => m.id === id)?.name}，并自动排列。`);
  }
  function removeMachine() {
    if (!selected) return;
    const next = library.ids.filter(id => id !== selected.id);
    setRemoved({id:selected.id, index:library.ids.indexOf(selected.id), name:selected.name});
    library.update(next); setSelectedId(next[0] ?? null); setFocusId(null);
    setEditMessage(`已从场馆移除${selected.name}，训练库和记录保留。`);
  }
  function undoRemove() {
    if (!removed || library.ids.includes(removed.id)) return;
    const next = [...library.ids]; next.splice(removed.index, 0, removed.id);
    library.update(next); setSelectedId(removed.id); setFocusId(null); setRemoved(null); setEditMessage("已恢复器械。");
  }
  const coachFrame = useCoachAnimation(coachMove, animate && showCoach && Boolean(selected));
  const sceneState = useMemo(() => ({ selectedId: activeId, focusId: activeFocus, motion: animate, showCoach, coachFrame }), [activeId, activeFocus, animate, showCoach, coachFrame]);
  return <div className="page-stack gym-page" data-motion={animate}>
    <PageHeader title="我的训练馆" description="点选熟悉的器械，开始今天的训练。" />
    <div className="gym-intro"><TrainingViews active="gym" /><p><Info size={15} />布局本机保存 · 训练记录写入账户</p></div>
    <section className="gym-workspace" aria-label="训练馆体验样机">
      <div className="gym-toolbar">
        <strong className="gym-room-title"><Box size={20} />我的场馆 <small>{machines.length} 类器械</small></strong>
        <div className="gym-view-switch" role="group" aria-label="地图视图">
          <button type="button" aria-pressed={view === "2d"} onClick={() => switchView("2d")}><Map size={17} />2D 地图</button>
          <button type="button" aria-pressed={view === "3d"} onClick={() => switchView("3d")}><Box size={17} />3D 场馆</button>
        </div>
        <button type="button" className="gym-overview" onClick={() => setFocusId(null)}><Home size={17} />回到全馆</button>
        <label className="gym-toggle"><input type="checkbox" checked={motion && !reducedMotion} disabled={reducedMotion} onChange={event => setMotion(event.target.checked)} />动效</label>
        <label className="gym-toggle"><input type="checkbox" checked={showCoach} onChange={event => setShowCoach(event.target.checked)} />教练</label>
      </div>
      <div className="gym-manage"><button type="button" className="gym-add-button" disabled={library.loading || Boolean(library.error)} aria-expanded={showLibrary} onClick={() => setShowLibrary(v => !v)}><Plus size={17}/>从训练库添加器械</button><button type="button" className="gym-save-button" disabled={library.loading || Boolean(library.error)} onClick={() => { if(library.save()) setShowLibrary(false); }}><Save size={17}/>保存场馆</button><span className={`gym-save-badge ${library.dirty ? "is-dirty" : ""}`}>{library.loading ? "读取中" : library.error ? "未加载" : library.dirty ? "未保存" : "已保存"}</span><p role="status">{library.saveMessage}</p></div>
      {library.loading ? <p className="gym-notice" role="status">正在读取训练库和场馆布局…</p> : null}
      {library.error ? <div className="gym-notice" role="alert">{library.error}<button type="button" onClick={library.retry}>重新加载</button></div> : null}
      {showLibrary && !library.loading && !library.error ? <GymLibraryPicker catalog={library.catalog} ids={library.ids} onAdd={addMachine} onClose={() => setShowLibrary(false)}/> : null}
      <div className="gym-edit-status" role="status">{editMessage}{removed ? <button type="button" onClick={undoRemove}><Undo2 size={15}/>撤销移除</button> : null}</div>
      {unavailable ? <p className="gym-notice" role="status">三维视图暂不可用，已切换到 2D 地图，仍可点选器械和记录训练。</p> : null}
      {reducedMotion ? <p className="gym-notice">已跟随系统减少动态效果。</p> : null}
      {!library.loading && !library.error ? <div className="gym-columns">
        <section className="gym-stage" aria-label="场馆地图">
          {machines.length ? <div className="gym-viewport">
            {(["3d", "2d"] as const).map(layer => view === layer || (animate && exitingView === layer) ? <div key={layer} className={`gym-view-layer ${view === layer ? "is-active" : "is-exiting"}`} aria-hidden={view !== layer} inert={view !== layer}>
              {layer === "3d" ? <GymScene machines={machines} room={room} state={sceneState} onSelect={selectMachine} onUnavailable={fallBack} /> : <GymMap machines={machines} room={room} selectedId={activeId} onSelect={selectMachine} showCoach={showCoach} motion={animate} />}
            </div> : null)}
          </div>
          : <div className="gym-empty gym-empty-room"><Box size={36}/><h2>场馆还没有器械</h2><p>从训练库选几台常用器械，开始布置。</p><button type="button" onClick={() => setShowLibrary(true)}>添加第一台器械</button></div>}
          <div className="gym-picker-wrap"><div className="gym-picker-head"><div><strong><Dumbbell size={18}/>器械选择</strong><span>点击器械，快速定位</span></div><small><MapPin size={15}/>当前区域：力量训练区</small></div>
            <div className="gym-picker" role="group" aria-label="选择器械">
              {machines.map((machine, index) => <button type="button" key={machine.id} aria-pressed={activeId === machine.id} aria-label={`选择${machine.name}`} onClick={() => selectMachine(machine.id)}>
                <span className="gym-picker-number">{String(index + 1).padStart(2, "0")}</span><EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/><strong>{machine.name}</strong><ChevronRight className="gym-picker-arrow" size={17}/>
              </button>)}
            </div>
          </div>
          <p className="gym-map-caption">{view === "2d" ? "可滑动地图查看全部器械，或使用下方器械按钮。" : "器械自动对齐，预留通道。点选编号或下方器械进入近景。"}</p>
        </section>
        {selected ? <MachinePanel key={selected.id} onRemove={removeMachine} machine={selected} showCoach={showCoach} coachMove={coachMove} coachFrame={coachFrame} onCoachMove={setCoachMove} records={records} onAdd={addRecord} /> : null}
      </div> : null}
    </section>
    <section className="gym-session" aria-label="本次训练记录">
      <div><strong>本次训练记录 <span data-testid="demo-total">{records.length} 组</span></strong><p>训练已保存到训练记录；这里仅显示本次操作，清空只会清理本页列表。</p></div>
      <button type="button" disabled={!records.length} onClick={() => setRecords([])}><RotateCcw size={15} />清空本页列表</button>
      {records.length ? <ul>{records.slice(-6).reverse().map(record => <li key={record.id}><Check size={15} /><span>{record.machineName} · {record.actionName}</span><b>{record.timed ? `${record.minutes} 分钟` : `${record.weight} kg × ${record.reps} 次`}</b></li>)}</ul> : null}
    </section>
  </div>;
}

function MachinePanel({ machine, showCoach, coachMove, coachFrame, onCoachMove, records, onAdd, onRemove }: { onRemove: () => void; machine: GymMachine; showCoach: boolean; coachMove: CoachMove; coachFrame: CoachFrame; onCoachMove: (move: CoachMove) => void; records: DemoSet[]; onAdd: (record: Omit<DemoSet, "id">) => void }) {
  const [actionId, setActionId] = useState(machine.actions[0].id);
  const [weight, setWeight] = useState("0"), [reps, setReps] = useState("10"), [minutes, setMinutes] = useState("5");
  const [showTeaching, setShowTeaching] = useState(false), [message, setMessage] = useState(""), [saving, setSaving] = useState(false);
  const action = machine.actions.find(item => item.id === actionId)!;
  const count = records.filter(record => record.machineId === machine.id && record.actionId === actionId).length;
  const isCardio = action.timed;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (records.length >= 200) { setMessage("本页列表已达 200 组，请清空后继续记录。"); return; }
    const w = Number(weight), r = Number(reps), m = Number(minutes);
    if (isCardio ? !Number.isFinite(m) || m <= 0 || m > 600 : !Number.isFinite(w) || w < 0 || w > 1000 || !Number.isInteger(r) || r < 1 || r > 500) {
      setMessage("请填写有效的训练数值。"); return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(apiPath("/training/logs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: todayLocalDate(),
          training_type: action.trainingType,
          muscle_group: action.muscleGroup,
          exercise_name: action.name,
          sets: isCardio ? 0 : 1,
          reps: isCardio ? 0 : r,
          weight_kg: isCardio ? 0 : w,
          duration_minutes: isCardio ? m : 0,
          note: `训练馆 · ${machine.name}`,
          save_template: false
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "训练记录保存失败");
      onAdd({ machineId: machine.id, machineName: machine.name, timed: isCardio, actionId, actionName: action.name, weight: w, reps: r, minutes: m });
      setMessage(`已保存「${action.name}」训练记录。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "训练记录保存失败，请重试。");
    } finally {
      setSaving(false);
    }
  }
  return <aside className="gym-detail" aria-label="器械动作面板">
    <div className="gym-detail-heading"><h2>{machine.name}</h2><span>{machine.note}</span></div>
    {showCoach ? <div className="gym-coach" data-testid="coach-guidance"><div className="gym-coach-avatar"><CoachArtwork frame={coachFrame}/></div><div className="gym-coach-content"><p><strong>肌肉马教练</strong>{coachFrame.clip === "idle" ? "休息一下，随时开练。" : coachFrame.clip === "curl" ? "哑铃弯举" : "舒展拉伸"}</p><label>教练动作<select aria-label="教练动作" value={coachMove} onChange={event => onCoachMove(event.target.value as CoachMove)}><option value="auto">空闲自动切换</option><option value="curl">哑铃弯举</option><option value="stretch">舒展拉伸</option></select></label><small>人物动作展示 · 教学请查看下方资料</small></div></div> : null}
    <button type="button" className="gym-remove-button" onClick={onRemove}><Trash2 size={15}/>从场馆移除</button>
    <fieldset className="gym-actions"><legend>训练库动作 · {machine.actions.length}</legend>{machine.actions.map(item => <label key={item.id} className={actionId === item.id ? "is-selected" : ""}>
      <input type="radio" name={`gym-action-${machine.id}`} value={item.id} checked={actionId === item.id} onChange={() => { setActionId(item.id); setShowTeaching(false); setMessage(""); }} /><span>{item.name}</span>
    </label>)}</fieldset>
    <form className="gym-record-form" onSubmit={submit}>
      <div className="gym-record-heading"><h3>记录训练</h3><span>本次动作 {count} 组</span></div>
      <div className="gym-fields">
        {isCardio ? <label><span>时长（分钟）</span><input aria-label="演示时长（分钟）" type="number" min="0.5" max="600" step="0.5" required value={minutes} onChange={e => setMinutes(e.target.value)} /></label> : <>
          <label><span>重量（kg）</span><input aria-label="演示重量（kg）" type="number" min="0" max="1000" step="0.5" required value={weight} onChange={e => setWeight(e.target.value)} /></label>
          <label><span>次数（次）</span><input aria-label="演示次数" type="number" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
        </>}
      </div>
      <button type="submit" className="gym-primary" disabled={saving}>{saving ? "保存中…" : "保存一组"}</button>
      <button type="button" className="gym-teaching-button" aria-expanded={showTeaching} aria-controls="gym-teaching" onClick={() => setShowTeaching(value => !value)}><PlayCircle size={18} />查看教学</button>
      <p className="gym-feedback" role="status">{message || "填写重量和次数后保存训练记录。"}</p>
    </form>
    {showTeaching ? <section className="gym-teaching" id="gym-teaching" aria-label="教学资料">
      <div><strong>{action.name}</strong><button type="button" aria-label="关闭教学" onClick={() => setShowTeaching(false)}><X size={16} /></button></div>
      {action.steps ? <p>{action.steps}</p> : null}
      {action.image ? <><img src={assetPath(action.image)} alt={`${action.name}现有教学图卡`} /><p>现有动作库图卡，非视频；图卡需结合动作说明理解。</p></> : <p>此动作暂无教学图卡。</p>}
      <p>样机阶段尚未接入视频。视频链接、文件上传和默认教学将在下一阶段加入。</p>
    </section> : null}
  </aside>;
}
