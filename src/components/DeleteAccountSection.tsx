"use client";

import { useState } from "react";
import Link from "next/link";
import { UserX } from "lucide-react";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { clearAllSwrCache, readSwrCache } from "@/lib/client/swrCache";
import type { PublicUser } from "@/lib/shared/types";

const PHRASE = "注销账号";

/** Store requirement: in-app account deletion with two confirmations (QA 1107 #7). */
export function DeleteAccountSection() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isGuest = readSwrCache<PublicUser>("auth:me")?.role === "guest";

  function close() {
    setStep(0); setPhrase(""); setPassword(""); setError("");
  }

  async function submit() {
    setBusy(true); setError("");
    try {
      const response = await fetch(apiPath("/auth/delete-account"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: phrase, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "注销失败，请稍后再试。");
      clearAllSwrCache();
      try { localStorage.clear(); } catch { /* ignore */ }
      window.location.href = assetPath("/welcome");
    } catch (e) {
      setError(e instanceof Error ? e.message : "注销失败，请稍后再试。");
      setBusy(false);
    }
  }

  return (
    <section className="panel settings-delete" id="delete-account">
      <h2>注销账号</h2>
      <p>永久删除账号和全部记录，无法恢复。<Link href="/account-deletion">了解会删除什么</Link></p>
      <button className="button secondary full settings-delete-btn" type="button" onClick={() => setStep(1)} data-testid="delete-account-open">
        <UserX size={16} />注销账号
      </button>

      {step ? (
        <div className="guest-logout-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-title" data-testid="delete-account-dialog">
          <button className="guest-logout-backdrop" type="button" aria-label="关闭" tabIndex={-1} onClick={close} />
          <div className="guest-logout-card">
            {step === 1 ? (
              <>
                <h2 id="delete-title">确定要注销账号吗？</h2>
                <p>将永久删除你的资料、身体数据、饮食和训练记录、训练计划、训练馆布局和提醒。删除后无法找回。</p>
                <div className="guest-logout-actions">
                  <button className="button primary" type="button" onClick={close}>取消</button>
                  <button className="button secondary" type="button" onClick={() => setStep(2)} data-testid="delete-account-continue">继续</button>
                </div>
              </>
            ) : (
              <>
                <h2 id="delete-title">最后确认</h2>
                <p>请输入「{PHRASE}」{isGuest ? "" : "和登录密码"}，点「永久注销」。</p>
                <label className="settings-delete-field"><span>确认文字</span>
                  <input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder={PHRASE} autoComplete="off" data-testid="delete-account-phrase" />
                </label>
                {isGuest ? null : (
                  <label className="settings-delete-field"><span>登录密码</span>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
                  </label>
                )}
                {error ? <p className="form-error" role="alert">{error}</p> : null}
                <div className="guest-logout-actions">
                  <button className="button danger" type="button" disabled={busy || phrase.trim() !== PHRASE} onClick={() => void submit()} data-testid="delete-account-confirm">
                    {busy ? "注销中…" : "永久注销"}
                  </button>
                  <button className="button ghost" type="button" onClick={close}>取消</button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
