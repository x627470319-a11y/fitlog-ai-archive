"use client";
// 燃记教练计划 → 计划 / 训练 pages: today's session from the user's own copy of a program, plus progress.
// Renders nothing for accounts outside the internal test (access check) or without a copied program.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, ChevronUp, Dumbbell } from "lucide-react";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";
import { WEEKDAY_LABELS, doseLabel, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import type { Exercise, TrainingLog, TrainingPlanDraft, TrainingType } from "@/lib/shared/types";
import { readActiveProgram, writeActiveProgram } from "@/lib/client/activeProgram";
import { checkProgramsAccess } from "./access";

/** Monday-first weekday index (0 = 周一). */
export function weekdayIndex(date = new Date()) { return (date.getDay() + 6) % 7; }
function mondayOf(date = new Date()) { const d = new Date(date); d.setDate(d.getDate() - weekdayIndex(d)); d.setHours(0, 0, 0, 0); return d; }
function shortLabel(title: string, index: number) {
  const first = title.split(/[·\s]/)[0]?.trim() ?? "";
  if (/^(推|拉|腿)$/.test(first)) return first;
  const m = title.match(/([A-ZＡ-Ｚ])\b/);
  if (m) return m[1];
  return first.length <= 2 && first ? first : `D${index}`;
}
const doseOf = (e: UserProgramExercise) => doseLabel(e);

export type ProgramToday = {
  program: UserProgram; count: number; weekday: number; day: UserProgramDay | null; nextDay: { weekday: number; day: UserProgramDay } | null;
  weekNo: number; plannedThisWeek: number; doneThisWeek: number; doneToday: Set<string>;
};

/** Pure: today's session and progress for one copied program. */
export function programToday(program: UserProgram, count: number, logs: TrainingLog[], now = new Date()): ProgramToday {
  const weekday = weekdayIndex(now);
  const byIndex = new Map(program.data.days.map((d) => [d.day_index, d]));
  const todayIdx = program.data.schedule[weekday];
  const day = todayIdx ? byIndex.get(todayIdx) ?? null : null;
  let nextDay: ProgramToday["nextDay"] = null;
  for (let k = 1; k <= 7 && !nextDay; k++) {
    const idx = program.data.schedule[(weekday + k) % 7];
    const d = idx ? byIndex.get(idx) : undefined;
    if (d) nextDay = { weekday: (weekday + k) % 7, day: d };
  }
  const names = new Set(program.data.days.flatMap((d) => d.exercises.flatMap((e) => [e.exercise_name, e.display_name])).filter(Boolean));
  const start = formatLocalDate(mondayOf(now));
  const since = program.created_at ? formatLocalDate(new Date(program.created_at)) : start;
  const from = since > start ? since : start;
  const today = formatLocalDate(now);
  const doneThisWeek = new Set(logs.filter((l) => l.date >= from && l.date <= today && names.has(l.exercise_name)).map((l) => l.date)).size;
  const doneToday = new Set(logs.filter((l) => l.date === today).map((l) => l.exercise_name));
  const weekNo = Math.max(1, Math.floor((mondayOf(now).getTime() - mondayOf(new Date(program.created_at || now)).getTime()) / (7 * 86400000)) + 1);
  return { program, count, weekday, day, nextDay, weekNo, plannedThisWeek: program.data.schedule.filter((v) => v !== null).length, doneThisWeek, doneToday };
}

function draftFor(e: UserProgramExercise, day: UserProgramDay, program: UserProgram, library: Exercise[]): TrainingPlanDraft | null {
  const lib = library.find((x) => x.id === e.exercise_id) ?? library.find((x) => x.name === e.exercise_name);
  if (!lib) return null;
  const timed = ["有氧运动", "拉伸"].includes(lib.training_type) && /分钟/.test(e.reps_label);
  return {
    date: todayLocalDate(), training_type: lib.training_type as TrainingType, muscle_group: lib.muscle_group, exercise_name: lib.name,
    sets: 1, reps: timed ? 0 : e.reps, weight_kg: e.weight_kg ?? 0, duration_minutes: timed ? e.reps : 0,
    note: `来自燃记教练计划「${program.title}」${day.title}：${doseOf(e)}${e.note ? `。${e.note}` : ""}`.slice(0, 200)
  };
}

/**
 * variant "training": per-exercise 记录 buttons (onRecord fills the page's form).
 * variant "plan": compact; links to 训练 to log.
 */
export function MyProgramToday({ variant, logs, exercises, onRecord, onPlanAvailable }: {
  variant: "plan" | "training"; logs?: TrainingLog[]; exercises?: Exercise[]; onRecord?: (draft: TrainingPlanDraft, label: string) => void; onPlanAvailable?: (available: boolean) => void;
}) {
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [preferredId, setPreferredId] = useState<number | null>(null);
  const [mine, setMine] = useState<UserProgram[] | null>(() => readSwrCacheInitial<UserProgram[] | null>("programs:mine", null));
  const [ownLogs, setOwnLogs] = useState<TrainingLog[]>(() => readSwrCacheInitial<TrainingLog[]>("training:logs", []));
  const [collapsed, setCollapsed] = useState(false);
  const needLogs = !logs;
  useEffect(() => {
    let alive = true;
    const cachedMine = readSwrCache<UserProgram[]>("programs:mine");
    const cachedLogs = needLogs ? readSwrCache<TrainingLog[]>("training:logs") : null;
    if (cachedMine) setMine(cachedMine);
    if (cachedLogs) setOwnLogs(cachedLogs);

    checkProgramsAccess().then(async (ok) => {
      if (!ok) return;
      const [m, l] = await Promise.all([
        fetch(apiPath("/programs/mine")).then((r) => (r.ok ? r.json() : { programs: [] })),
        !needLogs ? Promise.resolve(null) : fetch(apiPath("/training/logs")).then((r) => (r.ok ? r.json() : { logs: [] }))
      ]);
      if (!alive) return;
      const nextMine = (m.programs ?? []) as UserProgram[];
      setMine(nextMine);
      if (Number.isSafeInteger(m.user_id)) {
        setOwnerId(m.user_id);
        const preferred = readActiveProgram(m.user_id);
        const selected = nextMine.find(p => p.id === preferred) ?? nextMine[0];
        if (selected) { setPreferredId(selected.id); writeActiveProgram(m.user_id, selected.id); }
      }
      writeSwrCache("programs:mine", nextMine);
      if (l) {
        const nextLogs = (l.logs ?? []) as TrainingLog[];
        setOwnLogs(nextLogs);
        writeSwrCache("training:logs", nextLogs);
      }
    }).catch(() => null);
    return () => { alive = false; };
  }, [needLogs]);
  const info = useMemo(() => {
    const selected = mine?.find(p => p.id === preferredId);
    return selected ? programToday(selected, mine!.length, logs ?? ownLogs) : null;
  }, [mine, preferredId, logs, ownLogs]);
  const hasPlan = info !== null;
  useEffect(() => { onPlanAvailable?.(hasPlan); }, [hasPlan, onPlanAvailable]);
  if (!info) return null;
  const { program, day, nextDay, doneToday } = info;
  const labelOf = (idx: number) => { const d = program.data.days.find((x) => x.day_index === idx); return d ? shortLabel(d.title, idx) : `D${idx}`; };
  const todayDone = day ? day.exercises.filter((e) => doneToday.has(e.exercise_name) || doneToday.has(e.display_name)).length : 0;
  const pct = info.plannedThisWeek ? Math.min(100, Math.round((info.doneThisWeek / info.plannedThisWeek) * 100)) : 0;

  return (
    <section className={`panel my-program-today is-compact${collapsed ? " is-collapsed" : ""}`} data-testid="my-program-today" aria-label="燃记教练计划 · 今日训练">
      <label>当前执行计划
        <select aria-label="当前执行计划" value={program.id} onChange={event => {
          const next = Number(event.target.value); if (!ownerId || !mine?.some(p => p.id === next)) return;
          setPreferredId(next); writeActiveProgram(ownerId, next);
        }}>{mine?.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
      </label>
      <div className="my-program-today-head">
        <div className="my-program-today-title">
          <div className="my-program-today-badges">
            <span className="plan-eyebrow">{program.title} · 第 {info.weekNo} 周</span>
            <span className="my-program-mini-stat">
              本周 <b data-testid="week-progress">{info.doneThisWeek}/{info.plannedThisWeek}</b> 天
            </span>
            {day ? (
              <span className="my-program-mini-stat is-accent">
                今日 <b data-testid="today-progress">{todayDone}/{day.exercises.length}</b> 项
              </span>
            ) : null}
          </div>
          <h2>{day ? `今天 · ${day.title}` : "今天休息"}</h2>
        </div>
        <button
          type="button"
          className="mini-action"
          data-testid="my-program-collapse-btn"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((v) => !v)}
        >
          {collapsed ? <>展开 <ChevronDown size={14} /></> : <>收起 <ChevronUp size={14} /></>}
        </button>
      </div>

      <div className="my-program-today-body" hidden={collapsed}>
        <div className="my-program-week-strip" role="list" aria-label="本周安排">
          {WEEKDAY_LABELS.map((wd, i) => {
            const idx = program.data.schedule[i];
            const isToday = i === info.weekday;
            return (
              <div
                key={wd}
                role="listitem"
                aria-label={`周${wd}${idx ? `：${labelOf(idx)}` : "：休息"}${isToday ? "（今天）" : ""}`}
                className={`my-program-wd-pill${isToday ? " is-today" : idx ? " is-scheduled" : ""}`}
              >
                <span>{wd}</span>
                <b>{idx ? labelOf(idx) : "休"}</b>
              </div>
            );
          })}
        </div>

        <div className="my-program-progress-track" aria-hidden="true">
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} />
        </div>

        {day ? (
          variant === "training" ? (
            <div className="plan-exercise-list is-compact-rows">
              {day.exercises.map((e, i) => {
                const done = doneToday.has(e.exercise_name) || doneToday.has(e.display_name);
                const draft = exercises ? draftFor(e, day, program, exercises) : null;
                return (
                  <div className={`plan-exercise-row is-single-line${done ? " is-done" : ""}`} key={e.uid} data-testid="today-exercise">
                    <div className="plan-exercise-inline-info">
                      <strong>
                        <span className="plan-ex-idx">{i + 1}.</span> {e.display_name}
                        {done ? <Check size={14} aria-label="今天已记录" style={{ marginLeft: 4, verticalAlign: -2, color: "var(--accent-ink, var(--accent))" }} /> : null}
                      </strong>
                      <span className="plan-ex-dose-inline">
                        {doseOf(e)}{e.rest_seconds ? ` · 休${e.rest_seconds}s` : ""}
                      </span>
                    </div>
                    {draft && onRecord ? (
                      <button className="mini-action primary is-compact-btn" type="button" onClick={() => onRecord(draft, e.display_name)}>
                        <Dumbbell size={14} />
                        {done ? "再记" : draft.duration_minutes > 0 ? "记录时长" : "记1组"}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="empty-text" style={{ margin: 0, fontSize: "var(--fs-sub)" }}>
              今日动作：{day.exercises.slice(0, 5).map((e) => e.display_name).join("、")}
              {day.exercises.length > 5 ? ` 等 ${day.exercises.length} 项` : ""}
            </p>
          )
        ) : (
          <p className="empty-text" style={{ margin: 0, fontSize: "var(--fs-sub)" }}>
            {nextDay ? `下次训练：周${WEEKDAY_LABELS[nextDay.weekday]} · ${nextDay.day.title}` : "这份计划还没有安排训练日。"}
          </p>
        )}

        <div className="my-program-footer-actions">
          {variant === "plan" && day ? (
            <Link className="button primary small-btn" href="/training" data-testid="today-go-log">
              去记录今天的训练
            </Link>
          ) : null}
          <Link className="button secondary small-btn" href={`/training/gym?mode=program&programId=${program.id}`} data-testid="today-go-gym">
            去 3D 场馆跟练 →
          </Link>
          <Link className="button secondary small-btn" href={`/programs/mine/${program.id}`}>
            调整计划 <ChevronRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
}
