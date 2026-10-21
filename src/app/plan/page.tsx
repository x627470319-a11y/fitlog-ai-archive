"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarDays, Dumbbell, RefreshCcw, ShieldCheck, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock } from "@/components/StatusViews";
import { MyProgramToday } from "@/features/programs/MyProgramToday";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { todayLocalDate } from "@/lib/shared/date";
import { trainingPlanDraftStorageKey } from "@/lib/shared/trainingPlan";
import type { QuotaSummary, TrainingPlan, TrainingPlanDay, TrainingPlanDraft, TrainingPlanExercise } from "@/lib/shared/types";

export default function PlanPage() {
  const router = useRouter();
  const [plan, setPlan] = useState<TrainingPlan | null>(null);
  const [quota, setQuota] = useState<QuotaSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadPlan();
  }, []);

  useEffect(() => {
    // Keep the quota live: refresh when the tab comes back or the page is restored from history.
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      fetch(apiPath("/quota"))
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => { if (data?.quota) setQuota(data.quota); })
        .catch(() => null);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  async function loadPlan() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(apiPath("/training/plan"));
      if (response.status === 401) {
        window.location.href = appPath("/login?next=/plan");
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "训练计划生成失败");
      setPlan(data.plan);
      setQuota(data.quota ?? null);
      setMessage(data.refreshed_due_to_settings_change ? "检测到目标、训练天数或伤病限制已变化，已按最新资料刷新本地规则计划。" : "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "训练计划生成失败");
    } finally {
      setLoading(false);
    }
  }

  async function regeneratePlan() {
    setGenerating(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/training/plan"), { method: "POST" });
      if (response.status === 401) {
        window.location.href = appPath("/login?next=/plan");
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "训练计划生成失败");
      setPlan(data.plan);
      setQuota(data.quota ?? null);
      setMessage(data.notice ?? (data.plan?.used_fallback ? "AI 暂不可用，已使用本地规则生成训练计划。" : "智能训练计划已更新。"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "训练计划生成失败");
    } finally {
      setGenerating(false);
    }
  }

  function applyExercise(day: TrainingPlanDay, exercise: TrainingPlanExercise) {
    const draft: TrainingPlanDraft = {
      date: todayLocalDate(),
      training_type: exercise.training_type,
      muscle_group: exercise.muscle_group,
      exercise_name: exercise.name,
      sets: exercise.sets,
      reps: exercise.reps,
      weight_kg: 0,
      duration_minutes: exercise.duration_minutes,
      note: `来自智能训练计划：${day.day_label}「${day.focus}」。${exercise.note}`
    };

    localStorage.setItem(trainingPlanDraftStorageKey, JSON.stringify(draft));
    router.push("/training?from=plan");
  }

  return (
    <div className="page-stack">
      <PageHeader title="智能训练计划" description="根据目标、训练经验和动作库生成一周训练安排" />

      {/* 名师计划（内测）：只对内测名单显示，加入过计划才出现 */}
      <MyProgramToday variant="plan" />

      {loading ? (
        <section className="panel">
          <p className="empty-text">正在生成训练计划...</p>
        </section>
      ) : null}

      {error ? <ErrorBlock message={error} /> : null}
      {message ? <div className="inline-message">{message}</div> : null}

      {plan ? (
        <>
          <section className="plan-hero">
            <div>
              <span className="plan-eyebrow">{sourceLabel(plan)}</span>
              <h2>{plan.title || `${plan.goal} · 每周 ${plan.training_days_per_week} 天`}</h2>
              <p>{plan.summary}</p>
              <p className="estimate-note">
                模型：{plan.model || "local-rules"} · 生成时间：{formatDateTime(plan.updated_at || plan.generated_at)}
              </p>
              {/* QA #29: live quota on its own line (it used to read like part of the generation stamp). */}
              {quota?.plan === "guest" ? <p className="estimate-note plan-quota-live">今日 AI 试用剩余 {quota.remaining_today}/{quota.daily_quota} 次</p> : null}
            </div>
            <button className="button secondary" type="button" onClick={regeneratePlan} disabled={generating}>
              {generating ? <RefreshCcw size={16} /> : <Sparkles size={16} />}
              {generating ? "生成中..." : "重新生成"}
            </button>
          </section>

          <section className="metric-grid">
            <div className="metric-card tone-green">
              <span>目标</span>
              <strong>{plan.goal}</strong>
            </div>
            <div className="metric-card tone-orange">
              <span>经验</span>
              <strong>{plan.experience}</strong>
            </div>
            <div className="metric-card">
              <span>活动水平</span>
              <strong>{plan.activity_level}</strong>
            </div>
            <div className="metric-card">
              <span>近 7 天</span>
              <strong>{plan.recent_training_count}<small>天</small></strong>
            </div>
          </section>

          <div className="plan-day-grid">
            {plan.days.map((day) => (
              <article className="panel plan-day-card" key={day.day_index}>
                <div className="section-head">
                  <div>
                    <h2>{day.day_label} · {day.focus}</h2>
                    <p>{day.intensity} · 预计 {day.duration_minutes} 分钟</p>
                  </div>
                  <CalendarDays size={22} />
                </div>

                <div className="tag-row">
                  {day.muscle_groups.map((muscle) => (
                    <span key={muscle}>{muscle}</span>
                  ))}
                </div>

                <div className="plan-exercise-list">
                  {day.exercises.map((exercise) => (
                    <div className="plan-exercise-row" key={`${day.day_index}-${exercise.name}`}>
                      <div>
                        <strong>{exercise.name}</strong>
                        <span>
                          {exercise.equipment} · {exercise.sets} 组 × {exercise.reps_label}
                        </span>
                        <small>{exercise.note}</small>
                      </div>
                      <button className="mini-action primary" type="button" onClick={() => applyExercise(day, exercise)}>
                        <Dumbbell size={14} />
                        记录
                      </button>
                    </div>
                  ))}
                </div>

                <div className="plan-tip-list">
                  {day.tips.map((tip) => (
                    <p key={tip}>
                      <ShieldCheck size={15} />
                      {tip}
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <section className="panel">
            <div className="section-head">
              <div>
                <h2>注意事项</h2>
                <p>计划只是建议，训练时以身体反馈为准；如有疼痛或伤病，优先停止并调整动作。</p>
              </div>
              <AlertTriangle size={22} />
            </div>
            <div className="plan-watchouts">
              {plan.watchouts.map((watchout) => (
                <p key={watchout}>{watchout}</p>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function sourceLabel(plan: TrainingPlan) {
  if (plan.generated_by === "ai" && !plan.used_fallback) return "AI 增强当前计划";
  if (plan.used_fallback) return "本地规则兜底计划";
  return "本地规则当前计划";
}

function formatDateTime(value?: string) {
  if (!value) return "刚刚";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
