"use client";
import { useEffect, useState } from "react";
import { coachFrameAt, STILL_COACH, type CoachMove } from "./horseFrames";

export function useCoachAnimation(move: CoachMove, enabled: boolean) {
  const [frame, setFrame] = useState(STILL_COACH);
  useEffect(() => {
    if (!enabled) { setFrame(STILL_COACH); return; }
    let elapsed = 0, previous = performance.now();
    setFrame(coachFrameAt(0, move));
    const tick = () => {
      const now = performance.now();
      if (!document.hidden) {
        elapsed += Math.min((now - previous) / 1000, 0.25);
        const next = coachFrameAt(elapsed, move);
        setFrame(current => current.clip === next.clip && current.index === next.index ? current : next);
      }
      previous = now;
    };
    let timer: number | undefined;
    const visibility = () => {
      window.clearInterval(timer);
      previous = performance.now();
      if (!document.hidden) timer = window.setInterval(tick, 100);
    };
    visibility(); document.addEventListener("visibilitychange", visibility);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", visibility); };
  }, [move, enabled]);
  return enabled ? frame : STILL_COACH;
}
