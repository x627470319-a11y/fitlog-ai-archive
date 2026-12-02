"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chooseActiveProgram, loadOwnedPrograms, subscribeProgramChanges, type OwnedPrograms } from "@/lib/client/programSelection";

export function useOwnedPrograms() {
  const [state, setState] = useState<OwnedPrograms | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const selectionSequence = useRef(0);

  useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const result = await loadOwnedPrograms(signal);
        if (!signal.aborted) { setState(result); setReady(true); setError(""); }
      } catch (e) {
        if (!signal.aborted) { setError(e instanceof Error ? e.message : "当前计划加载失败，请重试。"); setReady(true); }
      }
    };
    void refresh();
    const unsubscribe = subscribeProgramChanges(refresh, () => {
      selectionSequence.current++;
      setState(null); setReady(false); setError("");
    });
    return () => { controller?.abort(); unsubscribe(); };
  }, [attempt]);
  const ownerId = state?.user_id;
  const selectProgram = useCallback(async (id: number) => {
    if (!ownerId) return;
    const sequence = ++selectionSequence.current;
    try {
      await chooseActiveProgram(ownerId, id);
    } catch (e) {
      if (selectionSequence.current === sequence) setError(e instanceof Error ? e.message : "切换计划失败，请重试。");
    }
  }, [ownerId]);
  return { state, ready, error, selectProgram, retry: () => setAttempt(n => n + 1) };
}
