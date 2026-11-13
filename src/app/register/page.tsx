"use client";

import { FormEvent, useEffect, useState } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import Link from "next/link";
import { SupportContact } from "@/components/SupportContact";
import { UserPlus } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { BrandWordmark } from "@/components/BrandWordmark";

/**
 * Register only asks for what an account needs. Body data, goal and the program
 * recommendation are collected right after by the first-login questionnaire (/onboarding).
 */
export default function RegisterPage() {
  const [inviteCode, setInviteCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInviteCode(params.get("invite") || "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: inviteCode, email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "注册失败");
      window.location.href = appPath("/onboarding");
    } catch (registerError) {
      setError(registerError instanceof Error ? registerError.message : "注册失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit} data-testid="register-form">
        <div>
          <div className="auth-brand">
            <img className="brand-mark" src={appPath("/brand/ranji-icon.svg")} alt="" width={36} height={36} />
            <BrandWordmark height={26} />
          </div>
          <h1>创建燃记账号</h1>
          <p>邀请码只可使用一次。注册后用 1 分钟问卷帮你挑计划、算每日目标。</p>
        </div>

        <p>内测邀请码可联系管理员申请；已有账号可<Link href="/login">返回登录</Link>。</p>
        <SupportContact />
        <label>
          <span>邀请码</span>
          <input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} required data-testid="register-invite" />
        </label>
        <label>
          <span>邮箱</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required data-testid="register-email" />
        </label>
        <label>
          <span>密码</span>
          <PasswordInput
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            placeholder="至少 8 位"
            data-testid="register-password"
          />
        </label>

        {error ? <ErrorBlock message={error} /> : null}

        <button className="button primary full" type="submit" disabled={busy} data-testid="register-submit">
          <UserPlus size={16} />
          {busy ? "注册中..." : "注册"}
        </button>

        <p className="auth-link">
          已有账号？<Link href="/login">去登录</Link>
        </p>
      </form>
    </div>
  );
}
