"use client";

import { useState } from "react";
import { apiPath, appPath } from "@/lib/shared/basePath";

/** QA #27: start a guest session straight from the welcome page (was: link to /login, then click again). */
export function GuestStartButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(apiPath("/auth/guest"), { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "进入试用失败，请稍后再试。");
      window.location.href = appPath("/");
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "进入试用失败，请稍后再试。");
      setBusy(false);
    }
  }

  return (
    <>
      <button className={className} type="button" onClick={start} disabled={busy} aria-busy={busy}>
        {busy ? "正在进入…" : children}
      </button>
      {error ? <span className="welcome-guest-error" role="alert">{error}</span> : null}
    </>
  );
}
