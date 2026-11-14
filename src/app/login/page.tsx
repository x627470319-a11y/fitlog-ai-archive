"use client";

import { FormEvent, useEffect, useState } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import Link from "next/link";
import { LogIn, UserRound } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { clearAllSwrCache } from "@/lib/client/swrCache";
import { BrandWordmark } from "@/components/BrandWordmark";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [error, setError] = useState("");
  const [nextPath, setNextPath] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(params.get("next") || "/");
    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => {
        if (!data.has_users) window.location.href = appPath("/setup");
      })
      .catch(() => undefined);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "登录失败");
      clearAllSwrCache();
      window.location.href = appPath(nextPath);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  async function loginAsGuest() {
    setGuestBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/guest"), { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "游客登录失败");
      clearAllSwrCache();
      window.location.href = appPath(nextPath);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "游客登录失败");
    } finally {
      setGuestBusy(false);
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
          <h1>登录 燃记 AI</h1>
          <p>继续记录饮食、训练和身体变化，获得适合当前目标的建议。</p>
        </div>

        <label>
          <span>邮箱或账号</span>
          <input type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
        </label>
        <label>
          <span>密码</span>
          <PasswordInput
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <p className="auth-inline-link"><Link href="/forgot-password">忘记密码？</Link></p>

        {error ? <ErrorBlock message={error} /> : null}

        <button className="button primary full" type="submit" disabled={busy}>
          <LogIn size={16} />
          {busy ? "登录中..." : "登录"}
        </button>

        <p className="auth-inline-link"><a href={apiPath("/auth/admin-sso/start")}>统一管理员登录</a></p>

        <div className="auth-divider">
          <span>或</span>
        </div>

        <button className="button secondary full" type="button" onClick={loginAsGuest} disabled={busy || guestBusy}>
          <UserRound size={16} />
          {guestBusy ? "进入中..." : "先试用，不用注册"}
        </button>

        <p className="auth-trial-note">游客每天可体验 2 次 AI 功能；同一浏览器再次进入会保留试用记录。</p>

        <p className="auth-link">
          有邀请码？<Link href="/register">创建账号</Link>
        </p>
      </form>
    </div>
  );
}
