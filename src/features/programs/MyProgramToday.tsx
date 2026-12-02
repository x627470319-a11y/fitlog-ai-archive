"use client";
import { useEffect, useMemo, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { formatLocalDate } from "@/lib/shared/date";
import { doseLabel, programExerciseAmount, programExerciseMode, programExerciseType, scheduledProgramDay, weekdayIndex, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import type { Exercise, TrainingLog, TrainingPlanDraft } from "@/lib/shared/types";
import { useOwnedPrograms } from "./useOwnedPrograms";
import { muscleGroups } from "@/lib/shared/types";

function mondayOf(date = new Date()) { const d = new Date(date); d.setDate(d.getDate() - weekdayIndex(d)); d.setHours(0, 0, 0, 0); return d; }
const doseOf = (e: UserProgramExercise) => doseLabel(e);

export type ProgramToday = {
  program: UserProgram; count: number; weekday: number; day: UserProgramDay | null; nextDay: { weekday: number; day: UserProgramDay } | null;
  weekNo: number; plannedThisWeek: number; doneThisWeek: number; weekDates: string[]; recordedLogs: Map<string, TrainingLog[]>;
};

export function programExerciseRecorded(e: UserProgramExercise, logs?: TrainingLog[]) {
  return Boolean(logs?.some(log =>
    (log.exercise_name === e.exercise_name || log.exercise_name === e.display_name) &&
    (!e.training_type || e.training_type === log.training_type) &&
    (e.match !== "none" || !e.muscle_group || e.muscle_group === log.muscle_group)
  ));
}

/** Pure: today's session and progress for one copied program. */
export function programToday(program: UserProgram, count: number, logs: TrainingLog[], now = new Date()): ProgramToday {
  const weekday = weekdayIndex(now);
  const byIndex = new Map(program.data.days.map((d) => [d.day_index, d]));
  const day = scheduledProgramDay(program.data, weekday);
  let nextDay: ProgramToday["nextDay"] = null;
  for (let k = 1; k <= 7 && !nextDay; k++) {
    const idx = program.data.schedule[(weekday + k) % 7];
    const d = idx ? byIndex.get(idx) : undefined;
    if (d) nextDay = { weekday: (weekday + k) % 7, day: d };
  }
  const monday = mondayOf(now);
  const weekDates = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + offset);
    return formatLocalDate(date);
  });
  const recordedLogs = new Map<string, TrainingLog[]>();
  for (const log of logs) {
    if (log.date < weekDates[0] || log.date > weekDates[weekday]) continue;
    const rows = recordedLogs.get(log.date) ?? [];
    rows.push(log);
    recordedLogs.set(log.date, rows);
  }
  const doneThisWeek = weekDates.filter((date, index) => {
    const rows = recordedLogs.get(date);
    return rows && scheduledProgramDay(program.data, index)?.exercises.some(e => programExerciseRecorded(e, rows));
  }).length;
  const firstMonday = formatLocalDate(mondayOf(new Date(program.created_at || now)));
  // Compare calendar dates in whole weeks even if a daylight-saving change intervened.
  const weekNo = Math.max(1, (Date.parse(weekDates[0]) - Date.parse(firstMonday)) / (7 * 86400000) + 1);
  return { program, count, weekday, day, nextDay, weekNo, plannedThisWeek: program.data.schedule.filter((v) => v !== null).length, doneThisWeek, weekDates, recordedLogs };
}

export function programExerciseDraft(e: UserProgramExercise, day: UserProgramDay, program: UserProgram, library: Exercise[], date: string): TrainingPlanDraft | null {
  const lib = library.find(x => x.id === e.exercise_id) ?? (e.match !== "none" ? library.find(x => x.name === e.exercise_name) : undefined);
  const name = lib?.name || e.display_name || e.exercise_name;
  if (!name) return null;
  const type = programExerciseType(e, lib);
  const mode = programExerciseMode(e, lib);
  const amount = programExerciseAmount(e, lib);
  const muscle = e.muscle_group || lib?.muscle_group || (muscleGroups.includes(day.focus) ? day.focus : "全身");
  return {
    date, training_type: type, muscle_group: muscle, exercise_name: name,
    sets: 1, reps: mode === "timed" ? 0 : amount, weight_kg: mode === "load" || mode === "reps" ? e.weight_kg ?? 0 : 0,
    duration_minutes: mode === "timed" ? amount : 0,
    note: `来自燃记教练计划「${program.title}」${day.title}：${doseOf(e)}${e.note ? `。${e.note}` : ""}`.slice(0, 200)
  };
}

export function useCurrentProgram(logs?: TrainingLog[]) {
  const today = useLocalToday();
  const { state, ready, error, pendingProgramId, selectProgram, retry } = useOwnedPrograms();
  const owner = state?.user_id;
  const [ownWeek, setOwnWeek] = useState<{ owner: number; logs: TrainingLog[] } | null>(null);
  const needLogs = logs === undefined;
  useEffect(() => {
    if (!owner || !needLogs) return;
    const ownerId = owner;
    let controller: AbortController | undefined;
    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
      try {
        const response = await fetch(apiPath(`/training/logs?timeZone=${zone}`), { signal, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        if (!signal.aborted && result.user_id === ownerId) setOwnWeek({ owner: ownerId, logs: result.week_logs ?? result.logs });
      } catch { /* retain the last known weekly progress */ }
    }
    void refresh();
    const stop = subscribeTrainingChanges(refresh);
    return () => { controller?.abort(); stop(); };
  }, [owner, needLogs, today]);
  const info = useMemo(() => {
    const selected = state?.programs.find(program => program.id === state.active_program_id);
    if (!selected || !state) return null;
    const weekLogs = ownWeek?.owner === state.user_id ? ownWeek.logs : [];
    return programToday(selected, state.programs.length, logs ?? weekLogs, new Date(today + "T12:00:00"));
  }, [state, ownWeek, logs, today]);
  return { mine: state?.programs ?? (ready && !error ? [] : null), info, pendingProgramId, selectProgram, error, retry };

}
