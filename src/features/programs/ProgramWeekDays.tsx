import { scheduledProgramDay, WEEKDAY_LABELS, type UserProgramData } from "@/lib/shared/programs";
import styles from "./CurrentProgramWeek.module.css";

function shortLabel(title: string, index: number) {
  const first = title.split(/[·\s]/)[0]?.trim() ?? "";
  if (/^(推|拉|腿)$/.test(first)) return first;
  const m = title.match(/([A-ZＡ-Ｚ])\b/);
  if (m) return m[1];
  return first.length <= 2 && first ? first : `D${index}`;
}
export function ProgramWeekDays({ data, today, picked, onPick }: {
  data: UserProgramData;
  today: number;
  picked?: number;
  onPick?: (weekday: number) => void;
}) {
  return (
    <div className={styles.week} role={onPick ? "group" : "list"} aria-label="本周安排">
      {WEEKDAY_LABELS.map((label, index) => {
        const day = scheduledProgramDay(data, index);
        const isToday = index === today;
        const name = `周${label} · ${day?.title ?? "休息"}${isToday ? "（今天）" : ""}`;
        const content = <><span>{isToday ? "今天" : `周${label}`}</span><b>{day ? shortLabel(day.title, day.day_index) : "休"}</b></>;
        return onPick ? (
          <button key={label} type="button" className={styles.weekday} aria-label={name}
            aria-current={isToday ? "date" : undefined} aria-pressed={index === picked} onClick={() => onPick(index)}>
            {content}
          </button>
        ) : (
          <span key={label} role="listitem" className={styles.weekday} aria-label={name}
            aria-current={isToday ? "date" : undefined} title={name}>{content}</span>
        );
      })}
    </div>
  );
}
