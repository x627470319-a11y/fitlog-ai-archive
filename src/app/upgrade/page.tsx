"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { SupportContact } from "@/components/SupportContact";
import { CheckCircle2, UserPlus } from "lucide-react";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import type { PublicUser } from "@/lib/shared/types";
import { BrandWordmark } from "@/components/BrandWordmark";

export default function UpgradeGuestPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInviteCode(params.get("invite") || "");

    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => {
        const currentUser = data.user as PublicUser | null;
        if (!currentUser) {
          window.location.replace(appPath("/login?next=/upgrade"));
          return;
        }
        if (currentUser.role !== "guest") {
          window.location.replace(appPath("/"));
          return;
        }
        setUser(currentUser);
        setName(currentUser.name === "游客试用" ? "" : currentUser.name);
      })
      .catch(() => setError("游客记录读取失败，请重新登录。"))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/convert-guest"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: inviteCode, name, email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "账号创建失败");
      window.location.href = appPath("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "账号创建失败");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock label="正在读取试用记录..." />;
  if (!user) return <ErrorBlock message={error || "当前游客身份不可用。"} />;

  return (
    <div className="auth-page guest-upgrade-page">
      <form className="auth-card" onSubmit={submit}>
        <div>
          <div className="auth-brand">
            <img className="brand-mark" src={appPath("/brand/ranji-icon.svg")} alt="" width={36} height={36} />
            <BrandWordmark height={26} />
          </div>
          <h1>保存试用记录</h1>
          <p>创建正式账号后，当前饮食、训练、体重和训练计划会原样保留。</p>
        </div>

        <p>内测邀请码可联系下方管理员申请。已有账号？<Link href="/login">直接登录</Link>（登录已有账号不会自动合并当前游客记录）。</p>
        <SupportContact />
        <div className="upgrade-preserved-list">
          <span><CheckCircle2 size={16} /> 饮食和照片记录</span>
          <span><CheckCircle2 size={16} /> 训练和当前计划</span>
          <span><CheckCircle2 size={16} /> 身体设置与今日额度</span>
        </div>

        <label>
          <span>邀请码</span>
          <input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} required />
        </label>
        <label>
          <span>昵称</span>
          <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        </label>
        <label>
          <span>邮箱</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </label>
        <label>
          <span>密码</span>
          <input
            type="password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>

        {error ? <ErrorBlock message={error} /> : null}

        <button className="button primary full" type="submit" disabled={busy}>
          <UserPlus size={16} />
          {busy ? "保存中..." : "创建账号并保留记录"}
        </button>
        <p className="auth-link"><Link href="/">暂时继续试用</Link></p>
      </form>
    </div>
  );
}
