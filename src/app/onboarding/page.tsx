"use client";

import Link from "next/link";
import { LoadingBlock } from "@/components/StatusViews";
import { useEffect, useMemo, useState } from "react";
import { apiPath, appPath } from "@/lib/shared/basePath";
import {
  ONBOARDING_PROGRAMS,
  onboardingConstraints,
  onboardingDays,
  onboardingGoals,
  onboardingLocations,
  onboardingMinutes,
  type OnboardingAnswers,
  type OnboardingResult
} from "@/lib/shared/onboarding";
import type { ActivityLevel, TrainingExperience } from "@/lib/shared/types";
import "./onboarding.css";

type Draft = Partial<OnboardingAnswers> & { constraints: string[] };
type BodyText = { age: string; height_cm: string; weight_kg: string };

const STEPS = 6;
const experiences: { v: TrainingExperience; d: string }[] = [
  { v: "新手", d: "刚开始，或停练很久" },
  { v: "有基础", d: "规律练过半年以上" },
  { v: "进阶", d: "熟悉分化与渐进超负荷" }
];
const activities: { v: ActivityLevel; d: string }[] = [
  { v: "久坐", d: "多数时间坐着" },
  { v: "轻度活动", d: "日常少量走动" },
  { v: "中等活动", d: "经常走动或站立" },
  { v: "高活动", d: "体力工作或大量走动" }
];

