"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { BrandWordmark } from "@/components/BrandWordmark";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致。");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(apiPath("/auth/password-reset/complete"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "密码重置失败");
      setCompleted(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "密码重置失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div>
          <div className="auth-brand">
            <img className="brand-mark" src={appPath("/brand/ranji-icon.svg")} alt="" width={36} height={36} />
            <BrandWordmark height={26} />
          </div>
          <h1>{completed ? "密码已更新" : "设置新密码"}</h1>
          <p>{completed ? "旧登录状态已失效，请使用新密码重新登录。" : "新密码至少 8 位，链接成功使用后会立即失效。"}</p>
        </div>

        {!completed ? (
          <>
            <label>
              <span>新密码</span>
              <input type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required />
            </label>
            <label>
              <span>再次输入</span>
              <input type="password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
            </label>
            {error ? <ErrorBlock message={error} /> : null}
            {!token ? <ErrorBlock message="重置链接缺少令牌，请联系管理员重新生成。" /> : null}
            <button className="button primary full" type="submit" disabled={busy || !token}>
              <LockKeyhole size={18} />
              {busy ? "更新中..." : "更新密码"}
            </button>
          </>
        ) : (
          <Link className="button primary full" href="/login">使用新密码登录</Link>
        )}
      </form>
    </div>
  );
}
