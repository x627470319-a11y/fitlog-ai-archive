"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ClipboardList, Dumbbell, LogOut, Settings, Shield, UserPlus } from "lucide-react";
import type { PublicUser } from "@/lib/shared/types";
import { apiPath, appBasePath, appPath } from "@/lib/shared/basePath";

const navItems = [
  { href: "/", label: "今日", icon: Activity },
  { href: "/training", label: "记录", icon: ClipboardList },
  { href: "/training/gym", label: "训练馆", icon: Dumbbell },
  { href: "/settings", label: "我的", icon: Settings }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = appBasePath && rawPathname.startsWith(appBasePath) ? rawPathname.slice(appBasePath.length) || "/" : rawPathname;
  const [user, setUser] = useState<PublicUser | null>(null);
  const isAuthPage = ["/login", "/register", "/setup", "/forgot-password", "/reset-password", "/welcome"].includes(pathname);

  useEffect(() => {
    if (isAuthPage) {
      setUser(null);
      return;
    }

    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => setUser(data.user ?? null))
      .catch(() => setUser(null));
  }, [isAuthPage, pathname]);

  async function logout() {
    await fetch(apiPath("/auth/logout"), { method: "POST" });
    window.location.href = appPath("/login");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">燃</span>
          <span>
            <strong>燃记</strong>
            <small>饮食训练助手</small>
          </span>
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
            <button type="button" onClick={logout} aria-label="退出登录">
              <LogOut size={17} />
            </button>
          </div>
        ) : null}
      </header>

      <main className="app-main">{children}</main>

      {!isAuthPage ? (
        <nav className="bottom-nav" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || (item.href !== "/training" && pathname.startsWith(`${item.href}/`));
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
