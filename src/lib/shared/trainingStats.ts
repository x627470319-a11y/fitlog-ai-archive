/** QA2 #6: a "training session" is one training day, not one exercise row. */
export function countTrainingSessions(logs: Array<{ date: string }>) {
  return new Set(logs.map((log) => log.date)).size;
}

/** Keeps big weekly volumes readable inside the stat card (e.g. 12.5万). */
export function formatVolumeKg(volume: number) {
  const v = Math.round(volume);
  if (v >= 100000) return `${Math.round(v / 1000) / 10}万`;
  return v.toLocaleString("zh-CN");
}
