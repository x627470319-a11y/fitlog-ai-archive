"use client";
import { DoseSegments } from "@/features/programs/DoseText";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, Lightbulb, Play, Plus, Search, X } from "lucide-react";
import { ExerciseMedia } from "@/components/ExerciseMedia";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { useCoachVideoAccess } from "@/features/programs/access";
import { reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import { resolveCoachVideoForTier } from "@/lib/shared/coachVideo";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { muscleGroups, trainingTypes, type Exercise, type TrainingType } from "@/lib/shared/types";
import { MATCH_LABELS, WEEKDAY_LABELS, programGymHref, type CoachPublic, type ExerciseMatch } from "@/lib/shared/programs";
import { CELL, AISLE_CELLS, ROOM_DEPTH_CELLS, catalogMap, footprintCells, type GymLayout } from "@/features/gym/layout";
import { queueProgramWrite, notifyProgramChanges } from "@/lib/client/programSelection";
import { invalidateSwrCache } from "@/lib/client/swrCache";
import { useBackToClose } from "@/lib/client/sheetHistory";
import { useDialogFocus } from "@/lib/client/useDialogFocus";
import { applyGymImport, gymLayoutStore, loadGymContext, planGymImport, type GymContext, type GymImportMode, type GymImportPlan } from "./gymImport";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const send = async () => {
    const res = await fetch(apiPath(path), { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `请求失败（${res.status}）`);
    return data as T;
  };
  if (!path.startsWith("/programs/mine") || !init?.method || init.method.toUpperCase() === "GET") return send();
  return queueProgramWrite(async () => {
    const result = await send();
    invalidateSwrCache("programs:mine");
    notifyProgramChanges();
    return result;
  });
}

export function CoachAvatar({ coach, size = 46 }: { coach: Pick<CoachPublic, "display_name" | "avatar_url" | "slug"> | null; size?: number }) {
  const editorial = !coach || coach.slug === "ranji-editorial";
  const label = editorial ? "燃记" : coach.display_name.replace(/^燃记教练\s*/, "").slice(0, 1) || coach.display_name.slice(0, 1);
  return <span className={editorial ? "pg-avatar editorial" : "pg-avatar"} style={{ width: size, height: size }} aria-hidden="true">
    {coach?.avatar_url ? <img src={assetPath(coach.avatar_url)} alt="" /> : label}
  </span>;
}

/** 7-day strip; labels: map day_index → short label (e.g. 推 / 拉 / 腿 / A). */
export function WeekStrip({ schedule, label }: { schedule: (number | null)[]; label: (dayIndex: number) => string }) {
  return <div className="pg-week" role="list" aria-label="每周安排">
    {WEEKDAY_LABELS.map((wd, i) => {
      const d = schedule[i];
      return <div key={wd} role="listitem" className={d ? "pg-wd train" : "pg-wd"} aria-label={`周${wd}${d ? `：${label(d)}` : "：休息"}`}>
        <span>{wd}</span><b>{d ? label(d) : "休"}</b>
      </div>;
    })}
  </div>;
}

export function dayShortLabel(title: string, index: number) {
  const first = title.split(/[·\s]/)[0]?.trim() ?? "";
  if (/^(推|拉|腿)$/.test(first)) return first;
  const m = title.match(/([A-ZＡ-Ｚ])\b/);
  if (m) return m[1];
  if (first.length <= 2) return first;
  return `D${index}`;
}

/** Renders sheets on <body> so they sit above the app shell (bottom nav, sticky bars).
 *  Mobile #8: system / WeChat back closes the sheet (history entry), not the page. */
function Portal({ children, onEscape, onBack }: { children: ReactNode; onEscape?: () => void; onBack: () => void }) {
  const [ready, setReady] = useState(false);
  useBackToClose(true, onBack);
  useEffect(() => {
    setReady(true);
    document.body.classList.add("pg-sheet-open");
    return () => document.body.classList.remove("pg-sheet-open");
  }, []);
  useEffect(() => {
    if (!onEscape) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onEscape(); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [onEscape]);
  return ready ? createPortal(children, document.body) : null;
}

/** Mobile #16: the grab handle works — drag the sheet down (from the handle / title row) to close it. */
function useSwipeDown(onClose: () => void, disabled = false) {
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; dy: number; id: number } | null>(null);
  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (disabled || (e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    drag.current = { y: e.clientY, dy: 0, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: ReactPointerEvent<HTMLElement>) {
    const d = drag.current; if (!d || d.id !== e.pointerId || !sheet.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    sheet.current.style.transform = d.dy ? `translateY(${d.dy}px)` : "";
    sheet.current.style.transition = "none";
  }
  function onPointerUp(e: ReactPointerEvent<HTMLElement>) {
    const d = drag.current; drag.current = null; if (!d || d.id !== e.pointerId || !sheet.current) return;
    sheet.current.style.transition = "transform 160ms ease";
    if (d.dy > 90) { sheet.current.style.transform = "translateY(100%)"; window.setTimeout(onClose, 140); }
    else sheet.current.style.transform = "";
  }
  return { sheet, handle: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } };
}

export function MatchBadge({ match }: { match: ExerciseMatch }) {
  if (match === "exact") return null;
  return <span className={match === "none" ? "pg-match none" : "pg-match"}>{MATCH_LABELS[match]}</span>;
}

export function weeksLabel(weeks: number | null) { return weeks ? `${weeks} 周` : "循环"; }
export function freqLabel(days: number) {
  if (days <= 0) return "自选部位单课";
  if (days === 3) return "每周 3 练";
  return `每周 ${days} 练`;
}

// ---------------------------------------------------------------------------
// Gym import sheet (preview diff → confirm)
// ---------------------------------------------------------------------------
function DiffMap({ ctx, plan, mode = "merge" }: { ctx: GymContext; plan: GymImportPlan; mode?: GymImportMode }) {
  const map = useMemo(() => catalogMap(ctx.catalog), [ctx.catalog]);
  const layout: GymLayout = plan.after;
  const before = new Set(mode === "replace" ? [] : plan.before.items.map((i) => i.id));
  const W = layout.length, D = ROOM_DEPTH_CELLS;
  return <svg className="pg-map" viewBox={`-1 -1 ${W + 2} ${D + 2}`} role="img" aria-label="场馆平面预览：橙色是新加入的器材">
    <rect x={0} y={0} width={W} height={D} rx={0.6} fill="var(--surface)" stroke="var(--line)" strokeWidth={0.15} />
    <rect x={0} y={AISLE_CELLS.from} width={W} height={AISLE_CELLS.to - AISLE_CELLS.from} fill="var(--line)" opacity={0.45} />
    <text x={W - 0.4} y={(AISLE_CELLS.from + AISLE_CELLS.to) / 2 + 0.5} textAnchor="end" fontSize={1.2} fill="var(--muted)">入口 →</text>
    {layout.items.map((item) => {
      const eq = map.get(item.id); if (!eq) return null;
      const { w, d } = footprintCells(eq, item.rot);
      const isNew = !before.has(item.id);
      return <g key={item.id}>
        <rect x={item.col + 0.05} y={item.row + 0.05} width={w - 0.1} height={d - 0.1} rx={0.35}
          fill={isNew ? "var(--accent)" : "var(--f3)"} opacity={isNew ? 1 : 0.55} stroke={isNew ? "var(--block)" : "none"} strokeWidth={0.12} />
      </g>;
    })}
  </svg>;
}

export function GymImportSheet({ exercises, title, programId, trainingToday, onJoinForTraining, onClose, onApplied }: {
  exercises: { id: number | null; name: string }[]; title: string; programId?: number; trainingToday: boolean; onClose: () => void;
  onJoinForTraining?: () => Promise<void>;
  onApplied?: (plan: GymImportPlan) => Promise<void> | void;
}) {
  const [ctx, setCtx] = useState<GymContext | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<GymImportMode>("replace");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { loadGymContext().then(setCtx).catch((e) => setError(e instanceof Error ? e.message : "加载失败")); }, []);
  const plan = useMemo(() => (ctx ? planGymImport(ctx, exercises, mode) : null), [ctx, exercises, mode]);
  const added = plan?.needs.filter((n) => n.status === "new") ?? [];
  const present = plan?.needs.filter((n) => n.status === "present") ?? [];
  const nospace = plan?.needs.filter((n) => n.status === "nospace") ?? [];
  async function confirm() {
    if (!ctx || !plan) return;
    setBusy(true); setError("");
    try { await applyGymImport(ctx, plan); await onApplied?.(plan); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : "保存失败，请重试。"); }
    finally { setBusy(false); }
  }
  async function joinForTraining() {
    if (!onJoinForTraining || busy) return;
    setBusy(true); setError("");
    try { await onJoinForTraining(); }
    catch (e) { setError(e instanceof Error ? e.message : "加入计划失败，请重试。"); }
    finally { setBusy(false); }
  }
  const lengthChanged = plan && plan.after.length !== plan.before.length;
  const swipe = useSwipeDown(onClose, busy);
  // The diff map is folded on phones (confirm stays in reach); open by default on wider screens.
  const [wideMap] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches);
  return <Portal onEscape={busy ? undefined : onClose} onBack={onClose}><div className="pg-sheet-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <section className="pg-sheet" ref={swipe.sheet} role="dialog" aria-modal="true" aria-labelledby="pg-gym-title" data-testid="gym-import-sheet">
      <div className="pg-sheet-top" {...swipe.handle}><span className="pg-sheet-grab" aria-hidden="true" />
      <div className="pg-row"><h2 id="pg-gym-title">一键加入场馆</h2><span className="pg-spacer" />
        <button className="pg-icon-btn" onClick={onClose} aria-label="关闭" disabled={busy}><X size={16} /></button></div></div>
      <p className="pg-muted" style={{ margin: 0 }}>「{title}」需要的器材会自动摆进你的 3D 场馆。你可以选择只保留本计划器材，或在现有场馆上追加。</p>
      <div className="pg-chips" role="radiogroup" aria-label="场馆摆放方式" data-testid="gym-import-mode" style={{ marginTop: 6 }}>
        <button
          type="button"
          className="pg-chip small"
          aria-pressed={mode === "replace"}
          disabled={busy || done}
          onClick={() => setMode("replace")}
          data-testid="gym-mode-replace"
        >
          清空原有器材，只摆放本计划器材（推荐）
        </button>
        <button
          type="button"
          className="pg-chip small"
          aria-pressed={mode === "merge"}
          disabled={busy || done}
          onClick={() => setMode("merge")}
          data-testid="gym-mode-merge"
        >
          保留原有器材，仅补齐缺失器材
        </button>
      </div>
      {error ? <div className="pg-msg">{error}</div> : null}
      {!plan && !error ? <div className="pg-empty">正在读取你的场馆…</div> : null}
      {plan && ctx ? <>
        <div className="pg-diff-sum">
          <div><b>{added.length}</b><span>{mode === "replace" ? "本计划器材" : "将新增"}</span></div>
          <div><b>{mode === "replace" ? plan.before.items.length : present.length}</b><span>{mode === "replace" ? "将清空原有" : "场馆已有"}</span></div>
          <div><b>{plan.unmatched.length}</b><span>无需器材/暂无</span></div>
        </div>
        <details className="pg-map-fold" open={wideMap}>
          <summary>场馆平面预览</summary>
          <DiffMap ctx={ctx} plan={plan} mode={mode} />
        <div className="pg-legend"><span><i style={{ background: "var(--accent)" }} />新加入</span><span><i style={{ background: "var(--f3)", opacity: .55 }} />已有器材</span><span><i style={{ background: "var(--line)" }} />中间通道</span></div>
        </details>
        {!ctx.hadSaved ? <div className="pg-msg">你还没保存过场馆，会在默认的 {plan.before.items.length} 件器材基础上加入。</div> : null}
        {lengthChanged ? <div className="pg-msg">场地会从 {plan.before.length * CELL} 米加长到 {plan.after.length * CELL} 米，才放得下新器材。</div> : null}
        <div className="pg-section" style={{ gap: 6 }}>
          {[...added, ...nospace, ...present].map((n) => <div key={n.equipmentId} className={`pg-diff-row ${n.status}`}>
            <span className="pg-diff-dot">{n.status === "new" ? "新增" : n.status === "nospace" ? "放不下" : "已有"}</span>
            <div><strong>{n.name}</strong>
              <small>{n.status === "new" ? n.where : n.status === "nospace" ? "场地已到最大长度，请先在场馆里整理" : "不用再加"} · 用于 {n.exercises.join("、")}</small></div>
          </div>)}
          {plan.unmatched.length ? <div className="pg-diff-row"><span className="pg-diff-dot">暂无</span><div><strong>动作库还没有的动作</strong>
            <small>{plan.unmatched.join("、")}：不会加器材，可以在「我的训练」里换成库里的动作。</small></div></div> : null}
        </div>
        {plan.limitProblem && !done ? <div className="pg-msg" role="alert" data-testid="gym-limit">{plan.limitProblem}</div> : null}
        <p className="pg-muted" style={{ margin: 0 }}>{gymLayoutStore.scopeNote}</p>
        {done ? <div className="pg-section">
          <div className="pg-msg ok" role="status"><Check size={14} /> {mode === "replace" ? `已清空旧场馆并摆放本计划全部 ${added.length} 件器材！` : `已加入场馆${added.length ? `，新增 ${added.length} 件器材` : "，器材都已齐全"}。`}</div>
          {!trainingToday && <strong>今日休息</strong>}
          {programId && trainingToday ? (
            <Link className="pg-btn accent full" href={programGymHref(programId)} data-testid="gym-go-follow">去 3D 场馆跟练今日动作 →</Link>
          ) : null}
          {!programId && onJoinForTraining ? <button type="button" className="pg-btn accent full" disabled={busy}
            onClick={joinForTraining} data-testid="gym-join-and-follow">
            {busy ? "正在加入…" : trainingToday ? "加入计划并跟练" : "加入我的训练计划"}
          </button> : null}
          <Link className="pg-btn ghost full" href={programId ? `/training/gym?layout=full&programId=${programId}` : "/training/gym?layout=full"}>去我的场馆看看</Link>
        </div> : <div className="pg-actions pg-sheet-actions">
          <button className="pg-btn ghost" onClick={onClose} disabled={busy}>取消</button>
          <button className="pg-btn accent" onClick={confirm} disabled={busy || Boolean(plan.limitProblem)} data-testid="gym-import-confirm">{busy ? "正在保存…" : mode === "replace" ? `清空并摆放 ${added.length} 件本计划器材` : added.length ? `确认加入 ${added.length} 件` : "确认关联动作"}</button>
        </div>}
      </> : null}
    </section>
  </div></Portal>;
}

