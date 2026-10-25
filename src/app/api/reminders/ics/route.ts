import { NextRequest, NextResponse } from "next/server";

const DAY_CODES: Record<number, string> = {
  1: "MO",
  2: "TU",
  3: "WE",
  4: "TH",
  5: "FR",
  6: "SA",
  7: "SU"
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalDateTime(year: number, month: number, day: number, hour: number, minute: number): string {
  return `${year}${pad2(month)}${pad2(day)}T${pad2(hour)}${pad2(minute)}00`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const timeParam = searchParams.get("time") || "19:00";
  const daysParam = searchParams.get("days") || "1,3,5";
  const mealsParam = searchParams.get("meals") === "1";
  const titleParam = (searchParams.get("title") || "燃记 FitLog · 今日训练打卡").replace(/[\r\n]/g, " ");

  const [rawH, rawM] = timeParam.split(":").map((x) => parseInt(x, 10));
  const hour = Number.isFinite(rawH) && rawH >= 0 && rawH <= 23 ? rawH : 19;
  const minute = Number.isFinite(rawM) && rawM >= 0 && rawM <= 59 ? rawM : 0;

  const dayNums = daysParam
    .split(",")
    .map((d) => parseInt(d.trim(), 10))
    .filter((d) => d >= 1 && d <= 7);
  const byDays = (dayNums.length ? dayNums : [1, 3, 5]).map((d) => DAY_CODES[d]).join(",");

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const dtStamp = `${y}${pad2(m)}${pad2(d)}T000000Z`;
  const dtStart = formatLocalDateTime(y, m, d, hour, minute);
  const endHour = (hour + 1) % 24;
  const dtEnd = formatLocalDateTime(y, m, d, endHour, minute);

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FitLog AI//Workout Reminder//CN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:燃记训练与饮食打卡提醒",
    "X-WR-TIMEZONE:Asia/Shanghai",
    "BEGIN:VEVENT",
    `UID:fitlog-workout-${hour}${pad2(minute)}-${byDays.replace(/,/g, "")}@prompttomotion.com.cn`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Shanghai:${dtStart}`,
    `DTEND;TZID=Asia/Shanghai:${dtEnd}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDays}`,
    `SUMMARY:🏋️ ${titleParam}`,
    "DESCRIPTION:到点开练！点击直达 3D 训练馆与今日计划打卡：https://prompttomotion.com.cn/fitlog/training/gym",
    "URL:https://prompttomotion.com.cn/fitlog/training/gym",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:⏰ 还有 15 分钟开始今日训练（燃记 FitLog）",
    "END:VALARM",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:🔥 训练时间到！打开燃记 3D 训练馆开始跟练打卡",
    "END:VALARM",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:AUDIO",
    "END:VALARM",
    "END:VEVENT"
  ];

  if (mealsParam) {
    const mealEvents = [
      { id: "breakfast", h: 8, min: 30, label: "🥣 燃记 · 早餐高蛋白打卡提醒" },
      { id: "lunch", h: 12, min: 30, label: "🍱 燃记 · 午餐热量与蛋白质记录" },
      { id: "dinner", h: 18, min: 30, label: "🥗 燃记 · 晚餐热量缺口把控打卡" }
    ];
    for (const meal of mealEvents) {
      const mStart = formatLocalDateTime(y, m, d, meal.h, meal.min);
      const mEnd = formatLocalDateTime(y, m, d, meal.h, Math.min(59, meal.min + 20));
      lines.push(
        "BEGIN:VEVENT",
        `UID:fitlog-meal-${meal.id}@prompttomotion.com.cn`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;TZID=Asia/Shanghai:${mStart}`,
        `DTEND;TZID=Asia/Shanghai:${mEnd}`,
        "RRULE:FREQ=DAILY",
        `SUMMARY:${meal.label}`,
        "DESCRIPTION:花 15 秒记录本餐蛋白质与热量：https://prompttomotion.com.cn/fitlog/food",
        "URL:https://prompttomotion.com.cn/fitlog/food",
        "BEGIN:VALARM",
        "TRIGGER:PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${meal.label}`,
        "END:VALARM",
        "END:VEVENT"
      );
    }
  }

  lines.push("END:VCALENDAR");
  const icsContent = lines.join("\r\n") + "\r\n";

  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="fitlog-workout-reminder.ics"',
      "Cache-Control": "no-store"
    }
  });
}
