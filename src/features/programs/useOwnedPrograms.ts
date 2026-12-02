"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { accountOwner } from "@/lib/client/accountOwner";
import { chooseActiveProgram, loadOwnedPrograms, subscribeProgramChanges, type OwnedPrograms } from "@/lib/client/programSelection";

export function useOwnedPrograms() {
  const [state, setState] = useState<OwnedPrograms | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pendingProgramId, setPendingProgramId] = useState<number | null>(null);
  const selectionSequence = useRef(0);

  useEffect(() => {
    let controller: AbortController | undefined;
    let etag: string | undefined;
    const refresh = async (poll = false) => {
      if (poll && (controller || !accountOwner() || document.visibilityState !== "visible" || navigator.onLine === false)) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const result = await loadOwnedPrograms(request.signal, poll ? etag : undefined);
        if (request.signal.aborted) return;
        if (result !== undefined) {
          etag = result?.etag;
          setState(result);
        }
        setReady(true);
        setError("");
      } catch (e) {
        if (!request.signal.aborted && !poll) {
          setError(e instanceof Error ? e.message : "当前计划加载失败，请重试。");
          setReady(true);
        }
      } finally {
        if (controller === request) controller = undefined;
      }
    };
    void refresh();
    const unsubscribe = subscribeProgramChanges(() => void refresh(), () => {
      selectionSequence.current++;
      etag = undefined;
      setPendingProgramId(null); setState(null); setReady(false); setError("");
    }, receipt => {
      etag = undefined;
      setState(current => current?.user_id === receipt.user_id && current.programs.some(p => p.id === receipt.active_program_id)
        ? { ...current, active_program_id: receipt.active_program_id, has_active_selection: true, etag: undefined }
        : current);
      setError("");
    });
    // A second device cannot send a storage event. Check for a newer server revision while this view stays open.
    const interval = window.setInterval(() => void refresh(true), 15_000);
    return () => { controller?.abort(); window.clearInterval(interval); unsubscribe(); };
  }, [attempt]);

  const ownerId = state?.user_id;
  const selectProgram = useCallback(async (id: number) => {
    if (!ownerId) return;
    const sequence = ++selectionSequence.current;
    setPendingProgramId(id);
    setError("");
    try {
      await chooseActiveProgram(ownerId, id);
    } catch (e) {
      if (selectionSequence.current === sequence) setError(e instanceof Error ? e.message : "切换计划失败，请重试。");
    } finally {
      if (selectionSequence.current === sequence) setPendingProgramId(null);
    }
  }, [ownerId]);
  return { state, ready, error, pendingProgramId, selectProgram, retry: () => setAttempt(n => n + 1) };
}
