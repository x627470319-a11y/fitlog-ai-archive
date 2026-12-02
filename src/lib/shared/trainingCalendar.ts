import { formatLocalDate } from "./date";
import type { TrainingLog } from "./types";
import { weekdayIndex } from "./programs";

/** Complete Monday–Sunday weeks, including dates from adjoining months. */
export function calendarDates(month: string) {
  const first = new Date(`${month}-01T12:00:00`);
  const cursor = new Date(first);
  cursor.setDate(1 - weekdayIndex(first));
  const last = new Date(first);
  last.setMonth(first.getMonth() + 1, 0);
  last.setDate(last.getDate() + 6 - weekdayIndex(last));
  const dates: string[] = [];
  while (cursor <= last) {
    dates.push(formatLocalDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/** Cardio, anaerobic and mobility records use their activity icon regardless of body region. */
export function calendarGroup(log: Pick<TrainingLog, "training_type" | "muscle_group">) {
  switch (log.training_type) {
    case "有氧运动": return "有氧";
    case "无氧运动": return "无氧";
    case "拉伸": return "拉伸";
    default: return log.muscle_group.trim() || "全身";
  }
}
