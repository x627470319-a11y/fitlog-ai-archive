"use client";

import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { Beef, ClipboardCheck, Dumbbell, Flame, Gauge, ListChecks, Plus, Sparkles, Target, Utensils } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { WorkoutReminderTrigger } from "@/components/WorkoutReminder";
import { ErrorBlock } from "@/components/StatusViews";
import { MiniBarChart, MiniLineChart } from "@/components/TrendChart";
import { apiPath, appPath } from "@/lib/shared/basePath";
import type { CoachAdvice, DashboardData, QuotaSummary } from "@/lib/shared/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [advice, setAdvice] = useState<CoachAdvice | null>(null);
  const [adviceBusy, setAdviceBusy] = useState(false);
  const [adviceError, setAdviceError] = useState("");
  const [error, setError] = useState("");
  const [showHomeGuide, setShowHomeGuide] = useState(true);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("fitlog_home_guide_dismissed_v1") === "1") {
        setShowHomeGuide(false);
      }
    } catch { /* ignore */ }
  }, []);

  function dismissHomeGuide() {
    setShowHomeGuide(false);
    try {
      window.localStorage.setItem("fitlog_home_guide_dismissed_v1", "1");
    } catch { /* ignore */ }
  }

  function toggleHomeGuide() {
    setShowHomeGuide((prev) => {
      const next = !prev;
      try {
        if (next) window.localStorage.removeItem("fitlog_home_guide_dismissed_v1");
        else window.localStorage.setItem("fitlog_home_guide_dismissed_v1", "1");
      } catch { /* ignore */ }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    fetch(apiPath("/dashboard"))
      .then((response) => {
        if (response.status === 401) {
          window.location.assign(appPath("/login?next=/"));
          throw new Error("请重新登录");
        }
        if (!response.ok) throw new Error("Dashboard 加载失败");
        return response.json();
      })
      .then((nextData: DashboardData) => {
        if (active) setData(nextData);
      })
      .catch((fetchError: Error) => {
        if (active) setError(fetchError.message);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) return <ErrorBlock message={error} />;
  // QA #20: skeleton in the shape of the dashboard instead of 「正在读取本地记录…」 (data comes from the server).
  if (!data) return <HomeSkeleton />;

  const caloriePercent = Math.min(100, Math.round((data.today.calories / data.settings.target_calories) * 100));
  const proteinPercent = Math.min(100, Math.round((data.today.protein / data.settings.target_protein) * 100));
  const calorieBalance = Math.round(data.energy_balance.calorie_balance);
  const assessmentComplete = data.energy_balance.assessment_status === "complete";
  const balanceRange = describeBalanceRange(
    Math.round(data.energy_balance.calorie_balance_low),
    Math.round(data.energy_balance.calorie_balance_high)
  );
  const targetSurplus = 250;
  const remainingCalories = Math.round(data.settings.target_calories - data.today.calories);
  const remainingProtein = Math.max(0, Math.round(data.energy_balance.protein_gap));
  const calorieNeedLabel = remainingCalorieLabel(remainingCalories);
  const balanceLabel =
    !assessmentComplete
      ? "记录完整后评估"
      : data.settings.goal === "增肌"
      ? calorieBalance >= targetSurplus
        ? "增肌盈余"
        : "增肌还差"
      : calorieBalance <= 0
        ? "今日缺口"
        : "热量盈余";
  const balanceIsGood =
    assessmentComplete && data.settings.goal === "增肌"
      ? calorieBalance >= 0
      : data.settings.goal === "减脂"
        ? assessmentComplete && calorieBalance <= 0
        : assessmentComplete && Math.abs(calorieBalance) <= 200;
  const displayedAdvice = advice ?? data.instant_advice;
  const mealProgress = data.today.meals ?? [];
  const loggedMealCount = mealProgress.filter((meal) => meal.logged).length;
  const nextMeal = mealProgress.find((meal) => !meal.logged && meal.meal_type !== "加餐") ?? mealProgress.find((meal) => !meal.logged) ?? null;
  const actionSummary = buildActionSummary({
    goal: data.settings.goal,
    calorieBalance,
    remainingCalories,
    remainingProtein,
    trainingCount: data.today.training_count,
    targetSurplus,
    assessmentComplete,
    loggedMainMeals: data.energy_balance.logged_main_meals,
    calorieBalanceLow: Math.round(data.energy_balance.calorie_balance_low),
    calorieBalanceHigh: Math.round(data.energy_balance.calorie_balance_high)
  });
  const todayChecklist = buildTodayChecklist({
    goal: data.settings.goal,
    nextMealName: nextMeal?.meal_type ?? "下一餐",
    remainingProtein,
    remainingCalories,
    calorieBalance,
    calorieDeficit: Math.round(data.energy_balance.calorie_deficit),
    trainingCount: data.today.training_count,
    trainingDaysPerWeek: data.settings.training_days_per_week,
    assessmentComplete
  });
  const actionStatusLabel = actionSummary.tone === "alert" ? "需要调整" : actionSummary.tone === "good" ? "方向正确" : "继续观察";

  async function loadAdvice() {
    setAdviceBusy(true);
    setAdviceError("");
    try {
      const response = await fetch(apiPath("/coach/advice"));
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign(appPath("/login?next=/"));
        throw new Error("请重新登录");
      }
      if (!response.ok) throw new Error(result.error || "生成建议失败");
      setAdvice(result.advice);
      if (result.quota) {
        setData((current) => (current ? { ...current, quota: result.quota as QuotaSummary } : current));
      }
    } catch (loadError) {
      setAdviceError(loadError instanceof Error ? loadError.message : "生成建议失败");
    } finally {
      setAdviceBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="今天该做什么"
        description="先看结论，再决定下一餐和训练"
        action={
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <WorkoutReminderTrigger />
            <button
              type="button"
              data-testid="home-guide-reopen"
              onClick={toggleHomeGuide}
              style={{ padding: "6px 10px", borderRadius: "999px", border: "1px solid rgba(255, 106, 26, 0.45)", background: showHomeGuide ? "rgba(255, 106, 26, 0.14)" : "var(--surface-muted, #f4f6f9)", color: showHomeGuide ? "#c94700" : "var(--ink, #1e242b)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
            >
              ❓ 引导
            </button>
            <Link className="icon-button primary" href="/food" aria-label="新增饮食">
              <Plus size={18} />
            </Link>
          </div>
        }
      />
      {showHomeGuide ? (
        <section data-testid="home-beginner-guide" style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "11px 13px", borderRadius: "14px", background: "linear-gradient(145deg, #fffaf5 0%, #fff3e6 100%)", border: "1px solid rgba(255, 106, 26, 0.35)" }}>
          <strong style={{ fontSize: "13px", fontWeight: 800, color: "#181c22" }}>👋 首页快速指南：① 看今日热量与蛋白缺口 → ② 点快捷入口记饮食/去 3D 训练馆跟练</strong>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px", paddingTop: "4px", borderTop: "1px dashed rgba(255, 106, 26, 0.25)" }}>
            <span style={{ fontSize: "12px", color: "#654328", fontWeight: 600 }}>💡 熟悉后可收起此引导，首屏直达今日数据（随时点右上角 ❓ 重看）</span>
            <button type="button" data-testid="home-guide-dismiss" onClick={dismissHomeGuide} style={{ padding: "5px 12px", borderRadius: "999px", border: "none", background: "#1b2026", color: "#fff", fontSize: "12px", fontWeight: 800, cursor: "pointer" }}>
              ✕ 我熟悉了，收起引导
            </button>
          </div>
        </section>
      ) : null}

      <section className={`daily-action-panel dashboard-focus-panel ${actionSummary.tone}`}>
        <div className="daily-action-main">
          <div className="daily-action-copy">
            <div className="daily-action-eyebrow">
              <span className={`module-icon ${actionSummary.tone}`}>
                <Flame size={18} />
              </span>
              <span>今日结论</span>
              <b className={`signal-badge ${actionSummary.tone}`}>{actionStatusLabel}</b>
            </div>
            <h2>{actionSummary.title}</h2>
            <p>{actionSummary.summary}</p>
          </div>
          <div className="daily-action-number">
            <strong>{actionSummary.value}</strong>
            <small>{actionSummary.unit}</small>
          </div>
        </div>

        <div className="dashboard-focus-stats">
          <FocusStat
            variant="food"
            icon={<Utensils size={16} />}
            label="饮食"
            title="已摄入"
            value={`${Math.round(data.today.calories)} kcal`}
            detail={calorieNeedLabel}
          />
          <FocusStat
            variant={!assessmentComplete ? "log" : balanceIsGood ? "energy" : "risk"}
            icon={<Gauge size={16} />}
            label="热量"
            title={assessmentComplete ? "全天估算" : "记录完整度"}
            value={assessmentComplete ? balanceRange.value : `${data.energy_balance.logged_main_meals}/3 正餐`}
            detail={assessmentComplete ? balanceRange.label : balanceLabel}
          />
          <FocusStat
            variant="protein"
            icon={<Beef size={16} />}
            label="蛋白"
            title="蛋白缺口"
            value={remainingProtein ? `${remainingProtein}g` : "已达成"}
            detail={`${Math.round(data.today.protein)} / ${data.settings.target_protein}g`}
          />
          <FocusStat
            variant="log"
            icon={<ClipboardCheck size={16} />}
            label="记录"
            title="今日记录"
            value={`${loggedMealCount}/4 餐`}
            detail={data.today.training_count ? `已训练 · ${data.today.exercise_count ?? 0} 个动作` : "未训练"}
          />
        </div>

        <div className="daily-action-actions">
          <Link className="button primary" href="/food">
            <Utensils size={18} />
            记录饮食
          </Link>
          <Link className="button secondary" href="/training">
            <Dumbbell size={18} />
            记录训练
          </Link>
        </div>
      </section>

      <section className="panel dashboard-progress-panel">
        <div className="section-head">
          <div>
            <h2>当前进度</h2>
            <p>记录越完整，热量差越有参考价值</p>
          </div>
          <strong>{caloriePercent}%</strong>
        </div>

        <div className="progress-stack">
          <div>
            <span className="progress-label">
              <Flame size={15} />
              热量
            </span>
            <div className="progress-track">
              <span style={{ width: `${caloriePercent}%` }} />
            </div>
            <small>{Math.round(data.today.calories)} / {data.settings.target_calories} kcal</small>
          </div>
          <div>
            <span className="progress-label protein">
              <Beef size={15} />
              蛋白
            </span>
            <div className="progress-track">
              <span style={{ width: `${proteinPercent}%` }} />
            </div>
            <small>{Math.round(data.today.protein)} / {data.settings.target_protein} g</small>
          </div>
        </div>

        <div className="meal-progress-row">
          {mealProgress.map((meal) => (
            <Link className={meal.logged ? "meal-pill logged" : "meal-pill"} href={foodHrefForMeal(meal.meal_type)} key={meal.meal_type}>
              <span>{meal.meal_type}</span>
              <strong>{meal.logged ? `${Math.round(meal.calories)} kcal` : "待记录"}</strong>
              <small>{meal.logged ? `P ${Math.round(meal.protein)}g` : "点击补充"}</small>
            </Link>
          ))}
        </div>

        <div className="today-checklist-grid">
          <Link className="today-task-card meal primary" href={foodHrefForMeal(nextMeal?.meal_type)}>
            <div className="task-card-head">
              <span className="task-icon">
                <Utensils size={18} />
              </span>
              <span className="task-chip">饮食</span>
            </div>
            <span className="task-eyebrow">{todayChecklist.nextMealLabel}</span>
            <strong>{todayChecklist.nextMealTitle}</strong>
            <p>{todayChecklist.nextMealDetail}</p>
          </Link>
          <Link className="today-task-card protein" href="/foods">
            <div className="task-card-head">
              <span className="task-icon">
                <Beef size={18} />
              </span>
              <span className="task-chip">营养</span>
            </div>
            <span className="task-eyebrow">蛋白目标</span>
            <strong>{todayChecklist.proteinTitle}</strong>
            <p>{todayChecklist.proteinDetail}</p>
          </Link>
          <Link className="today-task-card training" href={data.today.training_count ? "/training" : "/plan"}>
            <div className="task-card-head">
              <span className="task-icon">
                <Dumbbell size={18} />
              </span>
              <span className="task-chip">训练</span>
            </div>
            <span className="task-eyebrow">训练安排</span>
            <strong>{todayChecklist.trainingTitle}</strong>
            <p>{todayChecklist.trainingDetail}</p>
          </Link>
        </div>
      </section>

      <details className="panel dashboard-details">
        <summary>
          <span>
            <strong>详细数据</strong>
            <small>热量拆解、宏量营养、额度</small>
          </span>
          <Flame size={20} />
        </summary>

        <div className="macro-strip">
          <div>
            <span>蛋白质</span>
            <strong>{Math.round(data.today.protein)}g</strong>
          </div>
          <div>
            <span>碳水</span>
            <strong>{Math.round(data.today.carbs)}g</strong>
          </div>
          <div>
            <span>脂肪</span>
            <strong>{Math.round(data.today.fat)}g</strong>
          </div>
          <div>
            <span>体重</span>
            <strong>{data.settings.weight_kg}kg</strong>
          </div>
        </div>

        <section className="energy-panel dashboard-subpanel">
          <div className="section-head">
            <div>
              <h2>预计全天热量收支</h2>
              <p>{assessmentComplete ? "已记录三顿正餐，结果仍按区间理解" : "饮食尚未记完整，暂不下全天结论"}</p>
            </div>
            <strong className={assessmentComplete && balanceIsGood ? "balance-good" : "balance-alert"}>
              {assessmentComplete ? `${balanceRange.label} ${balanceRange.value}` : `${data.energy_balance.logged_main_meals}/3 顿正餐`}
            </strong>
          </div>
          <div className="energy-grid">
            <div>
              <span>当前记录摄入</span>
              <strong>{Math.round(data.today.calories)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>目标内还可</span>
              <strong>{Math.max(0, remainingCalories)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>截至当前消耗</span>
              <strong>{Math.round(data.energy_balance.burn_so_far)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>全天总消耗范围</span>
              <strong>{Math.round(data.energy_balance.total_burn_low)}–{Math.round(data.energy_balance.total_burn_high)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>基础代谢</span>
              <strong>{Math.round(data.energy_balance.bmr)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>日常活动</span>
              <strong>{Math.round(data.energy_balance.lifestyle_activity_calories)}</strong>
              <small>kcal</small>
            </div>
            <div>
              <span>训练净消耗</span>
              <strong>{Math.round(data.energy_balance.exercise_calories)}</strong>
              <small>kcal</small>
            </div>
          </div>
          <p className="estimate-note">活动系数：{data.settings.activity_level} × {data.energy_balance.activity_multiplier}</p>
          <p className="energy-tip">{data.energy_balance.goal_tip}</p>
          <p className="estimate-note">{data.energy_balance.formula_note}</p>
        </section>

        <section className="quota-panel compact-quota">
          <div>
            <span>{data.quota.plan === "guest" ? "游客试用额度" : data.quota.plan === "pro" ? "Pro 额度" : "免费额度"}</span>
            <strong>{data.quota.remaining_today}</strong>
            <small>/ {data.quota.daily_quota} 次今日{data.quota.plan === "guest" ? "AI 试用" : "拍照识别"}</small>
          </div>
          <div className="progress-track">
            <span style={{ width: `${Math.min(100, Math.round((data.quota.used_today / data.quota.daily_quota) * 100))}%` }} />
          </div>
        </section>
      </details>

      <details className="panel advice-panel dashboard-details">
        <summary>
          <span>
            <strong>AI 深度建议</strong>
            <small>
              当前目标：{data.settings.goal}
              {data.settings.goal_detail ? ` · ${data.settings.goal_detail}` : ""}
            </small>
          </span>
          <Sparkles size={20} />
        </summary>

        <div className="advice-context-grid">
          <div>
            <span>目标体重</span>
            <strong>{data.settings.target_weight_kg || data.settings.weight_kg} kg</strong>
          </div>
          <div>
            <span>热量差</span>
            <strong>{assessmentComplete ? `${balanceRange.label} ${balanceRange.value}` : "等待完整记录"}</strong>
          </div>
          <div>
            <span>蛋白缺口</span>
            <strong>{remainingProtein} g</strong>
          </div>
          <div>
            <span>计划训练</span>
            <strong>{data.settings.training_days_per_week} 天/周</strong>
          </div>
        </div>

        {displayedAdvice ? (
          <div className="advice-result">
            <div>
              <strong>{displayedAdvice.title}</strong>
              <p>{displayedAdvice.summary}</p>
            </div>
            <div className="advice-focus-grid">
              <div>
                <Target size={17} />
                <span>今日优先</span>
                <strong>{displayedAdvice.priority_action}</strong>
              </div>
              <div>
                <Utensils size={17} />
                <span>下一餐</span>
                <strong>{displayedAdvice.next_meal}</strong>
              </div>
              <div>
                <Dumbbell size={17} />
                <span>训练重点</span>
                <strong>{displayedAdvice.training_focus}</strong>
              </div>
            </div>
            <AdviceList title="饮食动作" items={displayedAdvice.diet_actions} />
            <AdviceList title="训练动作" items={displayedAdvice.training_actions} />
            <AdviceList title="注意事项" items={displayedAdvice.watchouts} muted />
            <p className="estimate-note">
              {advice ? (advice.used_fallback || advice.mode === "mock" ? "本地规则建议" : `AI 模型：${advice.model}`) : "即时规则建议，不消耗 AI 额度"} · 建议仅作记录辅助
            </p>
          </div>
        ) : (
          <p className="empty-text">根据你的注册问卷、今日饮食、热量差和训练记录生成当天建议。</p>
        )}

        {adviceError ? <ErrorBlock message={adviceError} /> : null}
        <button className="button secondary full" type="button" onClick={loadAdvice} disabled={adviceBusy}>
          <Sparkles size={18} />
          {adviceBusy ? "生成中..." : advice ? "重新生成 AI 建议" : "生成 AI 深度建议"}
        </button>
      </details>

      <details className="panel dashboard-details">
        <summary>
          <span>
            <strong>趋势和最近记录</strong>
            <small>7 天趋势、今日训练、最近饮食</small>
          </span>
          <ListChecks size={20} />
        </summary>

        <section className="split-panel dashboard-subpanel">
          <div className="section-head">
            <div>
              <h2>今日训练</h2>
              <p>{data.today.training_count ? `${data.today.exercise_count ?? 0} 个动作` : "未训练"}，{data.today.training_minutes} 分钟</p>
            </div>
            <Dumbbell size={22} />
          </div>
          <div className="tag-row">
            {data.today.muscles.length ? data.today.muscles.map((muscle) => <span key={muscle}>{muscle}</span>) : <span>今天还没训练</span>}
          </div>
          <Link className="button secondary full" href="/training">
            记录训练
          </Link>
        </section>

        <section className="dashboard-subpanel">
          <div className="section-head">
            <div>
              <h2>最近 7 天热量</h2>
              <p>按保存的饮食记录统计</p>
            </div>
          </div>
          <MiniBarChart
            target={data.settings.target_calories}
            data={data.calorie_trend.map((point) => ({ date: point.date, value: point.calories }))}
          />
        </section>

        <section className="dashboard-subpanel">
          <div className="section-head">
            <div>
              <h2>最近 7 天体重</h2>
              <p>当前 {data.settings.weight_kg} kg</p>
            </div>
          </div>
          {data.weight_trend.length >= 2 ? (
            <MiniLineChart data={data.weight_trend.map((point) => ({ date: point.date, value: point.weight_kg }))} />
          ) : (
            <p className="empty-text">至少记录 2 天体重后显示真实趋势，不补造缺失日期。</p>
          )}
        </section>

        <section className="dashboard-subpanel">
          <div className="section-head">
            <div>
              <h2>最近饮食</h2>
              <p>保存后的修正值</p>
            </div>
            <Utensils size={20} />
          </div>
          <div className="list-stack">
            {data.recent_food_logs.length ? (
              data.recent_food_logs.map((log) => (
                <div className="list-row" key={log.id}>
                  <div>
                    <strong>{log.meal_type}</strong>
                    <span>{log.date} · {log.items.map((item) => item.name).join("、")}</span>
                  </div>
                  <b>{Math.round(log.total_calories)} kcal</b>
                </div>
              ))
            ) : (
              <p className="empty-text">还没有饮食记录</p>
            )}
          </div>
        </section>
      </details>
    </div>
  );
}

function FocusStat({
  variant,
  icon,
  label,
  title,
  value,
  detail
}: {
  variant: "food" | "energy" | "risk" | "protein" | "log";
  icon: ReactNode;
  label: string;
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <div className={`dashboard-focus-stat ${variant}`}>
      <div className="stat-head">
        <span className="stat-icon">{icon}</span>
        <span className="stat-label">{label}</span>
      </div>
      <span className="stat-title">{title}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function AdviceList({ title, items, muted = false }: { title: string; items: string[]; muted?: boolean }) {
  return (
    <div className={muted ? "advice-list muted" : "advice-list"}>
      <span>{title}</span>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function foodHrefForMeal(mealType?: string) {
  return mealType ? `/food?meal=${encodeURIComponent(mealType)}` : "/food";
}

function remainingCalorieLabel(remainingCalories: number) {
  if (remainingCalories > 0) return `目标内还可 ${remainingCalories} kcal`;
  return `超目标 ${Math.abs(remainingCalories)} kcal`;
}

function buildActionSummary({
  goal,
  calorieBalance,
  remainingCalories,
  remainingProtein,
  trainingCount,
  targetSurplus,
  assessmentComplete,
  loggedMainMeals,
  calorieBalanceLow,
  calorieBalanceHigh
}: {
  goal: string;
  calorieBalance: number;
  remainingCalories: number;
  remainingProtein: number;
  trainingCount: number;
  targetSurplus: number;
  assessmentComplete: boolean;
  loggedMainMeals: number;
  calorieBalanceLow: number;
  calorieBalanceHigh: number;
}) {
  const proteinText =
    remainingProtein > 30
      ? "优先补高蛋白"
      : remainingProtein > 0
        ? "补一点蛋白"
        : "蛋白够了";
  const trainingAction = trainingCount > 0 ? "已训练，注意恢复" : "未训练，可安排";

  if (!assessmentComplete) {
    const calorieStatus =
      remainingCalories >= 0
        ? `目标内还可约 ${remainingCalories} kcal`
        : `当前已超过摄入目标约 ${Math.abs(remainingCalories)} kcal`;
    return {
      tone: "neutral",
      title: "先把今天的饮食记完整",
      summary: `目前记录了 ${loggedMainMeals}/3 顿正餐，${calorieStatus}。记完后再判断全天缺口。`,
      value: Math.abs(remainingCalories),
      unit: remainingCalories >= 0 ? "kcal 目标内可用" : "kcal 已超目标",
      mealAction: proteinText,
      trainingAction
    };
  }

  if (goal === "增肌") {
    const surplusEstablished = calorieBalanceLow >= targetSurplus;
    const surplusGapLow = Math.max(0, targetSurplus - calorieBalanceHigh);
    const surplusGapHigh = Math.max(0, targetSurplus - calorieBalanceLow);
    const gapText = surplusGapLow === surplusGapHigh ? `${surplusGapLow}` : `${surplusGapLow}–${surplusGapHigh}`;
    return {
      tone: surplusEstablished ? "good" : "neutral",
      title: surplusEstablished ? "增肌盈余已建立" : "还需要补一点能量",
      summary:
        !surplusEstablished
          ? `距离温和增肌盈余预计还差 ${gapText} kcal，下一餐用主食加优质蛋白补齐。`
          : "今天已达到增肌所需的轻微盈余，后续关注蛋白和睡眠恢复。",
      value: surplusEstablished ? describeBalanceRange(calorieBalanceLow, calorieBalanceHigh).value.replace(" kcal", "") : gapText,
      unit: surplusEstablished ? "kcal 盈余范围" : "kcal 预计还差",
      mealAction: remainingProtein > 0 ? "主食 + 蛋白" : "主食适量",
      trainingAction
    };
  }

  if (goal === "维持") {
    const nearBalance = calorieBalanceLow <= 0 && calorieBalanceHigh >= 0;
    return {
      tone: nearBalance ? "good" : "neutral",
      title: nearBalance ? "今天预计接近平衡" : calorieBalance > 0 ? "今天预计略有盈余" : "今天预计略有缺口",
      summary:
        nearBalance
          ? "摄入与消耗区间重叠，维持期不用为了单日小波动过度补偿。"
          : `预计全天${describeBalanceRange(calorieBalanceLow, calorieBalanceHigh).label}，下一餐做小幅调整即可。`,
      value: describeBalanceRange(calorieBalanceLow, calorieBalanceHigh).value.replace(" kcal", ""),
      unit: "kcal 估算范围",
      mealAction: remainingCalories >= 0 ? proteinText : "清淡收尾",
      trainingAction
    };
  }

  const deficitEstablished = calorieBalanceHigh <= -300;
  const surplusLikely = calorieBalanceLow >= 0;
  const range = describeBalanceRange(calorieBalanceLow, calorieBalanceHigh);
  return {
    tone: deficitEstablished ? "good" : surplusLikely ? "alert" : "neutral",
    title: deficitEstablished ? "减脂缺口已建立" : surplusLikely ? "今天预计热量盈余" : "今天可能接近平衡",
    summary:
      deficitEstablished
        ? `${range.label}${range.value}，方向适合减脂，别忘了补足蛋白。`
        : surplusLikely
          ? `${range.label}${range.value}，下一餐建议少油少糖、主食减量。`
          : "摄入与消耗误差区间接近，继续按目标吃并观察 7–14 天体重趋势。",
    value: range.value.replace(" kcal", ""),
    unit: `kcal ${range.label.replace("预计", "")}`,
    mealAction: remainingProtein > 0 ? "蛋白 + 蔬菜" : remainingCalories > 0 ? "清淡主食" : "低热量收尾",
    trainingAction
  };
}

function buildTodayChecklist({
  goal,
  nextMealName,
  remainingProtein,
  remainingCalories,
  calorieBalance,
  calorieDeficit,
  trainingCount,
  trainingDaysPerWeek,
  assessmentComplete
}: {
  goal: string;
  nextMealName: string;
  remainingProtein: number;
  remainingCalories: number;
  calorieBalance: number;
  calorieDeficit: number;
  trainingCount: number;
  trainingDaysPerWeek: number;
  assessmentComplete: boolean;
}) {
  const nextMealLabel = nextMealName === "下一餐" ? "继续记录" : `补记${nextMealName}`;
  const nextMealTitle =
    remainingCalories > 400
      ? "先记录，再决定吃多少"
      : remainingCalories > 0
        ? "控制份量补齐营养"
        : "后续以轻食收尾";
  const nextMealDetail =
    goal === "增肌"
      ? "增肌期优先把主食和蛋白吃够，避免只靠油炸零食堆热量。"
      : remainingCalories > 0
        ? "优先选高蛋白、蔬菜和低油主食，保存后首页会更新热量差。"
        : "今天热量接近或超过目标，后续选无糖饮品、蔬菜和少量蛋白。";
  const proteinTitle = remainingProtein > 0 ? `还差 ${remainingProtein}g` : "已达成";
  const proteinDetail =
    remainingProtein > 30
      ? "下一餐优先鸡胸、鱼虾、蛋、豆腐或低脂奶制品。"
      : remainingProtein > 0
        ? "补一小份蛋白即可，不需要额外加高油菜。"
        : "蛋白已经够了，后续更关注热量和蔬菜。";
  const trainingTitle = trainingCount > 0 ? "今天已训练" : trainingDaysPerWeek > 0 ? "安排一次训练" : "保持轻活动";
  const trainingDetail =
    trainingCount > 0
      ? "训练已记录，后续注意补水、拉伸和睡眠恢复。"
      : assessmentComplete && goal === "减脂" && calorieDeficit < 300
        ? "如果状态允许，做一次力量或 30 分钟有氧，帮助拉开缺口。"
        : assessmentComplete && calorieBalance > 300
          ? "今天有盈余时可安排活动消耗，但不要用运动抵消暴食。"
          : "打开训练计划，按当前目标选择今天的动作。";

  return { nextMealLabel, nextMealTitle, nextMealDetail, proteinTitle, proteinDetail, trainingTitle, trainingDetail };
}

function describeBalanceRange(low: number, high: number) {
  if (high <= 0) {
    return { label: "预计缺口", value: `${Math.abs(high)}–${Math.abs(low)} kcal` };
  }
  if (low >= 0) {
    return { label: "预计盈余", value: `${low}–${high} kcal` };
  }
  return { label: "预计接近平衡", value: `${low}～+${high} kcal` };
}

function HomeSkeleton() {
  return (
    <div className="page-stack home-skeleton" role="status" aria-live="polite" aria-label="首页加载中">
      <div className="skeleton-line wide" />
      <div className="skeleton-line" />
      <div className="skeleton-card tall" />
      <div className="skeleton-grid">
        <div className="skeleton-card" />
        <div className="skeleton-card" />
      </div>
      <div className="skeleton-card" />
      <span className="sr-only">加载中…</span>
    </div>
  );
}
