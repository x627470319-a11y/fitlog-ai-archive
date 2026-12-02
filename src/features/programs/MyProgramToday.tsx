"use client";
import { useEffect, useMemo, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";
import { doseLabel, scheduledProgramDay, weekdayIndex, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import type { Exercise, TrainingLog, TrainingPlanDraft, TrainingType } from "@/lib/shared/types";
import { useOwnedPrograms } from "./useOwnedPrograms";
import { muscleGroups } from "@/lib/shared/types";

function mondayOf(date = new Date()) { const d = new Date(date); d.setDate(d.getDate() - weekdayIndex(d)); d.setHours(0, 0, 0, 0); return d; }
export function shortLabel(title: string, index: number) {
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
  const day = scheduledProgramDay(program.data, weekday);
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

export function programExerciseDraft(e: UserProgramExercise, day: UserProgramDay, program: UserProgram, library: Exercise[]): TrainingPlanDraft | null {
  const lib = library.find((x) => x.id === e.exercise_id) ?? library.find((x) => x.name === e.exercise_name);
  const name = lib?.name || e.display_name || e.exercise_name;
  if (!name) return null;
  const type = lib?.training_type ?? (/分钟/.test(e.reps_label) ? "有氧运动" : "力量训练");
  const muscle = lib?.muscle_group ?? (muscleGroups.includes(day.focus) ? day.focus : "全身");
  const timed = ["有氧运动", "拉伸"].includes(type) && /分钟/.test(e.reps_label);
  return {
    date: todayLocalDate(), training_type: type as TrainingType, muscle_group: muscle, exercise_name: name,
    sets: 1, reps: timed ? 0 : e.reps, weight_kg: e.weight_kg ?? 0, duration_minutes: timed ? e.reps : 0,
    note: `来自燃记教练计划「${program.title}」${day.title}：${doseOf(e)}${e.note ? `。${e.note}` : ""}`.slice(0, 200)
  };
}

export function useCurrentProgram(logs?: TrainingLog[]) {
  const { state, ready, error, selectProgram, retry } = useOwnedPrograms();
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
  }, [owner, needLogs]);
  const info = useMemo(() => {
    const selected = state?.programs.find(program => program.id === state.active_program_id);
    if (!selected || !state) return null;
    const weekLogs = ownWeek?.owner === state.user_id ? ownWeek.logs : [];
    return programToday(selected, state.programs.length, logs ?? weekLogs);
  }, [state, ownWeek, logs]);
  return { mine: state?.programs ?? (ready && !error ? [] : null), info, selectProgram, error, retry };

}