export default function OnboardingPage() {
  const [checking, setChecking] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<Draft>({ constraints: [] });
  const [body, setBody] = useState<BodyText>({ age: "", height_cm: "", weight_kg: "" });
  const [noConstraint, setNoConstraint] = useState(false);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [shownSlug, setShownSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(apiPath("/onboarding"))
      .then((r) => {
        if (r.status === 401) { window.location.assign(appPath("/login?next=/onboarding")); throw new Error("login"); }
        return r.json();
      })
      .then((d: { answers: OnboardingAnswers | null; is_guest?: boolean }) => {
        if (d.is_guest) { setIsGuest(true); return; }
        if (d.answers) {
          // Retake: prefill with the previous answers.
          setDraft({ ...d.answers });
          setBody({ age: String(d.answers.age), height_cm: String(d.answers.height_cm), weight_kg: String(d.answers.weight_kg) });
          setNoConstraint(d.answers.constraints.length === 0);
        }
      })
      .catch(() => setError("问卷读取失败，请刷新后重试。"))
      .finally(() => setChecking(false));
  }, []);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((c) => ({ ...c, [k]: v }));
  const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
  const bodyOk =
    !!draft.gender &&
    num(body.age) >= 12 && num(body.age) <= 100 &&
    num(body.height_cm) >= 120 && num(body.height_cm) <= 230 &&
    num(body.weight_kg) >= 30 && num(body.weight_kg) <= 250;

  const canContinue = useMemo(() => {
    if (step === 1) return !!draft.goal;
    if (step === 2) return !!draft.experience;
    if (step === 3) return !!draft.days_per_week && !!draft.session_minutes && !!draft.location;
    if (step === 4) return bodyOk;
    if (step === 5) return !!draft.activity_level;
    if (step === 6) return noConstraint || draft.constraints.length > 0;
    return false;
  }, [step, draft, bodyOk, noConstraint]);

  async function skip() {
    await fetch(apiPath("/onboarding"), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "skip" }) }).catch(() => null);
    window.location.assign(appPath("/"));
  }

  async function submit() {
    setBusy(true); setError("");
    try {
      const answers = { ...draft, age: num(body.age), height_cm: num(body.height_cm), weight_kg: num(body.weight_kg), constraints: noConstraint ? [] : draft.constraints };
      const r = await fetch(apiPath("/onboarding"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "提交失败");
      setResult(d.result);
      setShownSlug(d.result.program_slug);
      setStep(7);
    } catch (e) {
      setError(e instanceof Error ? e.message : "提交失败");
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (!canContinue) return;
    if (step < STEPS) setStep(step + 1);
    else void submit();
  }

  async function startPlan() {
    setBusy(true); setError("");
    try {
      const r = await fetch(apiPath("/programs/mine"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: shownSlug }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.program?.id) { window.location.assign(appPath(`/programs/mine/${d.program.id}`)); return; }
      window.location.assign(appPath("/training/gym"));
    } catch {
      window.location.assign(appPath("/training/gym"));
    }
  }

  function swapPlan() {
    if (!result) return;
    const all = [result.program_slug, ...result.alternatives];
    setShownSlug(all[(all.indexOf(shownSlug) + 1) % all.length]);
  }

  const progress = step >= 7 ? 100 : Math.round((step / (STEPS + 1)) * 100);
  const bar = (
    <div className="ob-bar">
      <button type="button" className="ob-back" aria-label="上一步" onClick={() => setStep(Math.max(1, step - 1))} style={{ visibility: step > 1 ? "visible" : "hidden" }}>‹</button>
      <div className="ob-prog"><i style={{ width: `${progress}%` }} /></div>
      {step < 7 ? <button type="button" className="ob-skip" data-testid="onboarding-skip" onClick={skip}>跳过</button> : <span className="ob-skip" />}
    </div>
  );

  if (checking) return <LoadingBlock label="正在读取入门问卷…" />;
  if (isGuest) return <section className="panel page-stack"><h1>保存试用账号后再做入门问卷</h1><p>问卷会为账号保存训练计划和每日目标。你可以先保存试用记录，或继续体验。</p><Link className="button primary" href="/upgrade">保存试用记录</Link><Link className="button secondary" href="/">继续试用</Link></section>;

  if (step === 7 && result) {
    const info = ONBOARDING_PROGRAMS[shownSlug] ?? { title: result.program_title, meta: result.program_meta };
    return (
      <div className="ob-root" data-testid="onboarding" data-step="result">
        <div className="ob-s">
          {bar}
          <div className="ob-eyebrow">为你推荐</div>
          <div className="ob-plan" data-testid="onboarding-program"><b>{info.title}</b><span>{info.meta}</span></div>
          <div className="ob-nums">
            <div className="ob-num"><b data-testid="onboarding-kcal">{result.target_calories}</b><em>kcal</em><p>每日热量</p></div>
            <div className="ob-num"><b data-testid="onboarding-protein">{result.target_protein}</b><em>g</em><p>每日蛋白质</p></div>
          </div>
          <div className="ob-ai" data-testid="onboarding-advice"><i>{result.advice_source === "ai" ? "AI" : "建议"}</i><p>{result.advice}</p></div>
          {shownSlug === result.program_slug && result.reasons.length ? (
            <ul className="ob-why">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          ) : null}
          <div className="ob-sp" />
          {error ? <p className="ob-err">{error}</p> : null}
          <button type="button" className="ob-btn" data-testid="onboarding-start" onClick={startPlan} disabled={busy}>{busy ? "正在加入…" : "开始这个计划"}</button>
          {result.alternatives.length ? <div className="ob-alt"><button type="button" onClick={swapPlan} data-testid="onboarding-swap">换一个计划</button></div> : null}
          <div className="ob-alt"><button type="button" onClick={() => window.location.assign(appPath("/"))} style={{ color: "#9A8F86" }}>先去首页看看</button></div>
          <p className="ob-tiny">目标已保存到设置，可随时修改 · 建议为估算，不替代医生或专业教练</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ob-root" data-testid="onboarding" data-step={step}>
      <div className="ob-s">
        {bar}
        <div className="ob-step">{step} / {STEPS}</div>

        {step === 1 ? (
          <>
            <h1>你最想达成什么？</h1>
            <div className="ob-opts g2">
              {onboardingGoals.map((g) => (
                <button type="button" key={g} className={`ob-card${draft.goal === g ? " sel" : ""}`} onClick={() => set("goal", g)}>{g}<span className="ob-ck" /></button>
              ))}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h1>你的训练经验？</h1>
            <div className="ob-opts">
              {experiences.map((e) => (
                <button type="button" key={e.v} className={`ob-card${draft.experience === e.v ? " sel" : ""}`} onClick={() => set("experience", e.v)}>
                  <span>{e.v}<small>{e.d}</small></span><span className="ob-ck" />
                </button>
              ))}
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h1>每周能练几天？</h1>
            <div className="ob-lab">天数</div>
            <div className="ob-chips">{onboardingDays.map((d) => <button type="button" key={d} className={`ob-chip${draft.days_per_week === d ? " sel" : ""}`} onClick={() => set("days_per_week", d)}>{d}</button>)}</div>
            <div className="ob-lab">每次时长</div>
            <div className="ob-chips">{onboardingMinutes.map((m) => <button type="button" key={m} className={`ob-chip${draft.session_minutes === m ? " sel" : ""}`} onClick={() => set("session_minutes", m)}>{m === 75 ? "75+" : `${m} 分钟`}</button>)}</div>
            <div className="ob-lab">在哪练</div>
            <div className="ob-chips">{onboardingLocations.map((l) => <button type="button" key={l} className={`ob-chip${draft.location === l ? " sel" : ""}`} onClick={() => set("location", l)}>{l}</button>)}</div>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <h1>你的身体数据</h1>
            <p className="ob-hint">用来估算每日热量和蛋白，之后可在设置里改</p>
            <div className="ob-lab">性别</div>
            <div className="ob-chips">{(["男", "女"] as const).map((g) => <button type="button" key={g} className={`ob-chip${draft.gender === g ? " sel" : ""}`} onClick={() => set("gender", g)}>{g}</button>)}</div>
            <div className="ob-lab">年龄 · 身高 · 体重</div>
            <div className="ob-fields">
              <label className="ob-field"><span>年龄</span><input data-testid="onboarding-age" inputMode="numeric" type="number" placeholder="—" value={body.age} onChange={(e) => setBody({ ...body, age: e.target.value })} /></label>
              <label className="ob-field"><span>身高 cm</span><input data-testid="onboarding-height" inputMode="decimal" type="number" placeholder="—" value={body.height_cm} onChange={(e) => setBody({ ...body, height_cm: e.target.value })} /></label>
              <label className="ob-field"><span>体重 kg</span><input data-testid="onboarding-weight" inputMode="decimal" type="number" placeholder="—" value={body.weight_kg} onChange={(e) => setBody({ ...body, weight_kg: e.target.value })} /></label>
            </div>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <h1>平时活动量？</h1>
            <p className="ob-hint">不算训练，只看日常工作和走动</p>
            <div className="ob-opts g2">
              {activities.map((a) => (
                <button type="button" key={a.v} className={`ob-card${draft.activity_level === a.v ? " sel" : ""}`} onClick={() => set("activity_level", a.v)}>
                  <span>{a.v}<small>{a.d}</small></span><span className="ob-ck" />
                </button>
              ))}
            </div>
          </>
        ) : null}

        {step === 6 ? (
          <>
            <h1>有不适的部位吗？</h1>
            <p className="ob-hint">可多选，我们会避开相关动作（选填）</p>
            <div className="ob-chips" style={{ marginTop: 28 }}>
              <button type="button" className={`ob-chip${noConstraint ? " sel" : ""}`} onClick={() => { setNoConstraint(true); set("constraints", []); }}>没有</button>
              {onboardingConstraints.map((c) => {
                const on = draft.constraints.includes(c);
                return (
                  <button type="button" key={c} className={`ob-chip${on ? " sel" : ""}`} onClick={() => { setNoConstraint(false); set("constraints", on ? draft.constraints.filter((x) => x !== c) : [...draft.constraints, c]); }}>{c}</button>
                );
              })}
            </div>
          </>
        ) : null}

        <div className="ob-sp" />
        {error ? <p className="ob-err">{error}</p> : null}
        <button type="button" className="ob-btn" data-testid="onboarding-next" onClick={next} disabled={!canContinue || busy}>
          {busy ? "正在生成…" : step === STEPS ? "生成我的计划" : "继续"}
        </button>
        {step === 6 ? <p className="ob-tiny">仅用于避开动作，不作医疗判断</p> : null}
      </div>
    </div>
  );
}
