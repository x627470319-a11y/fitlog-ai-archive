"use client";

import { useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { readActiveProgram, writeActiveProgram } from "@/lib/client/activeProgram";
import type { UserProgram } from "@/lib/shared/programs";
import { api } from "./ui";

export function RemoveProgramButton({ program, disabled, onRemoved }: {
  program: UserProgram;
  disabled?: boolean;
  onRemoved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ user_id: number; fallback_program_id: number | null }>(
        `/programs/mine/${program.id}`, { method: "DELETE" }
      );
      const activeId = readActiveProgram(result.user_id);
      if (activeId === program.id || activeId === null) writeActiveProgram(result.user_id, result.fallback_program_id);
      try { localStorage.removeItem(`fitlog:program-draft:v1:${program.id}`); } catch { /* storage unavailable */ }
      dialog.current?.close();
      onRemoved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "移除失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="pg-btn ghost small pg-remove-trigger" disabled={disabled || busy}
      aria-label={`移除「${program.title}」`} onClick={() => { setError(""); dialog.current?.showModal(); }}>
      <Trash2 size={15} aria-hidden="true" /> 移除
    </button>
    <dialog ref={dialog} className="pg-remove-dialog" aria-labelledby={titleId}
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <h2 id={titleId}>移除「{program.title}」？</h2>
      <p>这份个人计划和自定义调整将被移除。已记录的训练会保留，你可以随时从计划库重新加入。</p>
      {error && <p role="alert" className="pg-msg">{error}</p>}
      <div className="pg-actions">
        <button type="button" className="pg-btn ghost" disabled={busy} onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" className="pg-btn" disabled={busy} onClick={remove}>{busy ? "正在移除…" : "确认移除"}</button>
      </div>
    </dialog>
  </>;
}
