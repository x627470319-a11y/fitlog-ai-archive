"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Library, MoreHorizontal } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { CircleHelp as LuCircleHelp } from "lucide-react";
import { WorkoutReminderTrigger } from "@/components/WorkoutReminder";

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
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={16} />
      </button>
      {open ? (
        <div className="ds-more-panel" role="menu">
          <div className="ds-more-item" role="none" onClick={() => setOpen(false)}>
            <WorkoutReminderTrigger compact={false} programTitle={reminderProps?.programTitle} defaultDays={reminderProps?.defaultDays} />
          </div>
          <Link className="ds-more-item" role="menuitem" href="/exercises" onClick={() => setOpen(false)}>
            <Library size={16} /> 动作库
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
    </div>
  );
}
