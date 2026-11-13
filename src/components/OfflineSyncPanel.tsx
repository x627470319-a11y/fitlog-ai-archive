"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CloudOff, Cloud, RefreshCw } from "lucide-react";
import { replayQueue, subscribeSync, type SyncState } from "@/lib/client/offlineQueue";

function fmt(iso: string | null) {
  if (!iso) return "还没有同步过";
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** 「我的」→ 离线同步: queue size, last sync, login prompt, manual retry. Reuses panel / list-row styles. */
export function OfflineSyncPanel() {
  const [s, setS] = useState<SyncState | null>(null);
  useEffect(() => subscribeSync((n) => setS({ ...n })), []);
  if (!s) return null;
  const n = s.pending.length;
  const Icon = n ? (s.online ? RefreshCw : CloudOff) : Cloud;
  const status = !s.online ? "离线中" : s.needsLogin && n ? "需重新登录" : s.syncing ? "同步中" : n ? "等待同步" : "已全部同步";

  return (
    <section className="panel ranji-sync-card" data-testid="settings-offline-sync" aria-label="离线同步">
      <div className="section-head"><div><h2>离线同步</h2><p>断网时记的训练先存在本机，联网后自动上传</p></div></div>
      <div className="list-stack">
        <div className="list-row" data-testid="sync-status">
          <div><strong><Icon size={16} strokeWidth={1.75} style={{ verticalAlign: -2, marginRight: 6 }} />{status}</strong><span>上次同步：{fmt(s.lastSyncAt)}</span></div>
          <strong className="ranji-sync-count" data-testid="sync-pending-count">{n} 条</strong>
        </div>
      </div>
      {s.legacyPending ? <p className="ranji-sync-sub">本机有 {s.legacyPending} 条旧版记录无法确认所属账号，已保留且不会自动上传。请联系客服协助核对。</p> : null}
      {s.needsLogin && n ? (
        <p className="ranji-sync-sub">登录已过期，记录仍保存在本机。<Link href="/login">去登录</Link>后会自动同步。</p>
      ) : null}
      {n ? (
        <ul aria-label="待同步记录">
          {s.pending.slice(0, 20).map((q) => (
            <li key={q.client_id}>
              <span>{q.kind === "session" ? `整场计时 · ${Number(q.body.duration_seconds)}秒` : `${String(q.body.exercise_name || "训练")} · ${Number(q.body.weight_kg) || 0}kg × ${Number(q.body.reps) || 0}`}</span>
              <span className="ranji-sync-tag">{q.last_error ? q.last_error : "待同步"}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {n && s.online ? (
        <button type="button" className="button secondary full" onClick={() => void replayQueue()} disabled={s.syncing} style={{ marginTop: 12 }}>
          {s.syncing ? "同步中…" : "立即同步"}
        </button>
      ) : null}
    </section>
  );
}
