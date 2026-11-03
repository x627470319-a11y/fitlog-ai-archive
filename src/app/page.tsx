"use client";
import { Icon } from "@/components/ui/Icon";
import { CircleHelp as LuCircleHelp, Hand as LuHand, Lightbulb as LuLightbulb } from "lucide-react";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Beef, Dumbbell, Flame, ListChecks, Plus, Sparkles, Target, Utensils } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { WorkoutReminderTrigger } from "@/components/WorkoutReminder";
import { ErrorBlock } from "@/components/StatusViews";
import { MiniBarChart, MiniLineChart } from "@/components/TrendChart";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import type { CoachAdvice, DashboardData, QuotaSummary } from "@/lib/shared/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(() => readSwrCacheInitial<DashboardData | null>("dashboard", null));
  const [advice, setAdvice] = useState<CoachAdvice | null>(null);
  const [adviceBusy, setAdviceBusy] = useState(false);
  const [adviceError, setAdviceError] = useState("");
  const [error, setError] = useState("");
  const [showHomeGuide, setShowHomeGuide] = useState(false);
  const [onboardingStatus, setOnboardingStatus] = useState<string>("");

  // Single onboarding: new accounts (status pending) go to the questionnaire once; existing
  // accounts without a row get a one-time, dismissible offer inside the home guide slot.
  useEffect(() => {
    let active = true;
    fetch(apiPath("/onboarding"))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { status?: string; is_guest?: boolean } | null) => {
        if (!active || !d || d.is_guest) return;
        if (d.status === "pending") {
          window.location.assign(appPath("/onboarding"));
          return;
        }
        setOnboardingStatus(d.status ?? "");
      })
      .catch(() => null);
    return () => { active = false; };
  }, []);

  function dismissOnboardingOffer() {
    setOnboardingStatus("dismissed");
    fetch(apiPath("/onboarding"), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "dismiss" }) }).catch(() => null);
  }

  useEffect(() => {
    try {
      if (window.localStorage.getItem("fitlog_home_guide_dismissed_v1") === "0") {
        setShowHomeGuide(true);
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
        window.localStorage.setItem("fitlog_home_guide_dismissed_v1", next ? "0" : "1");
      } catch { /* ignore */ }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    const cached = readSwrCache<DashboardData>("dashboard");
    if (cached) {
      setData(cached);
    }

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
        writeSwrCache("dashboard", nextData);
        if (active) {
          setData(nextData);
          setError("");
        }
      })
      .catch((fetchError: Error) => {
        if (active && !cached) setError(fetchError.message);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) return <ErrorBlock message={error} />;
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
  const balanceIsGood =
    assessmentComplete && data.settings.goal === "增肌"
      ? calorieBalance >= 0
      : data.settings.goal === "减脂"
        ? assessmentComplete && calorieBalance <= 0
        : assessmentComplete && Math.abs(calorieBalance) <= 200;
  const displayedAdvice = advice ?? data.instant_advice;
  const mealProgress = data.today.meals ?? [];
  const loggedMealCount = mealProgress.filter((meal) => meal.logged).length;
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
    <div className="page-stack home-grid">
      <PageHeader
        title="今日概览"
        action={
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <WorkoutReminderTrigger />
            <button
              type="button"
              data-testid="home-guide-reopen"
              onClick={toggleHomeGuide}
              className={showHomeGuide ? "ds-pill is-active" : "ds-pill"}
            >
              <Icon as={LuCircleHelp} /> 引导
            </button>
            <Link className="icon-button primary" href="/food" aria-label="新增饮食">
              <Plus size={16} />
            </Link>
          </div>
        }
      />

      {onboardingStatus === "none" ? (
        <section data-testid="home-onboarding-offer" className="ds-offer">
          <div>
            <strong>1 分钟问卷，帮你挑一个训练计划</strong>
            <span>同时重新估算每日热量和蛋白目标</span>
          </div>
          <div style={{ display: "flex", gap: "var(--sp-2)", flex: "none" }}>
            <Link href="/onboarding" data-testid="home-onboarding-start" className="ds-pill is-brand">开始</Link>
            <button type="button" data-testid="home-onboarding-dismiss" onClick={dismissOnboardingOffer} className="ds-pill is-ghost-dark">不用了</button>
          </div>
        </section>
      ) : null}

      {showHomeGuide ? (
        <section data-testid="home-beginner-guide" className="ds-guide">
          <strong><Icon as={LuHand} /> 快速指南：① 看今日热量与蛋白缺口 → ② 点快捷入口记饮食/去训练馆跟练</strong>
          <div className="ds-guide-foot">
            <span><Icon as={LuLightbulb} /> 默认已收起，随时点右上角 <Icon as={LuCircleHelp} /> 查看 · <Link href="/onboarding" data-testid="home-guide-onboarding">{onboardingStatus === "completed" ? "重新做入门问卷" : "做入门问卷"}</Link></span>
            <button type="button" data-testid="home-guide-dismiss" onClick={dismissHomeGuide} className="ds-pill is-dark">
              ✕ 收起引导
            </button>
          </div>
        </section>
      ) : null}

      {/* 二合一紧凑核心看板：合并今日结论 + 热量/蛋白双进度条 + 四餐状态胶囊 + 快捷记饮食/训练按钮 */}
      <section className={`panel daily-action-panel hero-merged-panel ${actionSummary.tone}`} data-testid="dashboard-hero-panel">
        <div className="daily-action-top">
          <div className="daily-action-copy">
            <div className="daily-action-eyebrow">
              <span className={`signal-badge ${actionSummary.tone}`}>{actionStatusLabel}</span>
              <span className="focus-goal-tag">
                {data.settings.goal} · {loggedMealCount}/4 餐
              </span>
            </div>
            <h2>{actionSummary.title}</h2>
          </div>
          <div className="daily-action-number">
            <strong>{actionSummary.value}</strong>
            <small>{actionSummary.unit}</small>
          </div>
        </div>

        <div className="daily-action-buttons">
          <Link className="button primary" href="/food">
            <Utensils size={16} />
            记录饮食
          </Link>
        </div>

        {/* 内联紧凑双进度条（省去下方重复的「当前进度」大面板与三张重复任务卡） */}
        <div className="hero-progress-merged" data-testid="dashboard-merged-progress">
          <div className="hero-progress-item">
            <div className="hero-progress-head">
              <span><Flame size={14} style={{ verticalAlign: -2, marginRight: 3 }} />热量 ({caloriePercent}%)</span>
              <strong>{Math.round(data.today.calories)} / {data.settings.target_calories} kcal</strong>
            </div>
            <div className="progress-track slim">
              <span style={{ width: `${caloriePercent}%` }} />
            </div>
          </div>
          <div className="hero-progress-item">
            <div className="hero-progress-head">
              <span><Beef size={14} style={{ verticalAlign: -2, marginRight: 3 }} />蛋白质 ({proteinPercent}%)</span>
              <strong>{Math.round(data.today.protein)} / {data.settings.target_protein} g</strong>
            </div>
            <div className="progress-track slim">
              <span style={{ width: `${proteinPercent}%` }} />
            </div>
          </div>
        </div>

        {/* 紧凑四餐状态胶囊：点击直达对应餐次 */}
        <div className="meal-progress-row compact-4col">
          {mealProgress.map((meal) => (
            <Link className={meal.logged ? "meal-pill logged compact" : "meal-pill compact"} href={foodHrefForMeal(meal.meal_type)} key={meal.meal_type}>
              <strong>{meal.meal_type}</strong>
              <span>{meal.logged ? `${Math.round(meal.calories)} kcal` : "+ 记一笔"}</span>
            </Link>
          ))}
        </div>

        <details className="hero-details-fold" data-testid="dashboard-hero-details">
          <summary>详情与快捷入口 ▾</summary>
          <div className="hero-details-body">
            <p>{actionSummary.summary}</p>
            <span>估算全天：{assessmentComplete ? <b>{balanceRange.label} {balanceRange.value}</b> : <b>记满 3 顿正餐后评估</b>} · 体重 <b>{data.settings.weight_kg} kg</b></span>
            <Link className="button secondary" href="/training">
              <Dumbbell size={16} />
              记录训练
            </Link>
            <Link className="button secondary" href="/training/gym" data-testid="home-go-3d">
              去 3D 训练馆 →
            </Link>
          </div>
        </details>
      </section>

      {/* 默认收起 1：AI 教练建议 */}
      <details className="panel advice-panel dashboard-details compact-fold" data-testid="dashboard-coach-fold">
        <summary>
          <span>
            <Sparkles size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            AI 建议
          </span>
          <small>{displayedAdvice ? displayedAdvice.title : `目标：${data.settings.goal}`} ▾</small>
        </summary>

        <div className="dashboard-details-body">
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
                  <Target size={16} />
                  <span>今日优先</span>
                  <strong>{displayedAdvice.priority_action}</strong>
                </div>
                <div>
                  <Utensils size={16} />
                  <span>下一餐</span>
                  <strong>{displayedAdvice.next_meal}</strong>
                </div>
                <div>
                  <Dumbbell size={16} />
                  <span>训练重点</span>
                  <strong>{displayedAdvice.training_focus}</strong>
                </div>
              </div>
              <AdviceList title="饮食动作" items={displayedAdvice.diet_actions} />
              <AdviceList title="训练动作" items={displayedAdvice.training_actions} />
              <AdviceList title="注意事项" items={displayedAdvice.watchouts} muted />
            </div>
          ) : (
            <p className="empty-text">根据你的注册问卷、今日饮食、热量差和训练记录生成当天建议。</p>
          )}

          {adviceError ? <ErrorBlock message={adviceError} /> : null}
          <button className="button secondary full small-btn" type="button" onClick={loadAdvice} disabled={adviceBusy}>
            <Sparkles size={16} />
            {adviceBusy ? "生成中..." : advice ? "重新生成 AI 建议" : "生成 AI 深度建议"}
          </button>
        </div>
      </details>

      {/* 默认收起 2：7天趋势与最近记录 */}
      <details className="panel dashboard-details compact-fold" data-testid="dashboard-trends-fold">
        <summary>
          <span>
            <ListChecks size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            近 7 日趋势
          </span>
          <small>饮食 {data.recent_food_logs.length} 条 · 热量/体重图 ▾</small>
        </summary>

        <div className="dashboard-details-body">
          <section className="dashboard-subpanel">
            <div className="section-head">
              <div>
                <h2>最近 7 天热量</h2>
                <p>目标 {data.settings.target_calories} kcal</p>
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
              <p className="empty-text">至少记录 2 天体重后显示真实趋势。</p>
            )}
          </section>

          <section className="dashboard-subpanel">
            <div className="section-head">
              <div>
                <h2>最近饮食</h2>
              </div>
              <Utensils size={16} />
            </div>
            <div className="list-stack">
              {data.recent_food_logs.length ? (
                data.recent_food_logs.slice(0, 4).map((log) => (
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
        </div>
      </details>

      {/* 默认收起 3：热量拆解、宏量营养、AI 额度 */}
      <details className="panel dashboard-details compact-fold" data-testid="dashboard-macros-fold">
        <summary>
          <span>
            <Flame size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            营养与额度
          </span>
          <small>碳水 {Math.round(data.today.carbs)}g · 脂肪 {Math.round(data.today.fat)}g ▾</small>
        </summary>

        <div className="dashboard-details-body">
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
              </div>
              <strong className={assessmentComplete && balanceIsGood ? "balance-good" : "balance-alert"}>
                {assessmentComplete ? `${balanceRange.label} ${balanceRange.value}` : `${data.energy_balance.logged_main_meals}/3 顿正餐`}
              </strong>
            </div>
            <div className="energy-grid">
              <div>
                <span>当前摄入</span>
                <strong>{Math.round(data.today.calories)}</strong>
                <small>kcal</small>
              </div>
              <div>
                <span>全天消耗范围</span>
                <strong>{Math.round(data.energy_balance.total_burn_low)}–{Math.round(data.energy_balance.total_burn_high)}</strong>
                <small>kcal</small>
              </div>
              <div>
                <span>基础代谢</span>
                <strong>{Math.round(data.energy_balance.bmr)}</strong>
                <small>kcal</small>
              </div>
              <div>
                <span>日常+训练消耗</span>
                <strong>{Math.round(data.energy_balance.lifestyle_activity_calories + data.energy_balance.exercise_calories)}</strong>
                <small>kcal</small>
              </div>
            </div>
          </section>

          <section className="quota-panel compact-quota">
            <div>
              <span>{data.quota.plan === "guest" ? "游客试用额度" : data.quota.plan === "pro" ? "Pro 额度" : "免费额度"}</span>
              <strong>{data.quota.remaining_today}</strong>
              <small>/ {data.quota.daily_quota} 次今日{data.quota.plan === "guest" ? "AI 试用" : "拍照识别"}</small>
            </div>
            <div className="progress-track slim">
              <span style={{ width: `${Math.min(100, Math.round((data.quota.used_today / data.quota.daily_quota) * 100))}%` }} />
            </div>
          </section>
        </div>
      </details>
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
        : `已超摄入目标约 ${Math.abs(remainingCalories)} kcal`;
    return {
      tone: "neutral",
      title: "先把今天的饮食记完整",
      summary: `已记 ${loggedMainMeals}/3 顿正餐，${calorieStatus}。`,
      value: Math.abs(remainingCalories),
      unit: remainingCalories >= 0 ? "kcal 还可摄入" : "kcal 已超目标",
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
          ? `距离温和增肌盈余预计还差 ${gapText} kcal，下一餐主食+蛋白补齐。`
          : "已达增肌所需轻微盈余，关注蛋白与恢复。",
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
          ? "摄入与消耗区间重叠，保持正常饮食节奏即可。"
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
          : "摄入与消耗区间接近，继续按目标吃并观察体重趋势。",
    value: range.value.replace(" kcal", ""),
    unit: `kcal ${range.label.replace("预计", "")}`,
    mealAction: remainingProtein > 0 ? "蛋白 + 蔬菜" : remainingCalories > 0 ? "清淡主食" : "低热量收尾",
    trainingAction
  };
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
      <div className="skeleton-card tall" />
      <div className="skeleton-card" />
      <span className="sr-only">加载中…</span>
    </div>
  );
}
