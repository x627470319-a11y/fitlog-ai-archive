"use client";
import { Icon } from "@/components/ui/Icon";
import { AlarmClock as LuAlarmClock, CalendarDays as LuCalendarDays, Lightbulb as LuLightbulb, Salad as LuSalad } from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlarmClock, Bell, BellRing, CalendarCheck, Check, Clock, Smartphone, Volume2, X } from "lucide-react";
import { useDialogFocus } from "@/lib/client/useDialogFocus";
import { todayLocalDate } from "@/lib/shared/date";
import { apiPath } from "@/lib/shared/basePath";

export type WorkoutReminderConfig = {
  enabled: boolean;
  time: string; // HH:mm
  days: number[]; // 1=Mon ... 7=Sun
  mealsEnabled: boolean;
  programTitle?: string;
};

const STORAGE_KEY = "fitlog_workout_reminder_v1";
const FIRED_KEY = "fitlog_workout_reminder_last_fired";

const WEEKDAY_ITEMS: { day: number; short: string; label: string }[] = [
  { day: 1, short: "周一", label: "一" },
  { day: 2, short: "周二", label: "二" },
  { day: 3, short: "周三", label: "三" },
  { day: 4, short: "周四", label: "四" },
  { day: 5, short: "周五", label: "五" },
  { day: 6, short: "周六", label: "六" },
  { day: 7, short: "周日", label: "日" }
];

const DEFAULT_CONFIG: WorkoutReminderConfig = {
  enabled: false,
  time: "19:00",
  days: [1, 3, 5],
  mealsEnabled: true,
  programTitle: "三分化 / 今日训练计划"
};

export function readReminderConfig(): WorkoutReminderConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WorkoutReminderConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      time: typeof parsed.time === "string" && /^\d{2}:\d{2}$/.test(parsed.time) ? parsed.time : "19:00",
      days: Array.isArray(parsed.days) && parsed.days.length ? parsed.days : [1, 3, 5],
      mealsEnabled: parsed.mealsEnabled ?? true,
      programTitle: parsed.programTitle || DEFAULT_CONFIG.programTitle
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveReminderConfig(cfg: WorkoutReminderConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    window.dispatchEvent(new CustomEvent("fitlog-reminder-updated", { detail: cfg }));
  } catch {
    /* ignore */
  }
}

export function playAlarmChime() {
  try {
    if (typeof window !== "undefined" && "vibrate" in window.navigator) {
      window.navigator.vibrate?.([220, 100, 220, 100, 320]);
    }
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    /* ignore audio errors */
  }
}

