"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Box, Check, Home, Info, Map, PlayCircle, RotateCcw, UserRound, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { TrainingViews } from "@/components/TrainingViews";
import { assetPath } from "@/lib/shared/basePath";
import { MACHINES, type DemoSet, type GymMachine, type MachineKind } from "./demo";
import { GymMap } from "./GymMap";
import { GymScene } from "./GymScene";
import { MachineSymbol } from "./MachineSymbol";
import type { CoachMove } from "./coach";
import "./gym.css";

export function GymPrototype() {
  const [view, setView] = useState<"2d" | "3d">("3d");
  const [exitingView, setExitingView] = useState<"2d" | "3d" | null>(null);
  const [coachMove, setCoachMove] = useState<CoachMove>("flex");
  const [selectedId, setSelectedId] = useState<MachineKind>("lat");
  const [focusId, setFocusId] = useState<MachineKind | null>(null);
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
  const selectMachine = useCallback((id: MachineKind) => { setSelectedId(id); setFocusId(id); }, []);
  const fallBack = useCallback(() => { setUnavailable(true); setExitingView(null); setView("2d"); }, []);
  const addRecord = useCallback((record: Omit<DemoSet, "id">) => {
    setRecords(current => [...current, { ...record, id: (current.at(-1)?.id ?? 0) + 1 }]);
  }, []);
  const selected = MACHINES.find(machine => machine.id === selectedId)!;
  const sceneState = useMemo(() => ({ selectedId, focusId, motion: animate, showCoach, coachMove }), [selectedId, focusId, animate, showCoach, coachMove]);
  return <div className="page-stack gym-page" data-motion={animate}>
    <PageHeader title="我的训练馆" description="点选熟悉的器械，开始今天的训练。" />
    <div className="gym-intro"><TrainingViews active="gym" /><p><Info size={15} />体验样机 · 演示数据，不写入训练记录</p></div>
    <section className="gym-workspace" aria-label="训练馆体验样机">
      <div className="gym-toolbar">
        <strong className="gym-room-title"><Box size={20} />训练工作室</strong>
        <div className="gym-view-switch" role="group" aria-label="地图视图">
          <button type="button" aria-pressed={view === "2d"} onClick={() => switchView("2d")}><Map size={17} />2D 地图</button>
          <button type="button" aria-pressed={view === "3d"} onClick={() => switchView("3d")}><Box size={17} />3D 场馆</button>
        </div>
        <button type="button" className="gym-overview" onClick={() => setFocusId(null)}><Home size={17} />回到全馆</button>
        <label className="gym-toggle"><input type="checkbox" checked={motion && !reducedMotion} disabled={reducedMotion} onChange={event => setMotion(event.target.checked)} />动效</label>
        <label className="gym-toggle"><input type="checkbox" checked={showCoach} onChange={event => setShowCoach(event.target.checked)} />教练</label>
      </div>
      {unavailable ? <p className="gym-notice" role="status">三维视图暂不可用，已切换到 2D 地图，仍可点选器械和试记。</p> : null}
      {reducedMotion ? <p className="gym-notice">已跟随系统减少动态效果。</p> : null}
      <div className="gym-columns">
        <section className="gym-stage" aria-label="场馆地图">
          <div className="gym-viewport">
            {(["3d", "2d"] as const).map(layer => view === layer || (animate && exitingView === layer) ? <div key={layer} className={`gym-view-layer ${view === layer ? "is-active" : "is-exiting"}`} aria-hidden={view !== layer} inert={view !== layer}>
              {layer === "3d" ? <GymScene state={sceneState} onSelect={selectMachine} onUnavailable={fallBack} /> : <GymMap selectedId={selectedId} onSelect={selectMachine} showCoach={showCoach} />}
            </div> : null)}
          </div>
          <div className="gym-picker" role="group" aria-label="选择器械">
            {MACHINES.map(machine => <button type="button" key={machine.id} aria-pressed={selectedId === machine.id} aria-label={`选择${machine.name}`} onClick={() => selectMachine(machine.id)}>
              <MachineSymbol kind={machine.id} /><span>{machine.name}</span>
            </button>)}
          </div>
          <p className="gym-map-caption">同一份布局，两个视角。点地图或下方器械都可以开始。</p>
        </section>
        <MachinePanel key={selected.id} machine={selected} showCoach={showCoach} coachMove={coachMove} onCoachMove={setCoachMove} records={records} onAdd={addRecord} />
      </div>
    </section>
    <section className="gym-session" aria-label="本页演示记录">
      <div><strong>本页演示记录 <span data-testid="demo-total">{records.length} 组</span></strong><p>仅本页有效，刷新或离开页面后清空；不会计入训练历史。</p></div>
      <button type="button" disabled={!records.length} onClick={() => setRecords([])}><RotateCcw size={15} />清空演示</button>
      {records.length ? <ul>{records.slice(-6).reverse().map(record => <li key={record.id}><Check size={15} /><span>{MACHINES.find(m => m.id === record.machineId)?.name} · {record.actionName}</span><b>{record.machineId === "treadmill" ? `${record.minutes} 分钟` : `${record.weight} kg × ${record.reps} 次`}</b></li>)}</ul> : null}
    </section>
  </div>;
}

