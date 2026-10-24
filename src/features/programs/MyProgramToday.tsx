"use client";
// 名师计划 → 计划 / 训练 pages: today's session from the user's own copy of a program, plus progress.
// Renders nothing for accounts outside the internal test (access check) or without a copied program.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck2, Check, ChevronRight, Dumbbell } from "lucide-react";
import { apiPath } from "@/lib/shared/basePath";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";
import { WEEKDAY_LABELS, doseLabel, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import type { Exercise, TrainingLog, TrainingPlanDraft, TrainingType } from "@/lib/shared/types";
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
    sets: timed ? 1 : e.sets, reps: timed ? 0 : e.reps, weight_kg: e.weight_kg ?? 0, duration_minutes: timed ? e.reps : 0,
    note: `来自名师计划「${program.title}」${day.title}：${doseOf(e)}${e.note ? `。${e.note}` : ""}`.slice(0, 200)
  };
}

/**
 * variant "training": per-exercise 记录 buttons (onRecord fills the page's form).
 * variant "plan": compact; links to 训练 to log.
 */
export function MyProgramToday({ variant, logs, exercises, onRecord }: {
  variant: "plan" | "training"; logs?: TrainingLog[]; exercises?: Exercise[]; onRecord?: (draft: TrainingPlanDraft, label: string) => void;
}) {
  const [mine, setMine] = useState<UserProgram[] | null>(null);
  const [ownLogs, setOwnLogs] = useState<TrainingLog[]>([]);
  const needLogs = !logs;
  useEffect(() => {
    let alive = true;
    checkProgramsAccess().then(async (ok) => {
      if (!ok) return;
      const [m, l] = await Promise.all([
        fetch(apiPath("/programs/mine")).then((r) => (r.ok ? r.json() : { programs: [] })),
        !needLogs ? Promise.resolve(null) : fetch(apiPath("/training/logs")).then((r) => (r.ok ? r.json() : { logs: [] }))
      ]);
      if (!alive) return;
      setMine(m.programs ?? []);
      if (l) setOwnLogs(l.logs ?? []);
    }).catch(() => null);
    return () => { alive = false; };
  }, [needLogs]);
  const info = useMemo(() => (mine?.length ? programToday(mine[0], mine.length, logs ?? ownLogs) : null), [mine, logs, ownLogs]);
  if (!info) return null;
  const { program, day, nextDay, doneToday } = info;
  const labelOf = (idx: number) => { const d = program.data.days.find((x) => x.day_index === idx); return d ? shortLabel(d.title, idx) : `D${idx}`; };
  const todayDone = day ? day.exercises.filter((e) => doneToday.has(e.exercise_name) || doneToday.has(e.display_name)).length : 0;
  const pct = info.plannedThisWeek ? Math.min(100, Math.round((info.doneThisWeek / info.plannedThisWeek) * 100)) : 0;

  return <section className="panel my-program-today" data-testid="my-program-today" aria-label="名师计划 · 今日训练">
    <div className="section-head">
      <div>
        <span className="plan-eyebrow">名师计划 · 第 {info.weekNo} 周 · 内测</span>
        <h2>{day ? `今天 · ${day.title}` : "今天休息"}</h2>
        <p>{program.title} · {program.coach_display_name || "燃记编辑部"}{info.count > 1 ? ` · 共加入 ${info.count} 份` : ""}</p>
      </div>
      <CalendarCheck2 size={22} />
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }} role="list" aria-label="本周安排">
      {WEEKDAY_LABELS.map((wd, i) => {
        const idx = program.data.schedule[i];
        const isToday = i === info.weekday;
        return <div key={wd} role="listitem" aria-label={`周${wd}${idx ? `：${labelOf(idx)}` : "：休息"}${isToday ? "（今天）" : ""}`}
          style={{ display: "grid", placeItems: "center", gap: 2, padding: "6px 0", borderRadius: "var(--r-sm)", fontSize: 11,
            background: isToday ? "var(--accent)" : idx ? "var(--block)" : "var(--surface)", color: isToday ? "var(--on-accent)" : idx ? "var(--on-block)" : "var(--muted)",
            border: "var(--bw) solid " + (isToday ? "var(--accent)" : idx ? "var(--block)" : "var(--line)") }}>
          <span>{wd}</span><b style={{ fontSize: 14 }}>{idx ? labelOf(idx) : "休"}</b>
        </div>;
      })}
    </div>

    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
        <span>本周已练 <b data-testid="week-progress">{info.doneThisWeek}/{info.plannedThisWeek}</b> 天</span>
        {day ? <span>今天完成 <b data-testid="today-progress">{todayDone}/{day.exercises.length}</b> 个动作</span> : null}
      </div>
      <div style={{ height: 8, borderRadius: "var(--r-chip)", background: "var(--surface)", border: "var(--bw) solid var(--line)", overflow: "hidden" }} aria-hidden="true">
        <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} />
      </div>
    </div>

    {day ? (variant === "training" ? <div className="plan-exercise-list">
      {day.exercises.map((e) => {
        const done = doneToday.has(e.exercise_name) || doneToday.has(e.display_name);
        const draft = exercises ? draftFor(e, day, program, exercises) : null;
        return <div className="plan-exercise-row" key={e.uid} data-testid="today-exercise">
          <div>
            <strong>{e.display_name}{done ? <Check size={14} aria-label="今天已记录" style={{ marginLeft: 6, verticalAlign: -2, color: "var(--accent-ink, var(--accent))" }} /> : null}</strong>
            <span>{doseOf(e)}{e.rest_seconds ? ` · 休息 ${e.rest_seconds} 秒` : ""}{e.exercise_id && e.exercise_name && e.exercise_name !== e.display_name ? ` · 动作库：${e.exercise_name}` : ""}</span>
            {e.note ? <small>{e.note}</small> : null}
          </div>
          {draft && onRecord ? <button className="mini-action primary" type="button" onClick={() => onRecord(draft, e.display_name)}><Dumbbell size={14} />{done ? "再记" : "记录"}</button> : null}
        </div>;
      })}
    </div> : <p className="empty-text" style={{ margin: 0 }}>{day.exercises.slice(0, 4).map((e) => e.display_name).join("、")}{day.exercises.length > 4 ? ` 等 ${day.exercises.length} 个动作` : ""}</p>)
      : <p className="empty-text" style={{ margin: 0 }}>{nextDay ? `下次训练：周${WEEKDAY_LABELS[nextDay.weekday]} · ${nextDay.day.title}` : "这份计划还没有安排训练日。"}</p>}

    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {variant === "plan" && day ? <Link className="button primary" href="/training" data-testid="today-go-log">去记录今天的训练</Link> : null}
      <Link className="button secondary" href="/training/gym?mode=program" data-testid="today-go-gym">去 3D 场馆跟练 →</Link>
      <Link className="button secondary" href={`/programs/mine/${program.id}`}>查看 / 调整计划 <ChevronRight size={16} /></Link>
    </div>
  </section>;
}
