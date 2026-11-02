export type CompletedSet = {
  setNum: number;
  mode?: string;
  weight: number;
  reps: number;
  timeLabel: string;
  exerciseName: string;
};

/**
 * Sets done today for one exercise only, renumbered from 1.
 * The gym "今日已完成组数" strip used to list every set logged today, so 开合跳 showed
 * the 杠铃卧推 sets.
 */
export function setsForExercise<T extends CompletedSet>(
  all: T[],
  exerciseName: string | undefined | null,
  canonicalName?: string | null
): T[] {
  const names = new Set([exerciseName, canonicalName].map((n) => (n ?? "").trim()).filter(Boolean));
  if (!names.size) return [];
  return all.filter((s) => names.has(s.exerciseName.trim())).map((s, i) => ({ ...s, setNum: i + 1 }));
}
