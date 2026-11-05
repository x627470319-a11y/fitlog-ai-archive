/** 训练总计时上限：超过视为忘了结束的旧会话（防止显示 622:47 这类挂机时长）。 */
export const WORKOUT_MAX_SEC = 4 * 60 * 60;
/** mm:ss；满 1 小时显示 h:mm:ss，避免「622:47」这种超宽读数撑破页头。 */
export function formatWorkoutClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}
