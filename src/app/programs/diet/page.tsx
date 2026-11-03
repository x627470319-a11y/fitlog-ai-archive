"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import type { CoachPublic, ProgramSummary } from "@/lib/shared/programs";
import { ADJUSTMENT_RULES, DIET_SOURCES, FOOD_PRINCIPLES, NUTRITION_DISCLAIMER, SAMPLE_DAY } from "@/lib/shared/coachNutrition";
import { CoachAvatar, api } from "@/features/programs/ui";
import { DietPlanner } from "@/features/programs/NutritionPanels";

const DIET_COACH_SLUG = "coach-a";

/** 燃记教练 饮食计划 — static content from the coach's whiteboards, personalised by the user's weight. */
export default function CoachDietPage() {
  const [coach, setCoach] = useState<CoachPublic | null | undefined>(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ programs: ProgramSummary[]; coaches: CoachPublic[] }>("/programs")
      .then((d) => setCoach(d.coaches.find((c) => c.slug === DIET_COACH_SLUG && d.programs.some((p) => p.coach?.id === c.id)) ?? null))
      .catch((e) => setError(e instanceof Error ? e.message : "加载失败"));
  }, []);
  if (error) return <div className="pg-page"><ErrorBlock message={error} /></div>;
  if (coach === undefined) return <LoadingBlock label="正在加载饮食计划…" />;
  if (!coach) return <div className="pg-page"><div className="pg-card pg-empty">这份饮食计划暂未开放。</div><Link className="pg-btn ghost" href="/programs">返回燃记教练计划</Link></div>;
  return <div className="pg-page" data-testid="diet-plan">
    <div className="pg-row"><Link className="pg-icon-btn" href="/programs" aria-label="返回燃记教练计划"><ArrowLeft size={16} /></Link>
      <span className="pg-eyebrow">发现 · 燃记教练计划</span><span className="pg-spacer" /><span className="pg-badge-test">内测</span></div>
    <div className="pg-detail-cols">
      <div className="pg-section">
        <section className="pg-card tone-block pg-hero">
          <div className="pg-coach" style={{ padding: 0 }}>
            <CoachAvatar coach={coach} size={38} />
            <div><strong style={{ fontSize: "var(--fs-sub)" }}>{coach.display_name}</strong><small style={{ color: "inherit", opacity: .7 }}>{coach.title}</small></div>
          </div>
          <h1>饮食计划</h1>
          <p>按体重给碳水、蛋白、脂肪一个起始量，吃 7–10 天看变化，主要调碳水。</p>
          <div className="pg-tags"><span className="pg-tag">饮食</span><span className="pg-tag">按体重计算</span><span className="pg-tag ghost">增肌 · 减脂通用</span></div>
        </section>
        <DietPlanner />
      </div>
      <div className="pg-section">
        <section className="pg-section"><h2>怎么调整</h2>
          <div className="pg-card"><ul className="pg-list" data-testid="diet-rules">{ADJUSTMENT_RULES.map((r) => <li key={r}>{r}</li>)}</ul></div>
        </section>
        <section className="pg-section"><h2>{SAMPLE_DAY.title}</h2>
          <div className="pg-card">
            <div className="pg-meals">{SAMPLE_DAY.meals.map((m) => <div key={m.name}><b>{m.name}</b><span>{m.items}</span></div>)}</div>
            <p className="pg-muted" style={{ fontSize: "var(--fs-cap)", margin: 0 }}>{SAMPLE_DAY.note}</p>
          </div>
        </section>
        <section className="pg-section"><h2>吃什么</h2>
          <div className="pg-card"><ul className="pg-list">{FOOD_PRINCIPLES.map((r) => <li key={r}>{r}</li>)}</ul></div>
        </section>
        <section className="pg-section"><h2>来源与授权</h2>
          <div className="pg-card" data-testid="attribution">
            <p style={{ opacity: 1 }}>燃记教练 授权内容，燃记整理。起始量用的是燃记教练「增肌减脂饮食」白板上的表。</p>
            <p className="pg-muted">{NUTRITION_DISCLAIMER}</p>
            <ul className="pg-list pg-muted">{DIET_SOURCES.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </section>
      </div>
    </div>
  </div>;
}
