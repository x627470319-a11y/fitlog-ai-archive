export function todayLocalDate() {
  return formatLocalDate(new Date());
}

export function formatLocalDate(date: Date, timeZone?: string) {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    const part = (type: string) => parts.find(p => p.type === type)!.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function lastNDays(count: number, timeZone?: string) {
  if (timeZone) {
    const today = formatLocalDate(new Date(), timeZone);
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(today + "T12:00:00Z");
      date.setUTCDate(date.getUTCDate() - (count - 1 - index));
      return date.toISOString().slice(0, 10);
    });
  }
  return Array.from({ length: count }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (count - 1 - index));
    return formatLocalDate(date);
  });
}

/** An explicit invalid timezone must not silently become the server's timezone. */
export function validatedTimeZone(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error("时区格式不正确，请刷新页面后重试。");
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(); return value; }
  catch { throw new Error("时区格式不正确，请刷新页面后重试。"); }
}
