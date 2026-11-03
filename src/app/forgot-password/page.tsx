"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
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
          <p>内测阶段由管理员核验后生成 30 分钟有效的一次性重置链接。</p>
        </div>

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
        <p className="auth-link"><Link href="/login">返回登录</Link></p>
      </form>
    </div>
  );
}