export function WorkoutReminderTrigger({
  programTitle,
  defaultDays,
  compact = true,
  open: openProp,
  onOpenChange,
  hideTrigger = false
}: {
  programTitle?: string;
  defaultDays?: number[];
  compact?: boolean;
  /** Controlled mode: a host (e.g. the 「…」 menu) renders its own trigger and keeps the dialog mounted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (v: boolean) => { if (openProp === undefined) setOpenState(v); onOpenChange?.(v); };
  useDialogFocus(dialogRef, open);
  const [config, setConfig] = useState<WorkoutReminderConfig>(DEFAULT_CONFIG);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [notifPerm, setNotifPerm] = useState<string>("default");

  useEffect(() => {
    const loaded = readReminderConfig();
    if (defaultDays?.length && !window.localStorage.getItem(STORAGE_KEY)) {
      loaded.days = defaultDays;
    }
    if (programTitle) {
      loaded.programTitle = programTitle;
    }
    setConfig(loaded);
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPerm(Notification.permission);
    }
  }, [defaultDays, programTitle]);

  useEffect(() => {
    const onUpdate = (e: Event) => {
      const custom = e as CustomEvent<WorkoutReminderConfig>;
      if (custom.detail) setConfig(custom.detail);
    };
    window.addEventListener("fitlog-reminder-updated", onUpdate);
    return () => window.removeEventListener("fitlog-reminder-updated", onUpdate);
  }, []);

  // Background in-app clock watcher
  useEffect(() => {
    if (!config.enabled) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      const jsDay = now.getDay(); // 0=Sun..6=Sat
      const isoDay = jsDay === 0 ? 7 : jsDay;
      if (!config.days.includes(isoDay)) return;
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const stamp = `${now.toISOString().slice(0, 10)}_${hhmm}`;
      if (hhmm === config.time && window.localStorage.getItem(FIRED_KEY) !== stamp) {
        window.localStorage.setItem(FIRED_KEY, stamp);
        playAlarmChime();
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("燃记训练打卡时间到！", {
              body: `今日计划：${config.programTitle || "力量/减脂训练"} · 点击进入 3D 训练馆开练`,
              icon: "/fitlog/icon-192.png"
            });
          } catch {
            /* ignore */
          }
        }
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [config]);

  const toggleDay = useCallback((d: number) => {
    setConfig((prev) => {
      const exists = prev.days.includes(d);
      const nextDays = exists ? prev.days.filter((x) => x !== d) : [...prev.days, d].sort((a, b) => a - b);
      const updated = { ...prev, days: nextDays.length ? nextDays : [d] };
      saveReminderConfig(updated);
      return updated;
    });
  }, []);

  const handleEnableBrowserAlarm = async () => {
    if (config.enabled) {
      const next = { ...config, enabled: false }; setConfig(next); saveReminderConfig(next);
      setStatusMsg("应用内提醒已关闭。已导入的日历事件需在系统日历中单独删除。"); return;
    }
    let perm = notifPerm;
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        perm = await Notification.requestPermission();
        setNotifPerm(perm);
      } catch {
        /* ignore */
      }
    }
    const updated: WorkoutReminderConfig = { ...config, enabled: true };
    setConfig(updated);
    saveReminderConfig(updated);
    playAlarmChime();
    setStatusMsg(
      perm === "granted"
        ? `已开启应用内 ${updated.time} 提醒，且浏览器允许系统通知。页面关闭或后台挂起时可能无法提醒。`
        : `已开启应用内 ${updated.time} 提醒；页面需保持运行。系统通知未获允许，可下载日历文件后手动导入。`
    );
  };

  const icsHref = `${apiPath("/reminders/ics")}?time=${encodeURIComponent(config.time)}&date=${todayLocalDate()}&timeZone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}&days=${encodeURIComponent(
    config.days.join(",")
  )}&meals=${config.mealsEnabled ? "1" : "0"}&title=${encodeURIComponent(
    `燃记打卡 · ${config.programTitle || "今日训练计划"}`
  )}`;

  const handleCopyAlarmNote = async () => {
    const dayText = config.days
      .map((d) => WEEKDAY_ITEMS.find((w) => w.day === d)?.short)
      .filter(Boolean)
      .join("、");
    const summary = `【燃记训练闹钟】每天 ${config.time}（${dayText}）· ${config.programTitle || "力量与减脂打卡"} https://prompttomotion.com.cn/fitlog/training/gym`;
    try {
      await navigator.clipboard.writeText(summary);
      setStatusMsg("已复制闹钟标签与直达链接，可直接粘贴到手机自带「时钟/闹钟」备注中！");
    } catch {
      setStatusMsg(`请在手机闹钟设置 ${config.time}（${dayText}）`);
    }
  };

  return (
    <>
      {hideTrigger ? null : <button
        type="button"
        className={`gym-compact-pill${config.enabled ? " is-active" : ""}`}
        data-testid="workout-reminder-trigger"
        onClick={() => setOpen(true)}
        title="设置训练与饮食打卡后台闹钟/日历提醒"
        style={
          compact
            ? undefined
            : {
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(255, 106, 26, 0.45)",
                background: config.enabled ? "var(--block)" : "rgba(255, 106, 26, 0.12)",
                color: config.enabled ? "#fff" : "#c94700",
                fontSize: "var(--fs-sub)",
                fontWeight: 700,
                cursor: "pointer"
              }
        }
      >
        <Icon as={LuAlarmClock} /> {config.enabled ? `提醒 ${config.time}` : "打卡提醒"}
      </button>}

      {open ? (
        <div
          ref={dialogRef}
          className="workout-reminder-backdrop"
          data-testid="workout-reminder-modal"
          role="dialog"
          aria-modal="true"
          aria-label="训练与饮食提醒设置"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(35, 26, 20, 0.66)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "14px"
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "410px",
              maxHeight: "90dvh",
              overflowY: "auto",
              borderRadius: "20px",
              background: "#ffffff",
              color: "var(--text)",
              border: "1px solid var(--surface)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.32)",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px" }}>
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 9px", borderRadius: "999px", background: "rgba(255, 106, 26, 0.14)", color: "var(--c-brand-ink)", fontSize: "var(--fs-cap)", fontWeight: 700, marginBottom: "4px" }}>
                  <AlarmClock size={14} /> 日历提醒与应用内提醒
                </div>
                <h3 style={{ margin: 0, fontSize: "var(--fs-num)", fontWeight: 700, color: "var(--text)" }}>
                  <Icon as={LuAlarmClock} /> 训练与饮食打卡闹钟
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: "var(--fs-cap)", color: "var(--muted)" }}>
                  日历文件需手动导入；应用内提醒需要页面保持运行。实际通知取决于设备与系统设置。
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭提醒设置"
                data-testid="workout-reminder-close"
                onClick={() => setOpen(false)}
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "999px",
                  border: "1px solid var(--line)",
                  background: "var(--surface)",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Time & Days Selector */}
            <div style={{ padding: "12px", borderRadius: "14px", background: "var(--surface)", border: "1px solid var(--surface)", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                <label htmlFor="fitlog-reminder-time" style={{ minHeight: "var(--btn-md)",  display: "flex", alignItems: "center", gap: "6px", fontSize: "var(--fs-sub)", fontWeight: 700, color: "var(--text)" }}>
                  <Clock size={16} color="var(--c-brand-strong)" /> 每日开练提醒时间
                </label>
                <input
                  id="fitlog-reminder-time"
                  type="time"
                  data-testid="workout-reminder-time-input"
                  value={config.time}
                  onChange={(e) => {
                    const next = { ...config, time: e.target.value || "19:00" };
                    setConfig(next);
                    saveReminderConfig(next);
                  }}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "10px",
                    border: "1px solid var(--line)",
                    background: "#fff",
                    fontSize: "var(--fs-h3)",
                    fontWeight: 700,
                    color: "var(--text)"
                  }}
                />
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                  <span style={{ fontSize: "var(--fs-cap)", fontWeight: 700, color: "var(--muted)" }}>重复训练日（每周自动循环）</span>
                  <span className="ds-brand-ink" style={{ fontSize: "var(--fs-cap)", fontWeight: 700 }}>已选 {config.days.length} 天/周</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "5px" }}>
                  {WEEKDAY_ITEMS.map((item) => {
                    const active = config.days.includes(item.day);
                    return (
                      <button
                        key={item.day}
                        type="button"
                        data-testid={`reminder-day-${item.day}`}
                        aria-pressed={active}
                        onClick={() => toggleDay(item.day)}
                        className="ds-day"
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", paddingTop: "6px", borderTop: "1px dashed var(--line)", fontSize: "var(--fs-cap)", fontWeight: 700, color: "var(--text)", cursor: "pointer" }}>
                <span><Icon as={LuSalad} /> 同步加入三餐高蛋白饮食打卡提醒（08:30 / 12:30 / 18:30）</span>
                <input
                  type="checkbox"
                  data-testid="workout-reminder-meals-toggle"
                  checked={config.mealsEnabled}
                  onChange={(e) => {
                    const next = { ...config, mealsEnabled: e.target.checked };
                    setConfig(next);
                    saveReminderConfig(next);
                  }}
                  style={{ width: "17px", height: "17px", accentColor: "#ff6a1a" }}
                />
              </label>
            </div>

            {/* Action 1: System Calendar .ics Alarm (Works even when app is closed) */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <a
                href={icsHref}
                download="fitlog-workout-reminder.ics"
                data-testid="workout-reminder-ics-btn"
                onClick={() => {
                  setStatusMsg("已请求下载日历文件，尚未确认导入。请打开文件并添加到系统日历，再检查该日历的通知权限与提醒设置。");
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "11px 14px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #ff6a1a 0%, #e04f00 100%)",
                  color: "#fff",
                  textDecoration: "none",
                  fontSize: "var(--fs-sub)",
                  fontWeight: 700,
                  boxShadow: "0 6px 16px rgba(255, 106, 26, 0.28)"
                }}
              >
                <CalendarCheck size={16} />
                <Icon as={LuCalendarDays} /> 下载日历提醒文件，导入后启用
              </a>

              {/* Action 2: In-App + System Notification + Audio Chime */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "6px" }}>
                <button
                  type="button"
                  data-testid="workout-reminder-browser-btn"
                  onClick={handleEnableBrowserAlarm}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "10px 12px",
                    borderRadius: "12px",
                    border: "1px solid var(--text)",
                    background: config.enabled ? "#1f9d68" : "var(--block)",
                    color: "#fff",
                    fontSize: "var(--fs-cap)",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  {config.enabled ? <Check size={14} /> : <BellRing size={14} />}
                  {config.enabled ? `关闭应用内提醒 (${config.time})` : "开启应用内提醒（可随时关闭）"}
                </button>
                <button
                  type="button"
                  data-testid="workout-reminder-test-sound"
                  onClick={() => {
                    playAlarmChime();
                    setStatusMsg("已播放训练闹钟提示音与震动试听！");
                  }}
                  title="试听闹钟铃声"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "10px 12px",
                    borderRadius: "12px",
                    border: "1px solid var(--line)",
                    background: "var(--surface)",
                    color: "var(--text)",
                    fontSize: "var(--fs-cap)",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  <Volume2 size={14} /> 试听
                </button>
              </div>

              {/* Action 3: Native Clock / Copy Quick Link */}
              <button
                type="button"
                data-testid="workout-reminder-copy-btn"
                onClick={handleCopyAlarmNote}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "9px 12px",
                  borderRadius: "12px",
                  border: "1px solid var(--line)",
                  background: "#fff",
                  color: "var(--text)",
                  fontSize: "var(--fs-cap)",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                <Smartphone size={14} /> 复制闹钟标签与直达链接（用于手机系统时钟）
              </button>
            </div>

            {statusMsg ? (
              <div
                role="status"
                data-testid="workout-reminder-status"
                style={{
                  padding: "9px 11px",
                  borderRadius: "10px",
                  background: "#eefaf3",
                  border: "1px solid var(--line)",
                  color: "#115e38",
                  fontSize: "var(--fs-cap)",
                  fontWeight: 700,
                  lineHeight: 1.4
                }}
              >
                {statusMsg}
              </div>
            ) : null}

            <div style={{ fontSize: "var(--fs-cap)", color: "var(--muted)", lineHeight: 1.45, background: "var(--surface)", padding: "8px 10px", borderRadius: "10px" }}>
              <Icon as={LuLightbulb} /> 下载后请打开日历文件，确认事件、时区和提醒时间，再允许系统日历通知。下载不等于已经导入；锁屏或后台是否提醒，请在实际设备上测试。关闭应用内提醒不会删除已导入的日历事件。
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