function MachinePanel({ machine, showCoach, coachMove, onCoachMove, records, onAdd }: { machine: GymMachine; showCoach: boolean; coachMove: CoachMove; onCoachMove: (move: CoachMove) => void; records: DemoSet[]; onAdd: (record: Omit<DemoSet, "id">) => void }) {
  const [actionId, setActionId] = useState(machine.actions[0].id);
  const [weight, setWeight] = useState("0"), [reps, setReps] = useState("10"), [minutes, setMinutes] = useState("5");
  const [showTeaching, setShowTeaching] = useState(false), [message, setMessage] = useState("");
  const action = machine.actions.find(item => item.id === actionId)!;
  const count = records.filter(record => record.machineId === machine.id && record.actionId === actionId).length;
  const isCardio = machine.id === "treadmill";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (records.length >= 200) { setMessage("本页演示已达 200 组，请清空后继续体验。"); return; }
    const w = Number(weight), r = Number(reps), m = Number(minutes);
    if (isCardio ? !Number.isFinite(m) || m <= 0 || m > 600 : !Number.isFinite(w) || w < 0 || w > 1000 || !Number.isInteger(r) || r < 1 || r > 500) {
      setMessage("请填写有效的演示数值。"); return;
    }
    onAdd({ machineId: machine.id, actionId, actionName: action.name, weight: w, reps: r, minutes: m });
    setMessage(`已试记「${action.name}」一组，仅保留在本页。`);
  }
  return <aside className="gym-detail" aria-label="器械动作面板">
    <div className="gym-detail-heading"><h2>{machine.name}</h2><span>{machine.note}</span></div>
    {showCoach ? <div className="gym-coach" data-testid="coach-guidance"><div className="gym-coach-avatar"><UserRound size={32} strokeWidth={1.5} /></div><div className="gym-coach-content"><p><strong>积木教练</strong>选择动作，看教练动起来。</p><label>教练动作<select aria-label="教练动作" value={coachMove} onChange={event => onCoachMove(event.target.value as CoachMove)}><option value="flex">展示肌肉</option><option value="curl">哑铃弯举</option><option value="squat">徒手深蹲</option><option value="press">哑铃推举</option></select></label><small>人物动作展示 · 教学请查看下方资料</small></div></div> : null}
    <fieldset className="gym-actions"><legend>常用动作</legend>{machine.actions.map(item => <label key={item.id} className={actionId === item.id ? "is-selected" : ""}>
      <input type="radio" name={`gym-action-${machine.id}`} value={item.id} checked={actionId === item.id} onChange={() => { setActionId(item.id); setShowTeaching(false); setMessage(""); }} /><span>{item.name}</span>
    </label>)}</fieldset>
    <form className="gym-record-form" onSubmit={submit}>
      <div className="gym-record-heading"><h3>演示记录</h3><span>当前动作 {count} 组</span></div>
      <div className="gym-fields">
        {isCardio ? <label><span>时长（分钟）</span><input aria-label="演示时长（分钟）" type="number" min="0.5" max="600" step="0.5" required value={minutes} onChange={e => setMinutes(e.target.value)} /></label> : <>
          <label><span>重量（kg）</span><input aria-label="演示重量（kg）" type="number" min="0" max="1000" step="0.5" required value={weight} onChange={e => setWeight(e.target.value)} /></label>
          <label><span>次数（次）</span><input aria-label="演示次数" type="number" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
        </>}
      </div>
      <button type="submit" className="gym-primary">试记一组</button>
      <button type="button" className="gym-teaching-button" aria-expanded={showTeaching} aria-controls="gym-teaching" onClick={() => setShowTeaching(value => !value)}><PlayCircle size={18} />查看教学</button>
      <p className="gym-feedback" role="status">{message || "数值仅用于操作演示，不是训练建议。"}</p>
    </form>
    {showTeaching ? <section className="gym-teaching" id="gym-teaching" aria-label="教学资料">
      <div><strong>{action.name}</strong><button type="button" aria-label="关闭教学" onClick={() => setShowTeaching(false)}><X size={16} /></button></div>
      {action.image ? <><img src={assetPath(action.image)} alt={`${action.name}现有教学图卡`} /><p>现有动作库图卡，非视频；图卡需结合动作说明理解。</p></> : <p>此动作尚未绑定教学资料。</p>}
      <p>样机阶段尚未接入视频。视频链接、文件上传和默认教学将在下一阶段加入。</p>
    </section> : null}
  </aside>;
}
