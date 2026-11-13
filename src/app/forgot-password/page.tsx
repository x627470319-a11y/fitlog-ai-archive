"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { SupportContact } from "@/components/SupportContact";
import { KeyRound } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { BrandWordmark } from "@/components/BrandWordmark";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/auth/password-reset/request"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "申请提交失败");
      setMessage(data.message);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "申请提交失败");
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
          <h1>找回密码</h1>
          <p>提交申请后，管理员会在后台看到请求，核验后生成30分钟有效的重置链接。可通过下方邮箱或微信联系管理员；请勿发送原密码。</p>
        </div>

        <SupportContact />
        <label>
          <span>注册邮箱</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </label>

        {error ? <ErrorBlock message={error} /> : null}
        {message ? <div className="inline-message">{message}</div> : null}

        <button className="button primary full" type="submit" disabled={busy || Boolean(message)}>
          <KeyRound size={16} />
          {busy ? "提交中..." : message ? "申请已提交" : "提交重置申请"}
        </button>
        {message ? <button className="button secondary" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(`燃记账号 ${email} 已提交密码重置申请，请管理员在后台「密码重置申请」核验处理。`); setMessage("处理说明已复制，请发给原邀请人或管理员。"); }
          catch { setMessage(`请告知原邀请人：账号 ${email} 已提交重置申请，管理员可在后台核验处理。`); }
        }}>复制申请说明，联系原邀请人</button> : null}
        <p className="auth-link"><Link href="/login">返回登录</Link></p>
      </form>
    </div>
  );
}