// ---------------------------------------------------------------------------
// Exercise picker (swap / add)
// ---------------------------------------------------------------------------
let exerciseCache: Promise<Exercise[]> | null = null;
export function loadExercises() {
  exerciseCache ??= api<{ exercises: Exercise[] }>("/exercises").then((d) => d.exercises).catch((e) => { exerciseCache = null; throw e; });
  return exerciseCache;
}
export type ExerciseChoice = {
  name: string;
  training_type: TrainingType;
  muscle_group: string;
  library?: Exercise;
};

const categoryLabels: Record<TrainingType, string> = { 力量训练: "力量", 有氧运动: "有氧", 无氧运动: "无氧", 拉伸: "拉伸" };

type ExercisePickerProps = { title: string; onPick: (choice: ExerciseChoice) => void; onClose: () => void };

export function ExercisePicker(props: ExercisePickerProps) {
  return <Portal onEscape={props.onClose} onBack={props.onClose}><ExercisePickerContent {...props} /></Portal>;
}

function ExercisePickerContent({ title, onPick, onClose }: ExercisePickerProps) {
  const [all, setAll] = useState<Exercise[] | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<TrainingType | "">("");
  const [muscle, setMuscle] = useState("");
  const [custom, setCustom] = useState<{ name: string; type: TrainingType; muscle: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadExercises().then((items) => { if (alive) setAll(items); }).catch(() => { if (alive) setError("动作库加载失败。"); });
    return () => { alive = false; };
  }, []);
  const categories = (all ?? []).filter((e) => !category || e.training_type === category);
  const muscles = [...new Set(categories.map((e) => e.muscle_group).filter(Boolean))];
  const query = q.trim().toLocaleLowerCase();
  const list = categories.filter((e) => (!muscle || e.muscle_group === muscle)
    && (!query || [e.name, e.equipment].some((value) => value.toLocaleLowerCase().includes(query))));
  const swipe = useSwipeDown(onClose);
  useDialogFocus(swipe.sheet, true);
  return <div className="pg-sheet-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="pg-sheet pg-project-picker" ref={swipe.sheet} role="dialog" aria-modal="true" aria-label={title}>
      <div className="pg-sheet-top" {...swipe.handle}><span className="pg-sheet-grab" aria-hidden="true" />
      <div className="pg-row"><h2>{title}</h2><span className="pg-spacer" /><button className="pg-icon-btn" onClick={onClose} aria-label="关闭"><X size={16} /></button></div></div>
      {custom ? <form className="pg-picker-custom" onSubmit={(event) => {
        event.preventDefault();
        const name = custom.name.trim();
        if (name) onPick({ name, training_type: custom.type, muscle_group: custom.muscle });
      }}>
        <label>项目名称<input className="pg-input" maxLength={40} required autoFocus value={custom.name} placeholder="例如：户外骑行"
          onChange={(e) => setCustom({ ...custom, name: e.target.value })} /></label>
        <div className="pg-picker-fields">
          <label>训练类型<select className="pg-select" value={custom.type}
            onChange={(e) => setCustom({ ...custom, type: e.target.value as TrainingType })}>
            {trainingTypes.map((type) => <option key={type}>{type}</option>)}
          </select></label>
          <label>训练部位<select className="pg-select" value={custom.muscle} onChange={(e) => setCustom({ ...custom, muscle: e.target.value })}>
            {muscleGroups.map((group) => <option key={group}>{group}</option>)}
          </select></label>
        </div>
        <div className="pg-actions">
          <button type="button" className="pg-btn ghost" onClick={() => setCustom(null)}>返回动作库</button>
          <button type="submit" className="pg-btn accent" disabled={!custom.name.trim()}>使用此项目</button>
        </div>
      </form> : <>
        <label className="pg-picker-search">
          <Search size={16} aria-hidden="true" />
          <input className="pg-input" type="search" enterKeyHint="search" aria-label="搜索动作或器械" placeholder="搜索动作或器械"
            value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="pg-picker-categories" role="group" aria-label="训练类型">
          {(["", ...trainingTypes] as const).map((type) => <button key={type} type="button" className="pg-chip small"
            aria-pressed={category === type} onClick={() => { setCategory(type); setMuscle(""); }}>{type ? categoryLabels[type] : "全部"}</button>)}
        </div>
        <div className="pg-picker-tools">
          <select className="pg-select" aria-label="筛选训练部位" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            <option value="">全部部位</option>{muscles.map((group) => <option key={group}>{group}</option>)}
          </select>
          <button type="button" className="pg-btn ghost small"
            onClick={() => setCustom({ name: q.trim().slice(0, 40), type: category || "力量训练", muscle: "全身" })}><Plus size={16} /> 自定义项目</button>
        </div>
        {error ? <div className="pg-msg" role="status">{error}</div> : null}
        <div className="pg-picker-list">
          {list.map((e) => <button type="button" key={e.id} onClick={() => onPick({
            name: e.name, training_type: trainingTypes.find((type) => type === e.training_type) ?? "力量训练",
            muscle_group: e.muscle_group, library: e
          })}><span>{e.name}</span><small>{e.muscle_group} · {e.equipment}</small></button>)}
          {!error && !list.length ? <div className="pg-empty" role="status">{all ? "没有找到项目" : "正在加载动作库…"}</div> : null}
        </div>
      </>}
    </section>
  </div>;
}

