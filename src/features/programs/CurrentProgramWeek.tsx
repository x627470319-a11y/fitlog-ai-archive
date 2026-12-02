"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { WEEKDAY_LABELS, doseLabel, programGymHref, scheduledProgramDay, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import { programExerciseDraft, shortLabel, type ProgramToday } from "./MyProgramToday";
import type { Exercise, TrainingPlanDraft } from "@/lib/shared/types";
import styles from "./CurrentProgramWeek.module.css";

function ExerciseList({ day, completed, prepare, onRecord }: {
  day: UserProgramDay;
  completed?: Set<string>;
  onRecord: (draft: TrainingPlanDraft) => void;
  prepare: (exercise: UserProgramExercise, day: UserProgramDay) => TrainingPlanDraft | null;
}) {
  return (
    <ol className={styles.exercises}>
      {day.exercises.map((exercise) => {
        const draft = prepare(exercise, day);
        const done = completed?.has(exercise.display_name) || completed?.has(exercise.exercise_name);
        return (
          <li key={exercise.uid}>
            <strong>
              {exercise.display_name}
              {done ? <Check size={16} role="img" aria-label="当天已记录" /> : null}
            </strong>
            <span>
              {doseLabel(exercise)}
              {exercise.weight_kg != null && exercise.weight_kg > 0 ? ` · ${exercise.weight_kg} kg` : ""}
              {exercise.rest_seconds > 0 ? ` · 休息 ${exercise.rest_seconds} 秒` : ""}
            </span>
            {draft && <button type="button" className="mini-action primary" onClick={() => onRecord(draft)}>
              {draft.duration_minutes ? "记录时长" : "记1组"}
            </button>}
            {exercise.note ? <small>{exercise.note}</small> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function CurrentProgramWeek({ info, programs, onSelect, exercises, onRecord }: {
  info: ProgramToday;
  programs: UserProgram[];
  onSelect: (id: number) => void;
  exercises: Exercise[];
  onRecord: (draft: TrainingPlanDraft) => void;
}) {
  const { program } = info;
  const [pickedWeekday, setPickedWeekday] = useState<number | null>(null);
  const weekday = pickedWeekday ?? info.weekday;
  const isToday = weekday === info.weekday;
  const future = weekday > info.weekday;
  const date = info.weekDates[weekday];
  const dateLabel = `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8))} 日`;
  const prepare = (exercise: UserProgramExercise, day: UserProgramDay) =>
    future ? null : programExerciseDraft(exercise, day, program, exercises, date);
  const day = scheduledProgramDay(program.data, weekday);
  const dayLabel = isToday ? "今天" : `周${WEEKDAY_LABELS[weekday]}`;
  const unscheduled = program.data.days.filter(d => !program.data.schedule.includes(d.day_index));
  const completed = info.recordedNames.get(date);
  const alreadyRecorded = (e: UserProgramExercise) => completed?.has(e.display_name) || completed?.has(e.exercise_name);
  const doneCount = day?.exercises.filter(alreadyRecorded).length;
  const nextExercise = isToday && day ? day.exercises.find(e => !alreadyRecorded(e)) ?? day.exercises[0] : null;
  const todayDraft = day && nextExercise ? prepare(nextExercise, day) : null;

  return (
    <section className={`panel ${styles.panel}`} data-testid="my-program-today" aria-label="当前执行计划">
      <header className={styles.head}>
        <div>
          <h2>本周安排</h2>
          <p>第 {info.weekNo} 周 · 已按计划记录 <b data-testid="week-progress">{info.doneThisWeek}/{info.plannedThisWeek}</b> 天</p>
        </div>
        {programs.length > 1 ? (
          <label className={styles.switcher}>
            <span>切换计划</span>
            <select aria-label="当前执行计划" value={program.id} onChange={event => onSelect(Number(event.target.value))}>
              {programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
        ) : null}
      </header>

      <div className={styles.week} role="group" aria-label="本周安排">
        {WEEKDAY_LABELS.map((label, i) => {
          const entry = scheduledProgramDay(program.data, i);
          const today = i === info.weekday;
          return (
            <button key={label} type="button" className={styles.weekday}
              aria-label={`周${label} · ${entry?.title ?? "休息"}${today ? "（今天）" : ""}`}
              aria-pressed={weekday === i} aria-current={today ? "date" : undefined}
              onClick={() => setPickedWeekday(i)}>
              <span>{today ? "今天" : `周${label}`}</span>
              <b>{entry ? shortLabel(entry.title, entry.day_index) : "休"}</b>
            </button>
          );
        })}
      </div>

      <div className={styles.day} aria-live="polite">
        <header className={styles.dayHead}>
          <h3>{dayLabel} · {day?.title ?? "休息"}</h3>
          <span>
            <time dateTime={date}>{dateLabel}</time>
            {day && !future ? <> · 已记录 <b data-testid={isToday ? "today-progress" : "day-progress"}>{doneCount}/{day.exercises.length}</b> 项</> : null}
            {future ? " · 计划预览" : null}
          </span>
        </header>
        {day ? (
          <>
            {day.focus && day.focus !== day.title ? <p>{day.focus}</p> : null}
            <ExerciseList day={day} prepare={prepare} onRecord={onRecord} completed={completed} />
          </>
        ) : isToday && info.nextDay ? <p>下次训练是周{WEEKDAY_LABELS[info.nextDay.weekday]} · {info.nextDay.day.title}</p> : null}
      </div>

      <div className="my-program-footer-actions">
        {isToday && day ? (
          <>
            {todayDraft && <button type="button" className="button primary small-btn" data-testid="today-go-log"
              onClick={() => onRecord(todayDraft)}>记录今天的训练</button>}
            <Link className="button secondary small-btn" href={programGymHref(program.id)} data-testid="today-go-gym">去 3D 场馆跟练</Link>
          </>
        ) : null}
        <Link className="mini-action" href={`/programs/mine/${program.id}`}>调整计划 <ChevronRight size={14} /></Link>
      </div>

      {unscheduled.map(d => (
        <details key={d.day_index} className={styles.unscheduled}>
          <summary>{d.title} · 未排期</summary>
          <ExerciseList day={d} prepare={prepare} onRecord={onRecord} />
        </details>
      ))}
    </section>
  );
}
