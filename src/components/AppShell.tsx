"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CalendarDays, Dumbbell, LogOut, Settings, Shield, UserPlus, Utensils } from "lucide-react";
import type { PublicUser } from "@/lib/shared/types";
import { apiPath, appBasePath, appPath } from "@/lib/shared/basePath";
import { syncThemeWithServer } from "@/lib/client/themeClient";
import { BrandWordmark } from "@/components/BrandWordmark";
import { ViewportWatcher } from "@/components/ViewportWatcher";

const navItems: Array<{ href: string; label: string; icon: typeof Activity; also?: string[] }> = [
  { href: "/", label: "首页", icon: Activity },
  // QA2 #18: library pages belong to their section so the nav always shows where you are.
  { href: "/food", label: "饮食", icon: Utensils, also: ["/foods"] },
  { href: "/training", label: "训练", icon: Dumbbell, also: ["/exercises"] },
  { href: "/plan", label: "计划", icon: CalendarDays },
  { href: "/settings", label: "我的", icon: Settings }
];

let themeSyncedFor: number | null = null;

export function AppShell({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = appBasePath && rawPathname.startsWith(appBasePath) ? rawPathname.slice(appBasePath.length) || "/" : rawPathname;
  const [user, setUser] = useState<PublicUser | null>(null);
  const [confirmGuestLogout, setConfirmGuestLogout] = useState(false);
  const isAuthPage = ["/login", "/register", "/setup", "/forgot-password", "/reset-password", "/welcome"].includes(pathname);

  useEffect(() => {
    if (isAuthPage) {
      setUser(null);
      return;
    }

    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => {
        setUser(data.user ?? null);
        if (data.user && themeSyncedFor !== data.user.id) {
          themeSyncedFor = data.user.id;
          syncThemeWithServer().catch(() => null);
        }
      })
      .catch(() => setUser(null));
  }, [isAuthPage, pathname]);

  function requestLogout() {
    // QA2 #19: a guest's data is only reachable from this browser; warn before leaving.
    if (user?.role === "guest") setConfirmGuestLogout(true);
    else void logout();
  }

  async function logout() {
    await fetch(apiPath("/auth/logout"), { method: "POST" });
    window.location.href = appPath("/login");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="燃记 FitLog 首页">
          <img className="brand-mark" src={appPath("/brand/ranji-icon.svg")} alt="" width={36} height={36} />
          <BrandWordmark height={22} label={null} />
        </Link>
        {!isAuthPage && user ? (
          <div className="topbar-user">
            <span>{user.name || user.email}</span>
            {user.role === "guest" ? (
              <Link className="topbar-guest-upgrade" href="/upgrade" aria-label="保存试用记录">
                <UserPlus size={16} />
                <b>保存记录</b>
              </Link>
            ) : null}
            {user.role === "admin" ? (
              <Link href="/admin" aria-label="管理员后台" title="管理员后台">
                <Shield size={17} />
              </Link>
            ) : null}
            <button type="button" onClick={requestLogout} aria-label="退出登录">
              <LogOut size={17} />
            </button>
          </div>
        ) : null}
      </header>

      <main className="app-main">{children}</main>
      <ViewportWatcher />

      {confirmGuestLogout ? (
        <div className="guest-logout-overlay" role="dialog" aria-modal="true" aria-labelledby="guest-logout-title">
          <button className="guest-logout-backdrop" type="button" aria-label="关闭提示" tabIndex={-1} onClick={() => setConfirmGuestLogout(false)} />
          <div className="guest-logout-card">
            <h2 id="guest-logout-title">退出试用账号？</h2>
            <p>试用记录只保存在这台设备的浏览器里。退出后在本机点「先试用」还能找回；清除浏览器数据或换设备后就找不回了。</p>
            <div className="guest-logout-actions">
              <Link className="button primary" href="/upgrade" onClick={() => setConfirmGuestLogout(false)}>先保存记录</Link>
              <button className="button secondary" type="button" onClick={() => void logout()}>仍然退出</button>
              <button className="button ghost" type="button" onClick={() => setConfirmGuestLogout(false)}>取消</button>
            </div>
          </div>
        </div>
      ) : null}

      {!isAuthPage ? (
        <nav className="bottom-nav" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : [item.href, ...(item.also ?? [])].some((href) => pathname === href || pathname.startsWith(`${href}/`));
            return (
              <Link key={item.href} className={active ? "nav-item active" : "nav-item"} href={item.href} aria-current={active ? "page" : undefined}>
                <Icon aria-hidden="true" size={20} strokeWidth={2.2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