// ---------------------------------------------------------------------------
// Exercise demonstration thumbnail + modal sheet (Coach A GIF + library card)
// ---------------------------------------------------------------------------
export type ExerciseDemoTarget = {
  display_name: string;
  exercise_name?: string;
  demo_media_url?: string;
  card_media_url?: string;
  dose?: string;
  note?: string;
  key_points?: string[];
  regression?: string;
};

export function isCoachDemoUrl(url?: string) {
  return Boolean(url && (url.includes("/exercise-media/coach-a/") || url.includes("/api/coach-media/")));
}

export function ExerciseDemoThumb({ target, onOpen }: { target: ExerciseDemoTarget; onOpen: (t: ExerciseDemoTarget) => void }) {
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const reviewedCard = reviewedDemoCard(target.display_name);
  const coachVideo = resolveCoachVideoForTier(canViewCoachRealVideo, target.display_name, target.exercise_name, target.demo_media_url);
  const fallbackDemoUrl = !canViewCoachRealVideo && (target.demo_media_url?.includes("/exercise-media/coach-a/") || target.demo_media_url?.includes("/api/coach-media/"))
    ? ""
    : target.demo_media_url;
  const url = reviewedCard ?? (coachVideo?.gifUrl || fallbackDemoUrl || target.card_media_url || "");
  if (!url) return (reviewedCard === "" || target.key_points?.length || target.note) ? (
    <button type="button" className="pg-ex-thumb is-keypoints" onClick={() => onOpen(target)} aria-label={`查看${target.display_name}动作要点`} data-testid="ex-keypoints-thumb">
      <Lightbulb size={24} strokeWidth={1.8} aria-hidden="true" />
      <span>要点</span>
    </button>
  ) : null;
  const isCoachReal = coachVideo?.sourceType === "coach-a";
  const hasVideo = Boolean(coachVideo || isCoachDemoUrl(url));
  return (
    <button
      type="button"
      className={hasVideo ? "pg-ex-thumb is-coach" : "pg-ex-thumb"}
      onClick={() => onOpen(target)}
      aria-label={`查看${target.display_name}动作演示`}
      data-testid="ex-demo-thumb"
    >
      <ExerciseMedia url={url} alt={`${target.display_name}动作演示`} sizesAttr="112px" />
      <span className="pg-ex-badge">
        {coachVideo ? (
          <>
            <Play size={14} fill="currentColor" />
            <span className="sr-only">{isCoachReal ? "教练视频" : "标准视频"}</span>
            {`${coachVideo.durationSec}s`}
          </>
        ) : hasVideo ? (
          <><Play size={14} fill="currentColor" /> 动作视频</>
        ) : (
          "动作图解"
        )}
      </span>
    </button>
  );
}

