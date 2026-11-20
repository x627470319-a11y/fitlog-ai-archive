"use client";
import { OfflineBanner } from "@/components/OfflineRuntime";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CalendarDays, Dumbbell, LogOut, Settings, Shield, UserPlus, Utensils } from "lucide-react";
import type { PublicUser } from "@/lib/shared/types";
import { apiPath, appBasePath, appPath } from "@/lib/shared/basePath";
import { syncThemeWithServer } from "@/lib/client/themeClient";
import { BrandWordmark } from "@/components/BrandWordmark";
import { ViewportWatcher } from "@/components/ViewportWatcher";
import { useBackToClose } from "@/lib/client/sheetHistory";
import { clearAllSwrCache, markSwrHydrated, readSwrCache, writeSwrCache } from "@/lib/client/swrCache";

const navItems: Array<{ href: string; label: string; icon: typeof Activity; also?: string[] }> = [
  { href: "/", label: "首页", icon: Activity },
  // QA2 #18: library pages belong to their section so the nav always shows where you are.
  { href: "/food", label: "饮食", icon: Utensils, also: ["/foods"] },
  { href: "/training/gym", label: "训练", icon: Dumbbell, also: ["/exercises"] },
  { href: "/plan", label: "计划", icon: CalendarDays, also: ["/programs", "/training$"] },
  { href: "/settings", label: "我的", icon: Settings }
];

let themeSyncedFor: number | null = null;

export function AppShell({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = appBasePath && rawPathname.startsWith(appBasePath) ? rawPathname.slice(appBasePath.length) || "/" : rawPathname;
  // Real bottom-nav height (font scaling, safe-area, wrapped labels) -> --nav-real, so page bottom padding always clears it.
  const navRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = navRef.current;
    const root = document.documentElement;
    if (!el || typeof ResizeObserver === "undefined") return;
    const apply = () => root.style.setProperty("--nav-real", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--nav-real");
    };
  }, [pathname]);
  const [user, setUser] = useState<PublicUser | null>(null);
  // Mobile #19: every logout asks first (guests get the "your data stays on this device" warning).
  const [confirmLogout, setConfirmLogout] = useState(false);
  useBackToClose(confirmLogout, () => setConfirmLogout(false));
  const isAuthPage = ["/login", "/register", "/setup", "/forgot-password", "/reset-password", "/welcome", "/onboarding"].includes(pathname);

  useEffect(() => {
    markSwrHydrated();
  }, []);

  useEffect(() => {
    if (isAuthPage) {
      setUser(null);
      return;
    }

    const cachedUser = readSwrCache<PublicUser>("auth:me");
    if (cachedUser) {
      setUser(cachedUser);
    }

    fetch(apiPath("/auth/me"))
      .then((response) => response.json())
      .then((data) => {
        const nextUser = (data.user ?? null) as PublicUser | null;
        setUser(nextUser);
        if (nextUser) {
          writeSwrCache("auth:me", nextUser);
          if (themeSyncedFor !== nextUser.id) {
            themeSyncedFor = nextUser.id;
            syncThemeWithServer().catch(() => null);
          }
        } else {
          clearAllSwrCache();
        }
      })
      .catch(() => {
        if (!cachedUser) setUser(null);
      });
  }, [isAuthPage]);

  function requestLogout() {
    setConfirmLogout(true);
  }
  useEffect(() => {
    // 「我的」页底部的退出按钮走同一个确认框。
    const open = () => setConfirmLogout(true);
    window.addEventListener("fitlog:logout-request", open);
    return () => window.removeEventListener("fitlog:logout-request", open);
  }, []);

  // Mobile #10: on phones the top bar slides away while scrolling down and comes back on the
  // way up, so sticky search bars / action bars get its 56px back (WeChat webviews are ~560px).
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(max-width: 1023px)");
    let lastY = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (!media.matches || y < 72) delete root.dataset.topbar;
        else if (y > lastY + 6) root.dataset.topbar = "hidden";
        else if (y < lastY - 6) delete root.dataset.topbar;
        lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      delete root.dataset.topbar;
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    delete root.dataset.topbar;
    // Mobile #10: WeChat shows document.title in its own bar; name the page there instead of a second logo bar.
    if (!root.dataset.wx) return;
    const timer = window.setTimeout(() => {
      const heading = document.querySelector("main h1")?.textContent?.trim();
      if (heading) document.title = `${heading} · 燃记`;
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  useEffect(() => {
    // Sticky search / filter bars sit right under the top bar; expose its real height.
    const bar = document.querySelector<HTMLElement>(".topbar");
    if (!bar || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--topbar-h", `${bar.offsetHeight}px`));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  async function logout() {
    clearAllSwrCache();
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
              <Link href="/admin" className="topbar-admin" aria-label="管理员后台" title="管理员后台" data-testid="topbar-admin">
                <Shield size={14} aria-hidden /> 后台
              </Link>
            ) : null}
            {pathname !== "/settings" && (
              <button type="button" onClick={requestLogout} aria-label="退出登录">
                <LogOut size={16} />
              </button>
            )}
          </div>
        ) : null}
      </header>
      <OfflineBanner />

      <main className="app-main">{children}</main>

      {confirmLogout && user?.role === "guest" ? (
        <div className="guest-logout-overlay" role="dialog" aria-modal="true" aria-labelledby="guest-logout-title">
          <button className="guest-logout-backdrop" type="button" aria-label="关闭提示" tabIndex={-1} onClick={() => setConfirmLogout(false)} />
          <div className="guest-logout-card">
            <h2 id="guest-logout-title">退出试用账号？</h2>
            <p>试用记录只保存在这台设备的浏览器里。退出后在本机点「先试用」还能找回；清除浏览器数据或换设备后就找不回了。</p>
            <div className="guest-logout-actions">
              <Link className="button primary" href="/upgrade" onClick={() => setConfirmLogout(false)}>先保存记录</Link>
              <button className="button secondary" type="button" onClick={() => void logout()}>仍然退出</button>
              <button className="button ghost" type="button" onClick={() => setConfirmLogout(false)}>取消</button>
            </div>
          </div>
        </div>
      ) : confirmLogout ? (
        <div className="guest-logout-overlay" role="dialog" aria-modal="true" aria-labelledby="logout-title" data-testid="logout-confirm">
          <button className="guest-logout-backdrop" type="button" aria-label="关闭提示" tabIndex={-1} onClick={() => setConfirmLogout(false)} />
          <div className="guest-logout-card">
            <h2 id="logout-title">退出登录？</h2>
            <p>退出后需要重新输入邮箱和密码才能登录{user?.email ? `（${user.email}）` : ""}。</p>
            <div className="guest-logout-actions">
              <button className="button primary" type="button" onClick={() => setConfirmLogout(false)}>取消</button>
              <button className="button secondary" type="button" onClick={() => void logout()}>退出登录</button>
            </div>
          </div>
        </div>
      ) : null}
      <ViewportWatcher />

      {!isAuthPage ? (
        <nav ref={navRef} className="bottom-nav" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : [item.href, ...(item.also ?? [])].some((href) => href.endsWith("$") ? pathname === href.slice(0, -1) : pathname === href || pathname.startsWith(`${href}/`));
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
