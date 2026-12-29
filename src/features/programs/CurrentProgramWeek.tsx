"use client";
import { DoseSegments } from "@/features/programs/DoseText";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { WEEKDAY_LABELS, doseLabel, programGymHref, scheduledProgramDay, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import { ProgramWeekDays } from "./ProgramWeekDays";
import { programExerciseDraft, programExerciseRecorded, type ProgramToday } from "./MyProgramToday";
import type { Exercise, TrainingLog, TrainingPlanDraft } from "@/lib/shared/types";
import styles from "./CurrentProgramWeek.module.css";

function ExerciseList({ day, completed, prepare, onRecord }: {
  day: UserProgramDay;
  completed?: TrainingLog[];
  onRecord: (draft: TrainingPlanDraft) => void;
  prepare: (exercise: UserProgramExercise, day: UserProgramDay) => TrainingPlanDraft | null;
}) {
  return (
    <ol className={styles.exercises}>
      {day.exercises.map((exercise) => {
        const draft = prepare(exercise, day);
        const done = programExerciseRecorded(exercise, completed);
        return (
          <li key={exercise.uid}>
            <strong>
              {exercise.display_name}
              {done ? <Check size={16} role="img" aria-label="当天已记录" /> : null}
            </strong>
            <span>
              <DoseSegments text={doseLabel(exercise)} />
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

export function CurrentProgramWeek({ info, programs, pendingProgramId, onSelect, exercises, onRecord }: {
  info: ProgramToday;
  programs: UserProgram[];
  pendingProgramId: number | null;
  onSelect: (id: number) => void;
  exercises: Exercise[];
  onRecord: (draft: TrainingPlanDraft) => void;
}) {
  const { program } = info;
  const [picked, setPicked] = useState<{ programId: number; weekday: number } | null>(null);
  const weekday = picked?.programId === program.id ? picked.weekday : info.weekday;
  const isToday = weekday === info.weekday;
  const future = weekday > info.weekday;
  const date = info.weekDates[weekday];
  const dateLabel = `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8))} 日`;
  const prepare = (exercise: UserProgramExercise, day: UserProgramDay) =>
    future ? null : programExerciseDraft(exercise, day, program, exercises, date);
  const day = scheduledProgramDay(program.data, weekday);
  const dayLabel = isToday ? "今天" : `周${WEEKDAY_LABELS[weekday]}`;
  const unscheduled = program.data.days.filter(d => !program.data.schedule.includes(d.day_index));
  const completed = info.recordedLogs.get(date);
  const alreadyRecorded = (e: UserProgramExercise) => programExerciseRecorded(e, completed);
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
          <fieldset className={styles.switcher} disabled={pendingProgramId !== null} aria-busy={pendingProgramId !== null}>
            <legend>切换计划</legend>
            <div className={styles.options}>
              {programs.map(p => (
                <label key={p.id} className={styles.option}>
                  <input type="radio" name="current-program" value={p.id} checked={p.id === program.id}
                    onChange={() => { setPicked(null); onSelect(p.id); }} />
                  <span>{p.title}</span>
                  {pendingProgramId === p.id && <small role="status">切换中…</small>}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
      </header>

      <ProgramWeekDays data={program.data} today={info.weekday} picked={weekday} onPick={index => setPicked({ programId: program.id, weekday: index })} />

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
