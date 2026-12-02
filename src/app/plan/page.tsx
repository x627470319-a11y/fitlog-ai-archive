"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, Dumbbell, RefreshCcw, ShieldCheck, Sparkles } from "lucide-react";
import { TrainingViews } from "@/components/TrainingViews";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock } from "@/components/StatusViews";
import { useCurrentProgram } from "@/features/programs/MyProgramToday";
import { CurrentProgramWeek } from "@/features/programs/CurrentProgramWeek";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { accountOwner, useAccountOwner } from "@/lib/client/accountOwner";
import { hasSwrCacheInitial, readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import { todayLocalDate } from "@/lib/shared/date";
import { TrainingEntry, type EntryPreset } from "@/features/training/TrainingEntry";
import { useExerciseLibrary } from "@/features/training/useExerciseLibrary";
import type { QuotaSummary, TrainingPlan, TrainingPlanDay, TrainingPlanDraft, TrainingPlanExercise } from "@/lib/shared/types";

export default function PlanPage() {
  const owner = useAccountOwner();
  return <MyPlan key={owner ?? "pending"} owner={owner} />;
}

function MyPlan({ owner }: { owner: number | null }) {
  const { mine, info, pendingProgramId, selectProgram, error, retry } = useCurrentProgram();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const exercises = useExerciseLibrary();
  const [preset, setPreset] = useState<EntryPreset | null>(null);
  const [savedDate, setSavedDate] = useState("");
  function prepareEntry(draft: TrainingPlanDraft) {
    setPreset({ owner, draft, message: `已填入 ${draft.date} 的「${draft.exercise_name}」，请确认后保存。` });
  }
  return (
    <div className="page-stack">
      <PageHeader title={info?.program.title ?? "我的训练计划"} />
      <TrainingViews active="plan" recordsDate={savedDate} />
      {error ? <div role="alert"><ErrorBlock message={error} /><button className="mini-action" onClick={retry}>重新加载计划</button></div> : null}
      {!error && mine === null ? <p className="empty-text" role="status">正在加载当前计划…</p> : null}
      {info && mine && <CurrentProgramWeek info={info} pendingProgramId={pendingProgramId} programs={mine} onSelect={selectProgram}
        exercises={exercises} onRecord={prepareEntry} />}
      <TrainingEntry exercises={exercises} preset={preset} onSaved={setSavedDate} />
      {info && <div>
        <button className="mini-action" type="button" aria-expanded={showSuggestions} onClick={() => setShowSuggestions(v => !v)}>
          {showSuggestions ? "收起备选建议" : "查看备选训练建议"}
        </button>
      </div>}
      {owner && mine !== null && (!info || showSuggestions) ? <TrainingSuggestions owner={owner} onRecord={prepareEntry} /> : null}
    </div>
  );
}

function TrainingSuggestions({ owner, onRecord }: { owner: number; onRecord: (draft: TrainingPlanDraft) => void }) {
  const [plan, setPlan] = useState<TrainingPlan | null>(() => readSwrCacheInitial<TrainingPlan | null>(`training:plan:${owner}`, null));
  const [quota, setQuota] = useState<QuotaSummary | null>(() => readSwrCacheInitial<QuotaSummary | null>(`food:quota:${owner}`, null));
  const [loading, setLoading] = useState(() => !hasSwrCacheInitial(`training:plan:${owner}`));
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadPlan();
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      fetch(apiPath("/quota"))
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => { if (data?.user_id === owner && owner === accountOwner()) setQuota(data.quota); })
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
    const cachedPlan = readSwrCache<TrainingPlan>(`training:plan:${owner}`);
    const cachedQuota = readSwrCache<QuotaSummary>(`food:quota:${owner}`);
    if (cachedPlan) {
      setPlan(cachedPlan);
      setLoading(false);
    } else {
      setLoading(true);
    }
    if (cachedQuota) setQuota(cachedQuota);
    setError("");

    try {
      const response = await fetch(apiPath("/training/plan"));
      if (response.status === 401) {
        window.location.href = appPath("/login?next=/plan");
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "训练计划生成失败");
      if (data.user_id !== owner || owner !== accountOwner()) return;
      setPlan(data.plan);
      setQuota(data.quota ?? null);
      writeSwrCache(`training:plan:${owner}`, data.plan);
      if (data.quota) writeSwrCache(`food:quota:${owner}`, data.quota);
      setMessage(data.refreshed_due_to_settings_change ? "检测到目标、训练天数或伤病限制已变化，已按最新资料刷新本地规则计划。" : "");
    } catch (loadError) {
      if (!cachedPlan) {
        setError(loadError instanceof Error ? loadError.message : "训练计划生成失败");
      }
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
      if (data.user_id !== owner || owner !== accountOwner()) return;
      setPlan(data.plan);
      setQuota(data.quota ?? null);
      writeSwrCache(`training:plan:${owner}`, data.plan);
      if (data.quota) writeSwrCache(`food:quota:${owner}`, data.quota);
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

    onRecord(draft);
  }

  return (
    <>
      {loading ? (
        <section className="panel">
          <p className="empty-text">正在生成训练计划...</p>
        </section>
      ) : null}

      {error ? <ErrorBlock message={error} /> : null}
      {message ? <div className="inline-message">{message}</div> : null}

      {plan ? (
        <>
          <section className="plan-hero is-compact" data-testid="plan-hero-card">
            <div className="plan-hero-top">
              <div>
                <span className="plan-eyebrow">{sourceLabel(plan)} · {plan.goal} · {plan.experience}</span>
                <h2>{plan.title || `${plan.goal} · 每周 ${plan.training_days_per_week} 天`}</h2>
                <p>{plan.summary}</p>
                {quota?.plan === "guest" ? <p className="estimate-note plan-quota-live">今日 AI 试用剩余 {quota.remaining_today}/{quota.daily_quota} 次</p> : null}
              </div>
              <button className="button secondary small-btn" type="button" onClick={regeneratePlan} disabled={generating}>
                {generating ? <RefreshCcw size={14} /> : <Sparkles size={14} />}
                {generating ? "生成中..." : "重新生成"}
              </button>
            </div>
            <div className="plan-hero-mini-stats">
              <span>目标：<b>{plan.goal}</b></span>
              <span>经验：<b>{plan.experience}</b></span>
              <span>活动：<b>{plan.activity_level}</b></span>
              <span className="ds-nowrap">近7天：<b>{plan.recent_training_count}天</b></span>
            </div>
          </section>

          <div className="plan-day-grid is-collapsible-days">
            {plan.days.map((day, idx) => (
              <details className="panel plan-day-card compact-day-fold" key={day.day_index} open={idx === 0} data-testid={`plan-day-${day.day_index}`}>
                <summary className="plan-day-summary">
                  <div className="plan-day-summary-left">
                    <CalendarDays size={16} />
                    <div>
                      <h2>{day.day_label} · {day.focus}</h2>
                      <p className="ds-balance">{day.exercises.length} 个动作 · <span className="ds-nowrap">约 {day.duration_minutes} 分钟</span> · <span className="ds-nowrap">{day.intensity}</span></p>
                    </div>
                  </div>
                  <span className="plan-day-fold-hint">展开/收起 ▾</span>
                </summary>

                <div className="plan-day-fold-body">
                  <div className="tag-row">
                    {day.muscle_groups.map((muscle) => (
                      <span key={muscle}>{muscle}</span>
                    ))}
                  </div>

                  <div className="plan-exercise-list is-compact-rows">
                    {day.exercises.map((exercise) => (
                      <div className="plan-exercise-row is-single-line" key={`${day.day_index}-${exercise.name}`}>
                        <div className="plan-exercise-inline-info">
                          <strong>{exercise.name}</strong>
                          <span className="plan-ex-dose-inline">
                            {exercise.equipment} · {exercise.sets} 组 × {exercise.reps_label}
                          </span>
                        </div>
                        <button className="mini-action primary is-compact-btn" type="button" onClick={() => applyExercise(day, exercise)}>
                          <Dumbbell size={14} />
                          记录
                        </button>
                      </div>
                    ))}
                  </div>

                  {day.tips.length ? (
                    <div className="plan-tip-list is-compact">
                      {Array.from(new Set([day.cardio, ...day.tips].filter(Boolean))).map((tip) => (
                        <p key={tip}>
                          <ShieldCheck size={14} />
                          {tip}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </details>
            ))}
          </div>

          <details className="panel dashboard-details compact-fold" data-testid="plan-watchouts-fold">
            <summary>
              <span><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 5 }} />训练安全与恢复注意事项</span>
              <small>点击展开</small>
            </summary>
            <div className="dashboard-details-body">
              <div className="plan-watchouts">
                {plan.watchouts.map((watchout) => (
                  <p key={watchout}>{watchout}</p>
                ))}
              </div>
            </div>
          </details>
        </>
      ) : null}
    </>
  );
}

function sourceLabel(plan: TrainingPlan) {
  if (plan.generated_by === "ai" && !plan.used_fallback) return "AI 生成";
  if (plan.used_fallback) return "本地规则兜底";
  return "规则生成";
}
