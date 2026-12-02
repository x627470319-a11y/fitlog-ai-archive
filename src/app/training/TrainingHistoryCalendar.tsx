"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Dumbbell, HeartPulse, PersonStanding, RotateCcw, Trash2, Zap } from "lucide-react";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { accountOwner } from "@/lib/client/accountOwner";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { formatLocalDate } from "@/lib/shared/date";
import { WEEKDAY_LABELS, weekdayIndex } from "@/lib/shared/programs";
import { calendarDates, calendarGroup } from "@/lib/shared/trainingCalendar";
import { formatWorkoutClock } from "@/features/gym/workoutClock";
import type { WorkoutSession } from "@/lib/server/workoutSessions";
import type { TrainingLog } from "@/lib/shared/types";
import styles from "./trainingHistory.module.css";
import iconStyles from "./trainingHistoryIcons.module.css";

type HistoryLog = TrainingLog & { pending_sync?: boolean };
type HistorySession = Pick<WorkoutSession, "client_id" | "date" | "duration_seconds"> & { pending_sync?: boolean };
type DayHistory = { logs: HistoryLog[]; sessions: HistorySession[]; setsByMuscle: Map<string, number> };
type HistoryMonth = { logs: HistoryLog[]; sessions: HistorySession[]; offline?: boolean; cached?: boolean; error?: string };
const sessionLabel = "整场训练计时";

// Same theme ink for each group. Muscle-focus masks use alpha to emphasize anatomy.
const muscleIcons = new Map([
  ["胸", "muscle-focus/chest.png"], ["背", "muscle-focus/back-muscles.png"], ["肩", "muscle-focus/shoulders.png"],
  ["腿", "ios-filled/leg.png"], ["臀", "muscle-focus/glutes.svg"], ["臀腿", "ios-filled/squats.png"],
  ["手臂", "ios-filled/muscle-flexing.png"], ["二头", "muscle-focus/biceps.png"],
  ["三头", "muscle-focus/triceps.svg"], ["前臂", "muscle-focus/forearm.png"], ["全身", "ios-filled/body.png"],
  ...["核心", "腹", "腹部", "腹肌"].map((group): [string, string] => [group, "muscle-focus/prelum.png"]),
]);

function MuscleIcon({ group }: { group: string }) {
  const file = muscleIcons.get(group);
  if (file) {
    const mask = `url("${assetPath(`/training-icons/${file}`)}")`;
    return <i aria-hidden="true" className={`${styles.glyph} ${iconStyles.mask}`} style={{ maskImage: mask, WebkitMaskImage: mask }} />;
  }
  let Icon = Dumbbell;
  if (group === "拉伸") Icon = PersonStanding;
  if (group === sessionLabel) Icon = Clock3;
  if (group === "有氧") Icon = HeartPulse;
  if (group === "无氧") Icon = Zap;
  return <Icon className={styles.glyph} aria-hidden="true" />;
}

function musclesFor(day?: DayHistory) {
  if (!day) return [];
  if (!day.logs.length && day.sessions.length) return [sessionLabel];
  return [...day.setsByMuscle.entries()].sort((a, b) => b[1] - a[1]).map(([muscle]) => muscle);
}

function monthStart(month: string) {
  return new Date(`${month}-01T12:00:00`);
}

function adjacentMonth(month: string, offset: number) {
  const date = monthStart(month);
  date.setMonth(date.getMonth() + offset);
  return formatLocalDate(date).slice(0, 7);
}

