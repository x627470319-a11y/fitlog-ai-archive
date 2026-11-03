"use client";

import { FormEvent, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { BrandWordmark } from "@/components/BrandWordmark";

export default function SetupPage() {
  const [name, setName] = useState("管理员");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/setup"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, setup_token: setupToken })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "初始化失败");
      window.location.href = appPath("/admin");
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : "初始化失败");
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
          <h1>初始化管理员</h1>
          <p>仅首次启动可用。创建后，普通用户必须通过邀请码注册。</p>
        </div>

        <label>
          <span>管理员昵称</span>
          <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        </label>
        <label>
          <span>管理员邮箱</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </label>
        <label>
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        <label>
          <span>初始化码</span>
          <input
            value={setupToken}
            onChange={(event) => setSetupToken(event.target.value)}
            placeholder="服务器设置了 FITLOG_SETUP_TOKEN 时必填"
          />
        </label>

        {error ? <ErrorBlock message={error} /> : null}

        <button className="button primary full" type="submit" disabled={busy}>
          <ShieldCheck size={16} />
          {busy ? "初始化中..." : "创建管理员"}
        </button>
      </form>
    </div>
  );
}
