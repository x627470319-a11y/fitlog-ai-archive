import Link from "next/link";
import { GuestStartButton } from "@/components/GuestStartButton";
import { BrandWordmark } from "@/components/BrandWordmark";

/**
 * 欢迎页「燃烧环」：深色一屏，左上字标，双层热量 / 蛋白进度环（示意），标语 + 先试用 + 登录 / 邀请码注册。
 * 环为纯 SVG/CSS，无背景图；入场填充动画在 prefers-reduced-motion 下关闭。
 */
export default function WelcomePage() {
  return (
    <div className="welcome-page">
      <div className="welcome-glow" aria-hidden="true" />

      <header className="welcome-top">
        <BrandWordmark variant="display" height={26} label="燃记 FitLog" />
      </header>

      <div className="welcome-ring" aria-hidden="true">
        <svg viewBox="0 0 300 300" focusable="false">
          <defs>
            <linearGradient id="welcome-ring-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFB27A" />
              <stop offset="1" stopColor="#FF5A1F" />
            </linearGradient>
          </defs>
          <circle className="welcome-ring-track" cx="150" cy="150" r="128" strokeWidth="14" />
          <circle className="welcome-ring-arc welcome-ring-kcal" cx="150" cy="150" r="128" strokeWidth="14" pathLength={100} stroke="url(#welcome-ring-grad)" />
          <circle className="welcome-ring-track" cx="150" cy="150" r="100" strokeWidth="8" />
          <circle className="welcome-ring-arc welcome-ring-protein" cx="150" cy="150" r="100" strokeWidth="8" pathLength={100} />
        </svg>
        <div className="welcome-ring-center">
          <b>1,708</b>
          <span>kcal · 今日目标</span>
        </div>
      </div>

      <div className="welcome-spacer" />

      <section className="welcome-copy">
        <h1>
          吃与练，
          <br />
          一个<em>环</em>就清楚。
        </h1>
        <p className="welcome-sub">拍照记饮食，AI 告诉你下一步。</p>
        <div className="welcome-cta">
          <GuestStartButton className="welcome-primary">先试用</GuestStartButton>
          <nav className="welcome-links" aria-label="账号">
            <Link href="/login">登录</Link>
            <i aria-hidden="true">·</i>
            <Link href="/register">邀请码注册</Link>
          </nav>
        </div>
        <p className="welcome-fine">数值为估算，可修正 · 游客每日 2 次 AI</p>
      </section>
    </div>
  );
}
