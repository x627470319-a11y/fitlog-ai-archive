"use client";

import { useEffect, useState } from "react";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";

/** Update a long-lived view at local midnight, including after the device wakes. */
export function useLocalToday() {
  const [today, setToday] = useState(todayLocalDate);
  useEffect(() => {
    let timer: number;
    function update() {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(formatLocalDate(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(update, midnight.getTime() - now.getTime());
    }
    update();
    window.addEventListener("pageshow", update);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return today;
}
