"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { appPath } from "@/lib/shared/basePath";
import { startOfflineSync, subscribeSync, type SyncState } from "@/lib/client/offlineQueue";

const stamp = process.env.NEXT_PUBLIC_BUILD_STAMP || "dev";

/** Registers the service worker, starts the offline queue and shows a thin, non-blocking status pill. */
export function OfflineRuntime() {
  const [s, setS] = useState<SyncState | null>(null);

  useEffect(() => {
    startOfflineSync();
    const off = subscribeSync((next) => setS({ ...next }));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      // Scope "/fitlog" (no slash) so the bare basePath root is controlled too; sw.js sends Service-Worker-Allowed.
      const root = appPath("/").replace(/\/$/, "");
      navigator.serviceWorker.register(`${root}/sw.js?v=${stamp}`, { scope: root || "/" }).then((reg) => reg.update().catch(() => null)).catch(() => null);
    }
    return off;
  }, []);

  if (!s) return null;
  const n = s.pending.length;
  let text = "";
  if (!s.online) text = n ? `网络未连接 · ${n} 条待同步` : "网络未连接 · 已缓存内容可继续使用";
  else if (s.needsLogin && n) text = `登录已过期 · 登录后同步 ${n} 条`;
  else if (n) text = s.syncing ? `正在同步 ${n} 条` : `${n} 条待同步`;
  if (!text) return null;

  return (
    <div className="ranji-offline-pill" role="status" aria-live="polite" data-testid="offline-status">
      {s.online ? <RefreshCw size={14} strokeWidth={1.75} aria-hidden /> : <CloudOff size={14} strokeWidth={1.75} aria-hidden />}
      <span>{text}</span>
    </div>
  );
}
