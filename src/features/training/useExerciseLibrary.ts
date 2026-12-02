"use client";

import { useEffect, useState } from "react";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import type { Exercise } from "@/lib/shared/types";

export function useExerciseLibrary() {
  const [exercises, setExercises] = useState(() => readSwrCacheInitial<Exercise[]>("exercises:all", []));
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiPath("/exercises"), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const data = await response.json();
        if (controller.signal.aborted || !Array.isArray(data.exercises)) return;
        setExercises(data.exercises);
        writeSwrCache("exercises:all", data.exercises);
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  return exercises;
}
