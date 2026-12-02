"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronLeft, ChevronRight, Clock3, Dumbbell, PersonStanding, RotateCcw, Trash2 } from "lucide-react";
import { BODY_BACK } from "@/features/gym/bodyMapData";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { accountOwner } from "@/lib/client/accountOwner";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";
import { WEEKDAY_LABELS, weekdayIndex } from "@/lib/shared/programs";
import type { TrainingLog } from "@/lib/shared/types";
import styles from "./trainingHistory.module.css";
import iconStyles from "./trainingHistoryIcons.module.css";

type HistoryLog = TrainingLog & { pending_sync?: boolean };
type DayHistory = { logs: HistoryLog[]; setsByMuscle: Map<string, number> };
type HistoryMonth = { month: string; logs: HistoryLog[]; offline?: boolean; cached?: boolean; error?: string };

// Unmodified 100px Icons8 iOS Filled PNGs. File names match the original CDN slugs.
const muscleIcons = new Map([
  ["胸", "chest"], ["背", "back-muscles"], ["肩", "shoulders"], ["腿", "leg"],
  ["手臂", "muscle-flexing"], ["二头", "biceps"], ["三头", "triceps"], ["前臂", "forearm"],
  ["核心", "prelum"], ["腹", "prelum"], ["腹部", "prelum"], ["腹肌", "prelum"], ["臀腿", "squats"], ["全身", "body"],
]);
const glutes = BODY_BACK.find((part) => part.m === "GLUTEAL")!;

function MuscleIcon({ group }: { group: string }) {
  const file = muscleIcons.get(group);
  if (file) {
    const mask = `url("${assetPath(`/training-icons/ios-filled/${file}.png`)}")`;
    return <i aria-hidden="true" className={`${styles.glyph} ${iconStyles.mask}`} style={{ maskImage: mask, WebkitMaskImage: mask }} />;
  }
  if (group === "臀") {
    return <svg className={styles.glyph} viewBox="27 96 46 34" fill="currentColor" aria-hidden="true">
      {glutes.p.map((points) => <polygon key={points} points={points} />)}
    </svg>;
  }
  let Icon = Dumbbell;
  if (group === "拉伸") Icon = PersonStanding;
  if (group === "有氧" || group === "无氧") Icon = Activity;
  return <Icon className={styles.glyph} aria-hidden="true" />;
}

function muscleFor(log: TrainingLog) {
  const group = log.muscle_group.trim();
  if ((!group || group === "全身") && log.training_type !== "力量训练") {
    return log.training_type.replace("运动", "");
  }
  return group || "全身";
}

