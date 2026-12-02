"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Repeat2, Save, Trash2, Warehouse } from "lucide-react";
import { apiPath, appBasePath } from "@/lib/shared/basePath";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { useDialogFocus } from "@/lib/client/useDialogFocus";
import { useUnsavedChanges } from "@/lib/client/useUnsavedChanges";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import type { Exercise } from "@/lib/shared/types";
import { WEEKDAY_LABELS, doseLabel, programGymHref, scheduledProgramDay, weekdayIndex, type UserProgram, type UserProgramData, type UserProgramExercise } from "@/lib/shared/programs";
import { ExerciseDemoSheet, ExerciseDemoThumb, ExercisePicker, GymImportSheet, MatchBadge, api, dayShortLabel, type ExerciseDemoTarget } from "@/features/programs/ui";
import { accountOwner } from "@/lib/client/accountOwner";
import { subscribeProgramChanges } from "@/lib/client/programSelection";
import { RemoveProgramButton } from "@/features/programs/RemoveProgramButton";

type PickerTarget = { day: number; uid?: string } | null;

export default function MyProgramPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const localDate = useLocalToday();
  const [program, setProgram] = useState<UserProgram | null>(null);
  const [title, setTitle] = useState("");
  const [data, setData] = useState<UserProgramData | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [gymOpen, setGymOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<ExerciseDemoTarget | null>(null);
  const [chosenDay, setChosenDay] = useState<{ programId: number; index: number } | null>(null);
  // Mobile #17: delete is immediate but undoable for 5 s.
  const [undo, setUndo] = useState<{ day: number; index: number; exercise: UserProgramExercise } | null>(null);
  const undoTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(undoTimer.current), []);

  function load(p: UserProgram, restore = true) {
    setProgram(p); setTitle(p.title); setData(p.data); setSaved(JSON.stringify({ t: p.title, d: p.data }));
    // A draft is only read after the API confirms ownership of this globally unique program ID.
    try {
      const draft = restore ? JSON.parse(localStorage.getItem(`fitlog:program-draft:v1:${p.id}`) || "null") : null;
      if (draft && draft.baseUpdatedAt === p.updated_at && typeof draft.title === "string" && Array.isArray(draft.data?.days) && Array.isArray(draft.data?.schedule)) {
        setTitle(draft.title); setData(draft.data); setMessage("已恢复上次未保存的修改，请检查后保存。");
      }
    } catch { /* ignore invalid local drafts */ }
  }
  const dirty = data !== null && JSON.stringify({ t: title, d: data }) !== saved;
  const editor = useRef({ id, dirty, busy, updated: program?.updated_at });
  editor.current = { id, dirty, busy, updated: program?.updated_at };
  useEffect(() => {
    let alive = true, request = 0;
    setProgram(null); setData(null); setError(""); setMessage(""); setBusy(false); setChosenDay(null);
    const refresh = async (initial = false) => {
      const sequence = ++request;
      try {
        const owner = accountOwner();
        const response = await fetch(apiPath(`/programs/mine/${id}`), { cache: "no-store", headers: owner ? { "X-Fitlog-Owner": String(owner) } : {} });
        const detail = await response.json();
        if (!alive || sequence !== request || owner !== accountOwner()) return;
        if (response.status === 404 && owner !== null && response.headers.get("X-Fitlog-Cached") !== "1") {
          editor.current = { id, dirty: false, busy: false, updated: undefined };
          setProgram(null); setData(null); setBusy(false); setMessage("");
          setError("当前账号下找不到这份计划。");
          return;
        }
        if (!response.ok) throw new Error(detail.error || "计划加载失败");
        if (!Number.isSafeInteger(detail.user_id) || response.headers.get("X-Fitlog-Owner") !== String(detail.user_id)
          || (owner && detail.user_id !== owner) || response.headers.get("X-Fitlog-Cached") === "1") throw new Error("请联网重新加载个人计划。");
        const program = detail.program as UserProgram;
        const current = editor.current;
        if (initial || (!current.dirty && !current.busy && current.updated !== program.updated_at)) {
          load(program);
        }
        if (!current.dirty && !current.busy) setError("");
      } catch (e) {
        if (alive && sequence === request) setError(e instanceof Error ? e.message : "加载失败");
      }
    };
    void refresh(true);
    const stop = subscribeProgramChanges(() => void refresh(), () => {
      editor.current = { id, dirty: false, busy: false, updated: undefined };
      setProgram(null); setData(null); setTitle(""); setSaved(""); setError(""); setMessage("");
    });
    return () => { alive = false; stop(); };
  }, [id]);
  const { pendingHref, cancelLeave, allowLeave } = useUnsavedChanges(dirty);
  const leaveDialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(leaveDialogRef, !!pendingHref);
  useEffect(() => {
    if (!program || String(program.id) !== id || !data) return;
    try {
      const key = `fitlog:program-draft:v1:${program.id}`;
      if (dirty) localStorage.setItem(key, JSON.stringify({ title, data, baseUpdatedAt: program.updated_at }));
      else {
        const old = JSON.parse(localStorage.getItem(key) || "null");
        if (!old || old.baseUpdatedAt === program.updated_at) localStorage.removeItem(key);
      }
    } catch { /* The navigation warning remains available if storage is full. */ }
  }, [dirty, title, data, program, id]);
  const allExercises = useMemo(() => data?.days.flatMap((d) => d.exercises.map((e) => ({ id: e.exercise_id, name: e.display_name }))) ?? [], [data]);

  if (error && !data) return <div className="pg-page"><ErrorBlock message={error} /><Link className="pg-btn ghost" href="/programs?tab=mine">返回我加入的计划</Link></div>;
  if (!data || !program) return <LoadingBlock label="正在加载我的计划…" />;
  const labelOf = (i: number) => { const d = data.days.find((x) => x.day_index === i); return d ? dayShortLabel(d.title, i) : `D${i}`; };
  const today = weekdayIndex(new Date(localDate + "T12:00:00"));
  const todayDay = scheduledProgramDay(data, today);
  const openDay = chosenDay?.programId === program.id ? chosenDay.index : todayDay?.day_index;
  const setOpenDay = (index: number) => setChosenDay({ programId: program.id, index });

  function patchExercise(day: number, uid: string, patch: Partial<UserProgramExercise>) {
    setData((d) => d && ({ ...d, days: d.days.map((x) => x.day_index !== day ? x : { ...x, exercises: x.exercises.map((e) => e.uid === uid ? { ...e, ...patch } : e) }) }));
  }
  function move(day: number, uid: string, delta: number) {
    setData((d) => d && ({ ...d, days: d.days.map((x) => {
      if (x.day_index !== day) return x;
      const list = [...x.exercises]; const i = list.findIndex((e) => e.uid === uid); const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return x;
      [list[i], list[j]] = [list[j], list[i]]; return { ...x, exercises: list };
    }) }));
  }
  function remove(day: number, uid: string) {
    const list = data?.days.find((x) => x.day_index === day)?.exercises ?? [];
    const index = list.findIndex((e) => e.uid === uid);
    if (index < 0) return;
    setUndo({ day, index, exercise: list[index] });
    window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 5000);
    setData((d) => d && ({ ...d, days: d.days.map((x) => x.day_index !== day ? x : { ...x, exercises: x.exercises.filter((e) => e.uid !== uid) }) }));
  }
  function undoRemove() {
    if (!undo) return;
    const { day, index, exercise } = undo;
    setData((d) => d && ({ ...d, days: d.days.map((x) => {
      if (x.day_index !== day || x.exercises.some((e) => e.uid === exercise.uid)) return x;
      const list = [...x.exercises]; list.splice(Math.min(index, list.length), 0, exercise); return { ...x, exercises: list };
    }) }));
    setOpenDay(day); setUndo(null); window.clearTimeout(undoTimer.current);
  }
  function picked(e: Exercise) {
    if (!picker) return;
    const target = picker;
    const keyPoints = e.steps ? [e.steps] : [];
    const fresh: Partial<UserProgramExercise> = {
      display_name: e.name, exercise_name: e.name, exercise_id: e.id, match: "exact",
      demo_media_url: e.demo_media_url, card_media_url: e.demo_media_url, key_points: keyPoints,
      gym_equipment_id: undefined
    };
    if (target.uid) patchExercise(target.day, target.uid, fresh);
    else setData((d) => d && ({ ...d, days: d.days.map((x) => x.day_index !== target.day ? x : { ...x, exercises: [...x.exercises, {
      uid: `n${Date.now().toString(36)}`, display_name: e.name, exercise_name: e.name, exercise_id: e.id, match: "exact",
      sets: 3, reps: 10, reps_label: "", weight_kg: null, rest_seconds: 60, note: "",
      demo_media_url: e.demo_media_url, card_media_url: e.demo_media_url, key_points: keyPoints }] }) }));
    setPicker(null);
  }
  async function save(extra: Record<string, unknown> = {}, nextData = data) {
    const saveOwner = accountOwner();
    setBusy(true); setError(""); setMessage("");
    try {
      if (nextData!.days.some((d) => !d.exercises.length)) throw new Error("每个训练日至少保留 1 个动作。");
      const r = await api<{ program: UserProgram }>(`/programs/mine/${id}`, { method: "PUT", body: JSON.stringify({ title, data: nextData, make_active: true, base_updated_at: program!.updated_at, ...extra }) });
      if (editor.current.id !== id || !editor.current.updated || accountOwner() !== saveOwner) return false;
      try { localStorage.removeItem(`fitlog:program-draft:v1:${r.program.id}`); } catch { /* ignore */ }
      load(r.program, false); setMessage("已保存，正在执行此计划。"); return true;
    } catch (e) {
      if (editor.current.id === id && editor.current.updated && accountOwner() === saveOwner) setError(e instanceof Error ? e.message : "保存失败");
      return false;
    }
    finally { if (editor.current.id === id) setBusy(false); }
  }
  function leave() {
    if (!pendingHref) return;
    allowLeave();
    const next = new URL(pendingHref);
    if (next.origin !== location.origin) { location.assign(next.href); return; }
    const pathname = appBasePath && next.pathname.startsWith(appBasePath) ? next.pathname.slice(appBasePath.length) || "/" : next.pathname;
    router.push(pathname + next.search + next.hash);
  }

  return <div className="pg-page" data-testid="my-program">
    <div className="pg-row"><Link className="pg-icon-btn" href="/programs?tab=mine" aria-label="返回"><ArrowLeft size={16} /></Link>
      <span className="pg-eyebrow">我的训练 · 来自燃记教练计划</span><span className="pg-spacer" /></div>

    <section className="pg-card tone-block pg-hero">
      <label className="pg-muted" style={{ color: "inherit", opacity: .7 }} htmlFor="pg-title">计划名称</label>
      <input id="pg-title" className="pg-input" style={{ fontSize: "var(--fs-h1)", fontWeight: 700, background: "transparent", color: "inherit", borderColor: "var(--f2)" }} value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
      <div className="pg-tags">
        {program.customized || dirty ? <span className="pg-tag">已个性化</span> : <span className="pg-tag ghost">原版</span>}
        <span className="pg-tag ghost">{program.coach_display_name || "燃记编辑部"}{program.source_title !== title ? ` · ${program.source_title}` : ""}</span>
        {program.gym_imported_at ? <span className="pg-tag ghost">已加入场馆</span> : null}
      </div>
      <div className="pg-schedule" role="group" aria-labelledby="pg-schedule-title">
        <div className="pg-schedule-head">
          <h2 id="pg-schedule-title">每周安排</h2>
          <span>点日期调整</span>
        </div>
        <div className="pg-wd-select">
          {WEEKDAY_LABELS.map((wd, i) => <label key={wd}>
            <span>{wd}</span>
            <select aria-label={`周${wd}`} aria-current={i === today ? "date" : undefined} className={data.schedule[i] ? "train" : ""} value={data.schedule[i] ?? ""} onChange={(e) => {
              const v = e.target.value ? Number(e.target.value) : null;
              setData((d) => d && ({ ...d, schedule: d.schedule.map((x, k) => (k === i ? v : x)) }));
            }}>
              <option value="">休</option>
              {data.days.map((day) => <option key={day.day_index} value={day.day_index}>{labelOf(day.day_index)}</option>)}
            </select>
          </label>)}
        </div>
      </div>
      <div className="pg-row pg-gym-today" aria-live="polite">
        {todayDay ? <Link className="pg-btn accent small pg-gym-follow" href={programGymHref(program.id)} data-testid="btn-gym-follow">去 3D 场馆跟练 · 今日{todayDay.title}</Link> : <strong>今日休息</strong>}
      </div>
    </section>

    <section className="pg-section">
      <h2>动作 <small>{openDay == null ? "点训练日查看或调整动作" : "点「换」可以替换成动作库里的动作"}</small></h2>
      <div className="pg-chips">{data.days.map((d) => <button key={d.day_index} className="pg-chip" aria-pressed={openDay === d.day_index} onClick={() => setOpenDay(d.day_index)}>{labelOf(d.day_index)} · {d.title.replace(/^[^·]*·\s*/, "") || d.title}</button>)}</div>
      {data.days.filter((d) => d.day_index === openDay).map((day) => <div key={day.day_index} className="pg-section">
        {day.exercises.map((e, idx) => <div key={e.uid} className="pg-edit-ex" data-testid="edit-exercise">
          <header>
            <ExerciseDemoThumb
              target={{
                display_name: e.display_name,
                exercise_name: e.exercise_name,
                demo_media_url: e.demo_media_url,
                card_media_url: e.card_media_url,
                dose: doseLabel(e),
                note: e.note,
                key_points: e.key_points,
                regression: e.regression
              }}
              onOpen={setDemoTarget}
            />
            <strong>{e.display_name}<MatchBadge match={e.match} />{e.exercise_id && e.exercise_name !== e.display_name ? <span className="pg-ex-meta">动作库：{e.exercise_name}</span> : null}</strong>
            <button className="pg-icon-btn" onClick={() => move(day.day_index, e.uid, -1)} disabled={idx === 0} aria-label="上移"><ArrowUp size={14} /></button>
            <button className="pg-icon-btn" onClick={() => move(day.day_index, e.uid, 1)} disabled={idx === day.exercises.length - 1} aria-label="下移"><ArrowDown size={14} /></button>
            <button className="pg-icon-btn" onClick={() => setPicker({ day: day.day_index, uid: e.uid })} aria-label={`替换${e.display_name}`} title="换动作"><Repeat2 size={14} /></button>
            <button className="pg-icon-btn danger" onClick={() => remove(day.day_index, e.uid)} aria-label={`删除${e.display_name}`} disabled={day.exercises.length <= 1}><Trash2 size={14} /></button>
          </header>
          <div className="pg-edit-grid">
            <label>组数<input type="number" inputMode="numeric" min={1} max={20} value={e.sets} onChange={(ev) => patchExercise(day.day_index, e.uid, { sets: Number(ev.target.value) || 1 })} /></label>
            <label>次数<input type="number" inputMode="numeric" min={0} max={200} value={e.reps} onChange={(ev) => patchExercise(day.day_index, e.uid, { reps: Number(ev.target.value) || 0, reps_label: "" })} /></label>
            <label>重量 kg<input type="number" inputMode="decimal" min={0} step={0.5} placeholder="—" value={e.weight_kg ?? ""} onChange={(ev) => patchExercise(day.day_index, e.uid, { weight_kg: ev.target.value === "" ? null : Number(ev.target.value) })} /></label>
            <label>休息 秒<input type="number" inputMode="numeric" min={0} max={900} step={15} value={e.rest_seconds} onChange={(ev) => patchExercise(day.day_index, e.uid, { rest_seconds: Number(ev.target.value) || 0 })} /></label>
          </div>
          {e.reps_label ? <span className="pg-muted">原计划：{doseLabel(e)}</span> : null}
          {e.match === "none" ? <span className="pg-muted">动作库暂无这个动作：可以照常训练，或点「换」选库里的动作，场馆才能关联器材。</span> : null}
        </div>)}
        <button className="pg-btn ghost full" onClick={() => setPicker({ day: day.day_index })}><Plus size={16} /> 添加动作</button>
      </div>)}
    </section>

    {error ? <ErrorBlock message={error} /> : null}
    {message ? <div className="pg-msg ok" role="status">{message}</div> : null}
    <div className="pg-actions pg-actions-sticky">
      <button className="pg-btn ghost" onClick={() => setGymOpen(true)} data-testid="btn-gym-import"><Warehouse size={16} /> 一键加入场馆</button>
      <button className="pg-btn accent" onClick={() => save()} disabled={busy || !dirty} data-testid="btn-save"><Save size={16} /> {busy ? "保存中…" : dirty ? "保存修改" : "已保存"}</button>
    </div>
    <RemoveProgramButton program={program} disabled={busy} onRemoved={() => { allowLeave(); router.replace("/programs?tab=mine"); }} />

    {undo ? <div className="pg-undo-toast" role="status" data-testid="undo-toast">
      <span>已删除「{undo.exercise.display_name}」</span>
      <button type="button" onClick={undoRemove}>撤销</button>
    </div> : null}

    {pendingHref ? <div ref={leaveDialogRef} className="pg-sheet-back" role="dialog" aria-modal="true" aria-label="计划有未保存修改">
      <section className="pg-sheet"><h2>计划还有未保存的修改</h2><p>可以先保存再离开，也可以保留本机草稿，下次回来继续编辑。</p>
        <button type="button" className="pg-btn accent full" disabled={busy} onClick={async () => { if (await save()) leave(); }}>保存后离开</button>
        <button type="button" className="pg-btn ghost full" onClick={leave}>离开，保留本机草稿</button>
        <button type="button" className="pg-btn ghost full" onClick={cancelLeave}>继续编辑</button>
      </section>
    </div> : null}
    {picker ? <ExercisePicker title={picker.uid ? "换成哪个动作？" : "添加动作"} onPick={picked} onClose={() => setPicker(null)} /> : null}
    {demoTarget ? <ExerciseDemoSheet target={demoTarget} onClose={() => setDemoTarget(null)} /> : null}
    {gymOpen ? <GymImportSheet exercises={allExercises} title={title} programId={program.id} trainingToday={Boolean(todayDay)} onClose={() => setGymOpen(false)} onApplied={async (plan) => {
      const next: UserProgramData = { ...data, days: data.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.exercise_id && plan.links[e.exercise_id] ? { ...e, gym_equipment_id: plan.links[e.exercise_id] } : e)) })) };
      setData(next);
      const ok = await save({ gym_imported: true }, next);
      if (!ok) throw new Error("场馆已更新，但动作关联没保存成功，请点保存。");
    }} /> : null}
  </div>;
}
