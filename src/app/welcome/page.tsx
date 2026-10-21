import { GuestStartButton } from "@/components/GuestStartButton";
import Link from "next/link";
import { Camera, Dumbbell, Flame, ShieldCheck, Sparkles, Target } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import { BrandWordmark } from "@/components/BrandWordmark";

const featureItems = [
  {
    icon: Camera,
    title: "拍照后还能改",
    text: "AI 先估算食物和营养，最终以你修正后的重量和数值入账。"
  },
  {
    icon: Flame,
    title: "看懂今天还差多少",
    text: "结合身体资料、日常活动与训练记录，给出热量范围和蛋白缺口。"
  },
  {
    icon: Dumbbell,
    title: "饮食训练放在一起",
    text: "记录训练、查看动作库，并按目标获得可执行的当前训练计划。"
  }
];

export default function WelcomePage() {
  return (
    <div className="welcome-page">
      <section
        className="welcome-hero"
        style={{ backgroundImage: `url(${assetPath("/food-media/meals/light-chicken-rice.webp")})` }}
      >
        <div className="welcome-hero-content">
          <span className="welcome-kicker"><Sparkles size={16} /> 内测开放中</span>
          <h1 className="welcome-wordmark"><BrandWordmark variant="display" height={64} label={null} /><span className="sr-only">燃记 AI · FitLog</span></h1>
          <p>拍照记录饮食，结合训练和身体目标，快速看懂今天还该怎么吃、怎么练。</p>
          <div className="welcome-actions">
            <GuestStartButton className="button primary">先试用，不用注册</GuestStartButton>
            <Link className="button welcome-secondary" href="/register">使用邀请码创建账号</Link>
          </div>
          <small>饮食识别和热量消耗均为估算值，可手动修正；游客每天可体验 2 次 AI 功能。</small>
        </div>
      </section>

      <section className="welcome-band" aria-label="产品能力">
        <div className="welcome-section-head">
          <span><Target size={18} /> 围绕你的目标</span>
          <h2>不是只记数字，而是告诉你下一步做什么</h2>
        </div>
        <div className="welcome-feature-grid">
          {featureItems.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title}>
                <span className="welcome-feature-icon"><Icon size={21} /></span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            );
          })}
        </div>
        <div className="welcome-trust">
          <ShieldCheck size={19} />
          <span>账号数据相互隔离，平台 API Key 仅在服务器端使用，不会发送到浏览器。</span>
          <Link href="/login">已有账号，去登录</Link>
        </div>
      </section>
    </div>
  );
}