export function ExerciseDemoSheet({ target, onClose }: { target: ExerciseDemoTarget; onClose: () => void }) {
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const reviewedCard = reviewedDemoCard(target.display_name);
  const coachVideo = resolveCoachVideoForTier(canViewCoachRealVideo, target.display_name, target.exercise_name, target.demo_media_url);
  const fallbackDemoUrl = !canViewCoachRealVideo && (target.demo_media_url?.includes("/exercise-media/coach-a/") || target.demo_media_url?.includes("/api/coach-media/"))
    ? ""
    : target.demo_media_url;
  const primaryUrl = reviewedCard ?? (coachVideo?.gifUrl || fallbackDemoUrl || target.card_media_url || "");
  const isCoachReal = coachVideo?.sourceType === "coach-a";
  const cardUrl = target.card_media_url && target.card_media_url !== primaryUrl ? target.card_media_url : "";
  const regressionVideo = target.regression ? resolveCoachVideoForTier(canViewCoachRealVideo, target.regression.replace("（燃记建议）", "")) : null;
  const swipe = useSwipeDown(onClose);

  return (
    <Portal onEscape={onClose} onBack={onClose}>
      <div className="pg-sheet-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <section className="pg-sheet pg-demo-sheet" ref={swipe.sheet} role="dialog" aria-modal="true" aria-labelledby="pg-demo-title" data-testid="exercise-demo-sheet">
          <div className="pg-sheet-top" {...swipe.handle}>
            <span className="pg-sheet-grab" aria-hidden="true" />
            <div className="pg-row">
              <div>
                <span className="pg-eyebrow">
                  {coachVideo
                    ? isCoachReal
                      ? "教练实拍示范"
                      : `标准动作示范 · 3D 肌群高亮 (${coachVideo.durationSec}秒视频 + 循环动图)`
                    : reviewedCard === "" ? "动作要点 · 暂无同器械示范" : "标准动作图解"}
                </span>
                <h2 id="pg-demo-title">{target.display_name}</h2>
              </div>
              <span className="pg-spacer" />
              <button className="pg-icon-btn" onClick={onClose} aria-label="关闭"><X size={16} /></button>
            </div>
          </div>

          {coachVideo ? (
            <div data-testid="exercise-demo-stage">
              <CoachVideoPlayer
                video={coachVideo}
                cardUrl={cardUrl || undefined}
                regressionVideo={regressionVideo}
              />
            </div>
          ) : primaryUrl ? (
            <div className={isCoachDemoUrl(primaryUrl) ? "pg-demo-stage is-coach" : "pg-demo-stage"} data-testid="exercise-demo-stage">
              <ExerciseMedia url={primaryUrl} alt={`${target.display_name}动作演示`} eager sizesAttr="(min-width: 900px) 520px, 92vw" />
            </div>
          ) : null}

          <div className="pg-tags">
            {target.dose ? <span className="pg-tag"><span><DoseSegments text={target.dose} /></span></span> : null}
            {target.exercise_name && target.exercise_name !== target.display_name ? (
              <span className="pg-tag ghost">动作库：{target.exercise_name}</span>
            ) : null}
            {target.regression ? <span className="pg-tag ghost">退阶：{target.regression}</span> : null}
          </div>

          {target.note ? <div className="pg-note"><b>计划安排</b>{target.note}</div> : null}

          {target.key_points && target.key_points.length ? (
            <div className="pg-note">
              <b>动作要点</b>
              <ul className="pg-list" style={{ marginTop: 4 }}>
                {target.key_points.map((k) => <li key={k}>{k}</li>)}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </Portal>
  );
}
