"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CloudOff, RefreshCw } from "lucide-react";
import { appPath } from "@/lib/shared/basePath";
import { startOfflineSync, subscribeSync, type SyncState } from "@/lib/client/offlineQueue";

const stamp = process.env.NEXT_PUBLIC_BUILD_STAMP || "dev";

/** Registers the service worker, starts the offline queue and shows a renders nothing itself (see OfflineBanner in AppShell). */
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

  return null;
}

/** In-flow 32px banner directly under the top bar (pushes content down, never overlays). After reconnecting it shows 「已同步」 for 2s. */
export function OfflineBanner() {
  const [s, setS] = useState<SyncState | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const wasBlocked = useRef(false);

  useEffect(() => subscribeSync((next) => setS({ ...next })), []);

  const n = s ? s.pending.length : 0;
  const blocked = Boolean(s && (!s.online || n > 0));
  useEffect(() => {
    if (blocked) { wasBlocked.current = true; setJustSynced(false); return; }
    if (!wasBlocked.current || !s?.online) return;
    wasBlocked.current = false;
    setJustSynced(true);
    const t = window.setTimeout(() => setJustSynced(false), 2000);
    return () => window.clearTimeout(t);
  }, [blocked, s?.online]);

  if (!s) return null;
  let text = "";
  let tone: "off" | "sync" | "done" = "off";
  if (!s.online) text = n ? `网络未连接 · ${n} 条待同步` : "网络未连接 · 已缓存内容可继续使用";
  else if (s.needsLogin && n) { text = `登录已过期 · 登录后同步 ${n} 条`; tone = "sync"; }
  else if (n) { text = s.syncing ? `正在同步 ${n} 条` : `${n} 条待同步`; tone = "sync"; }
  else if (justSynced) { text = "已同步"; tone = "done"; }
  if (!text) return null;
  const Ico = tone === "done" ? Check : tone === "sync" ? RefreshCw : CloudOff;

  return (
    <div className={`ranji-offline-banner is-${tone}`} role="status" aria-live="polite" data-testid="offline-status" data-state={tone}>
      <Ico size={14} aria-hidden />
      <span>{text}</span>
    </div>
  );
}