function musclesFor(day?: DayHistory) {
  if (!day) return [];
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

export function TrainingHistoryCalendar({ latestDate, revision, focusDate, formatAmount, onReuse, onDelete, deletingId }: {
  latestDate: string;
  revision: number;
  focusDate?: { date: string; sequence: number } | null;
  formatAmount: (log: TrainingLog) => string;
  onReuse: (log: TrainingLog) => void;
  onDelete: (log: TrainingLog) => void;
  deletingId: number | null;
}) {
  const anchorPositioned = useRef(false);
  const [today, setToday] = useState("");
  const [pickedMonth, setPickedMonth] = useState("");
  const [pickedDate, setPickedDate] = useState("");
  const [result, setResult] = useState<HistoryMonth | null>(null);
  const [attempt, setAttempt] = useState(0);
  const month = pickedMonth || (latestDate || today).slice(0, 7);

  useEffect(() => {
    setToday(todayLocalDate());
    let owner = accountOwner();
    const refresh = () => { setToday(todayLocalDate()); setAttempt((n) => n + 1); };
    const unsubscribe = subscribeTrainingChanges(refresh);
    const changeAccount = () => {
      if (owner === accountOwner()) return;
      owner = accountOwner();
      setResult(null);
      setPickedDate("");
      setPickedMonth("");
      refresh();
    };
    window.addEventListener("ranji:account-owner", changeAccount);
    return () => {
      unsubscribe();
      window.removeEventListener("ranji:account-owner", changeAccount);
    };
  }, []);

  const requestedDate = focusDate?.date;
  const submission = focusDate?.sequence;
  useEffect(() => {
    if (!requestedDate) return;
    setPickedMonth(requestedDate.slice(0, 7));
    setPickedDate(requestedDate);
  }, [requestedDate, submission]);

  useEffect(() => {
    if (!month) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(apiPath(`/training/logs?month=${month}`), { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.logs)) throw new Error(data.error || "训练日历加载失败。");
        if (controller.signal.aborted) return;
        const owner = accountOwner();
        if (owner && owner !== data.user_id) throw new Error("账号已切换，请重新加载训练记录。");
        // The offline queue can also supply rows from other months.
        const logs = (data.logs as HistoryLog[]).filter((row) => row.date.slice(0, 7) === month);
        setResult({ month, logs, offline: data.offline === true, cached: data.cached === true });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ month, logs: [], error: error instanceof Error ? error.message : "训练日历加载失败。" });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [month, revision, attempt]);

  const days = useMemo(() => {
    const byDate = new Map<string, DayHistory>();
    if (result?.month !== month) return byDate;
    for (const log of result.logs) {
      let day = byDate.get(log.date);
      if (!day) {
        day = { logs: [], setsByMuscle: new Map() };
        byDate.set(log.date, day);
      }
      day.logs.push(log);
      const muscle = muscleFor(log);
      day.setsByMuscle.set(muscle, (day.setsByMuscle.get(muscle) ?? 0) + Math.max(1, log.sets));
    }
    return byDate;
  }, [result, month]);

  const monthData = result?.month === month ? result : null;
  useEffect(() => {
    if (!monthData || anchorPositioned.current || window.location.hash !== "#training-history") return;
    // The initial fragment jump can occur before the monthly grid has any height.
    document.getElementById("training-history")?.scrollIntoView({ block: "start" });
    anchorPositioned.current = true;
  }, [monthData]);

  const first = monthStart(month);
  const dayCount = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const latestInMonth = [...days.keys()].sort().pop();
  const selectedDate = pickedDate || latestInMonth || (today.startsWith(month) ? today : month + "-01");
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
            {monthData && !monthData.error && !monthData.offline && <span>训练 {days.size} 天</span>}
          </div>
          <div className={styles.controls}>
            <button type="button" aria-label="上个月" onClick={() => showMonth(adjacentMonth(month, -1))}><ChevronLeft size={17} /></button>
            <button type="button" onClick={() => { showMonth(today.slice(0, 7)); setPickedDate(today); }}>本月</button>
            <button type="button" aria-label="下个月" onClick={() => showMonth(adjacentMonth(month, 1))}><ChevronRight size={17} /></button>
          </div>
        </div>
        {monthData?.error ? (
          <div role="alert" className={styles.status}>
            {monthData.error} <button type="button" onClick={() => setAttempt((n) => n + 1)}>重新加载</button>
          </div>
        ) : <>
          {monthData?.offline && <p className={styles.status}>{monthData.cached ? "离线中，显示上次加载的训练记录和待同步记录。" : "离线中，仅显示此设备待同步的记录。"}</p>}
          <div className={styles.grid} aria-label="训练月历" aria-busy={!monthData}>
            {WEEKDAY_LABELS.map((label) => <span className={styles.weekday} key={label}>周{label}</span>)}
            {Array.from({ length: weekdayIndex(first) }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
            {Array.from({ length: dayCount }, (_, index) => {
              const number = index + 1;
              const date = `${month}-${String(number).padStart(2, "0")}`;
              const weekday = WEEKDAY_LABELS[(weekdayIndex(first) + index) % 7];
              const muscles = musclesFor(days.get(date));
              return (
                <button type="button" key={date} className={styles.day} data-trained={muscles.length > 0}
                  aria-label={`${date} 周${weekday}，${muscles.join("、") || (monthData ? "无训练记录" : "加载中")}`}
                  aria-current={date === today ? "date" : undefined} aria-pressed={date === selectedDate}
                  onClick={() => { setPickedMonth(month); setPickedDate(date); }}>
                  <time dateTime={date}>{number}</time>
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
            {monthData ? <>
              <div className={styles.detailTitle}>
                <h3>{selectedDay.getMonth() + 1} 月 {selectedDay.getDate()} 日 · 周{WEEKDAY_LABELS[weekdayIndex(selectedDay)]}</h3>
                {selected && <span>{selected.logs.length} 条记录</span>}
              </div>
              {selected ? <>
                <div className={styles.legend}>
                  {musclesFor(selected).map((group) => <span className={styles.mark} data-muscle={group} key={group}><MuscleIcon group={group} />{group}</span>)}
                </div>
                <div className="list-stack">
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
              </> : <p className="empty-text">{monthData.offline && !monthData.cached ? "这一天没有待同步记录" : "这一天没有训练记录"}</p>}
            </> : <p className="empty-text">正在加载训练记录…</p>}
          </div>
        </>}
      </>}
      <footer className={iconStyles.credit}>部位图标由 <a href="https://icons8.com/">Icons8</a> 提供</footer>
    </section>
  );
}