export function TrainingHistoryCalendar({ owner, revision, focusDate, formatAmount, onReuse, onDelete, deletingId }: {
  owner: number;
  revision: number;
  focusDate?: { date: string; sequence: number } | null;
  formatAmount: (log: TrainingLog) => string;
  onReuse: (log: TrainingLog) => void;
  onDelete: (log: TrainingLog) => void;
  deletingId: number | null;
}) {
  const anchorPositioned = useRef(false);
  const today = useLocalToday();
  const [pickedMonth, setPickedMonth] = useState(focusDate?.date.slice(0, 7) ?? "");
  const [pickedDate, setPickedDate] = useState(focusDate?.date ?? "");
  const [months, setMonths] = useState<Record<string, HistoryMonth>>({});
  const [attempt, setAttempt] = useState(0);
  const month = pickedMonth || today.slice(0, 7);
  const dates = useMemo(() => month ? calendarDates(month) : [], [month]);
  const visibleMonths = useMemo(() => [...new Set(dates.map(date => date.slice(0, 7)))], [dates]);

  useEffect(() => {
    return subscribeTrainingChanges(() => setAttempt(n => n + 1));
  }, []);

  const requestedDate = focusDate?.date;
  const submission = focusDate?.sequence;
  useEffect(() => {
    setPickedMonth(requestedDate?.slice(0, 7) ?? "");
    setPickedDate(requestedDate ?? "");
  }, [requestedDate, submission]);

  useEffect(() => {
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && accountOwner() === owner;
    async function load(key: string) {
      let result: HistoryMonth;
      try {
        const response = await fetch(apiPath(`/training/logs?month=${key}`), { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!current()) return;
        if (!response.ok || !Array.isArray(data.logs)) throw new Error(data.error || "训练日历加载失败。");
        if (data.user_id !== owner) throw new Error("账号已切换，请重新加载训练记录。");
        result = {
          logs: (data.logs as HistoryLog[]).filter(row => row.date.slice(0, 7) === key),
          sessions: ((data.sessions ?? []) as HistorySession[]).filter(row => row.date.slice(0, 7) === key),
          offline: data.offline === true, cached: data.cached === true,
        };
      } catch (error) {
        if (!current()) return;
        result = { logs: [], sessions: [], error: error instanceof Error ? error.message : "训练日历加载失败。" };
      }
      setMonths(previous => ({ ...previous, [key]: result }));
    }
    // Discard months outside this grid. Keep visible rows while refreshing them.
    setMonths(previous => Object.fromEntries(visibleMonths.filter(key => previous[key]).map(key => [key, previous[key]])));
    visibleMonths.forEach(key => { void load(key); });
    return () => controller.abort();
  }, [visibleMonths, revision, attempt, owner]);

  const days = useMemo(() => {
    const byDate = new Map<string, DayHistory>();
    function dayFor(date: string) {
      const existing = byDate.get(date);
      if (existing) return existing;
      const day: DayHistory = { logs: [], sessions: [], setsByMuscle: new Map() };
      byDate.set(date, day);
      return day;
    }
    for (const key of visibleMonths) {
      const data = months[key];
      if (!data) continue;
      for (const log of data.logs) {
        const day = dayFor(log.date);
        day.logs.push(log);
        const muscle = calendarGroup(log);
        day.setsByMuscle.set(muscle, (day.setsByMuscle.get(muscle) ?? 0) + Math.max(1, log.sets));
      }
      for (const session of data.sessions) dayFor(session.date).sessions.push(session);
    }
    return byDate;
  }, [months, visibleMonths]);

  const monthData = months[month];
  useEffect(() => {
    if (!monthData || anchorPositioned.current || window.location.hash !== "#training-history") return;
    // The initial fragment jump can occur before the monthly grid has any height.
    document.getElementById("training-history")?.scrollIntoView({ block: "start" });
    anchorPositioned.current = true;
  }, [monthData]);

  const first = monthStart(month);
  const trainedDates = [...days.keys()].filter(date => date.slice(0, 7) === month).sort();
  const selectedDate = pickedDate || (today.slice(0, 7) === month ? today : trainedDates.at(-1) || month + "-01");
  const selectedMonth = months[selectedDate.slice(0, 7)];
  const offline = visibleMonths.some(key => months[key]?.offline);
  const unavailable = visibleMonths.filter(key => months[key]?.error);
  const selected = days.get(selectedDate);
  const selectedDay = new Date(`${selectedDate}T12:00:00`);

  function showMonth(next: string) {
    setPickedMonth(next);
    setPickedDate("");
  }

  return (
    <section id="training-history" className={`panel ${styles.calendar}`} aria-label="训练历史">
      <h2>训练历史</h2>
      {month && <>
        <div className={styles.toolbar}>
          <div className={styles.title}>
            <strong>{first.getFullYear()} 年 {first.getMonth() + 1} 月</strong>
            {monthData && !monthData.error && (!monthData.offline || monthData.cached) && <span>已记录 {trainedDates.length} 天</span>}
          </div>
          <div className={styles.controls}>
            <button type="button" aria-label="上个月" onClick={() => showMonth(adjacentMonth(month, -1))}><ChevronLeft size={17} /></button>
            <button type="button" onClick={() => showMonth("")}>本月</button>
            <button type="button" aria-label="下个月" onClick={() => showMonth(adjacentMonth(month, 1))}><ChevronRight size={17} /></button>
          </div>
        </div>
        {unavailable.length > 0 && <div role="alert" className={styles.status}>
          {unavailable.join("、")} 的训练记录加载失败。 <button type="button" onClick={() => setAttempt(n => n + 1)}>重新加载</button>
        </div>}
        {offline && <p role="status" className={styles.status}>离线中，显示此设备已保存和待同步的记录。</p>}
        <div className={styles.grid} aria-label="训练月历" aria-busy={visibleMonths.some(key => !months[key])}>
          {WEEKDAY_LABELS.map((label) => <span className={styles.weekday} key={label}>周{label}</span>)}
          {dates.map((date, index) => {
            const key = date.slice(0, 7);
            const data = months[key];
            const outside = key !== month;
            const muscles = musclesFor(days.get(date));
            const emptyLabel = !data ? "加载中" : data.error || (data.offline && !data.cached) ? "训练记录暂不可用" : "无训练记录";
            return (
              <button type="button" key={date} className={styles.day} data-trained={muscles.length > 0} data-outside={outside}
                aria-label={`${date} 周${WEEKDAY_LABELS[index % 7]}，${muscles.join("、") || emptyLabel}`}
                aria-current={date === today ? "date" : undefined} aria-pressed={date === selectedDate}
                onClick={() => { setPickedMonth(month); setPickedDate(date); }}>
                <time dateTime={date}>{outside && `${Number(date.slice(5, 7))}/`}{Number(date.slice(8))}</time>
                {muscles.length > 0 && <span className={styles.dayMarks}>
                  {muscles.map((group) => (
                    <span key={group} className={styles.mark} data-muscle={group} title={group} role="img" aria-label={group}>
                      <MuscleIcon group={group} />
                    </span>
                  ))}
                </span>}
              </button>
            );
          })}
        </div>
        <div className={styles.details} aria-live="polite">
          <div className={styles.detailTitle}>
            <h3>{selectedDay.getMonth() + 1} 月 {selectedDay.getDate()} 日 · 周{WEEKDAY_LABELS[weekdayIndex(selectedDay)]}</h3>
            {selected && <span>{[selected.logs.length && `${selected.logs.length} 条动作记录`, selected.sessions.length && `${selected.sessions.length} 次计时`].filter(Boolean).join(" · ")}</span>}
          </div>
          {selected ? <>
            <div className={styles.legend}>
              {musclesFor(selected).map((group) => <span className={styles.mark} data-muscle={group} key={group}><MuscleIcon group={group} />{group}</span>)}
            </div>
            <div className="list-stack">
              {selected.sessions.map(session => (
                <div className="list-row" key={session.client_id}>
                  <span>{sessionLabel}{session.pending_sync && " · 待同步"}</span>
                  <strong>{formatWorkoutClock(session.duration_seconds)}</strong>
                </div>
              ))}
              {selected.logs.map((log) => (
                <div className="list-row tall" key={log.id}>
                  <div>
                    <strong className="ranji-log-title"><span>{log.exercise_name}</span>{log.pending_sync && <em className="ranji-sync-tag" data-testid="log-pending-sync"><Clock3 aria-hidden />待同步</em>}</strong>
                    <span>{[log.training_type, log.muscle_group].filter(Boolean).join(" · ")}</span>
                    <small>{formatAmount(log)}</small>
                  </div>
                  <div className="history-actions">
                    <button className="mini-action primary" type="button" onClick={() => onReuse(log)}><RotateCcw size={14} />再练一次</button>
                    <button className="mini-action danger" type="button" onClick={() => { setPickedMonth(month); setPickedDate(log.date); onDelete(log); }} title={log.pending_sync ? "同步后可删除" : undefined} disabled={log.pending_sync || deletingId === log.id}><Trash2 size={14} />{deletingId === log.id ? "删除中" : "删除"}</button>
                  </div>
                </div>
              ))}
            </div>
          </> : <p className="empty-text">{
            !selectedMonth ? "正在加载训练记录…" :
            selectedMonth.error ? "暂时无法读取这一天的训练记录。" :
            selectedMonth.offline && !selectedMonth.cached ? "此设备尚未缓存这一天的训练记录。" :
            "这一天没有训练记录"
          }</p>}
          {selectedDate >= "2000-01-01" && selectedDate <= today && <Link className={styles.recordDay} href={`/plan?date=${selectedDate}#training-form`}>
            {selectedDate === today ? "记录今天的训练" : "补记这天的训练"} <ChevronRight size={14} aria-hidden="true" />
          </Link>}
        </div>
      </>}
      <footer className={iconStyles.credit}>部位图标由 <a href="https://icons8.com/">Icons8</a> 提供</footer>
    </section>
  );
}
