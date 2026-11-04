"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlarmClock, BookOpen, MoreHorizontal } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { CircleHelp as LuCircleHelp } from "lucide-react";
import { WorkoutReminderTrigger, readReminderConfig } from "@/components/WorkoutReminder";

/** Density: tuck 打卡提醒 / 动作库 / 玩法引导 behind one 「…」 control so TrainingViews stay the only top tabs. */
export function TrainingMoreMenu({
  guideActive,
  onToggleGuide,
  guideTestId = "training-guide-reopen",
  reminderProps,
  extras,
}: {
  guideActive?: boolean;
  onToggleGuide?: () => void;
  guideTestId?: string;
  reminderProps?: { programTitle?: string; defaultDays?: number[] };
  extras?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderLabel, setReminderLabel] = useState("打卡提醒");
  const [reminderDue, setReminderDue] = useState(false);
  // Panel anchors to the 「…」 button's right edge; when the button wraps to the row start there is no room on the left, so anchor left instead.
  const [alignLeft, setAlignLeft] = useState(false);
  const toggle = () => {
    if (!open && root.current) setAlignLeft(root.current.getBoundingClientRect().right < 196);
    if (!open) { const c = readReminderConfig(); setReminderLabel(c.enabled ? `提醒 ${c.time}` : "打卡提醒"); const d = new Date().getDay() || 7; setReminderDue(c.enabled && c.days.includes(d)); }
    setOpen((v) => !v);
  };
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="ds-more" ref={root} data-testid="training-more-menu">
      <button
        type="button"
        className={`ds-pill${open ? " is-active" : ""}`}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="更多训练工具"
        onClick={toggle}
      >
        <MoreHorizontal size={16} />
      </button>
      {open ? (
        <div className={`ds-more-panel${alignLeft ? " is-left" : ""}`} role="menu">
          <button type="button" className="ds-more-item" role="menuitem" data-testid="workout-reminder-trigger" onClick={() => { setOpen(false); setReminderOpen(true); }}>
            <Icon as={AlarmClock} /> {reminderLabel}
            {reminderDue ? <span className="ds-more-dot" aria-label="今天有提醒" /> : null}
          </button>
          <Link className="ds-more-item" role="menuitem" href="/exercises" onClick={() => setOpen(false)}>
            <Icon as={BookOpen} /> 动作库
          </Link>
          {onToggleGuide ? (
            <button
              type="button"
              className="ds-more-item"
              role="menuitem"
              data-testid={guideTestId}
              aria-pressed={!!guideActive}
              onClick={() => { onToggleGuide(); setOpen(false); }}
            >
              <Icon as={LuCircleHelp} /> 玩法引导
            </button>
          ) : null}
          {extras}
        </div>
      ) : null}
      {/* Dialog lives outside the panel so closing the menu does not unmount it. */}
      <WorkoutReminderTrigger hideTrigger open={reminderOpen} onOpenChange={setReminderOpen} programTitle={reminderProps?.programTitle} defaultDays={reminderProps?.defaultDays} />
    </div>
  );
}
