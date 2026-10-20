"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, appPath } from "@/lib/shared/basePath";
import { estimateDailyTargets } from "@/lib/shared/targetPlanner";
import { activityLevels, trainingExperiences, type ActivityLevel, type GoalType, type TrainingExperience } from "@/lib/shared/types";
import { BrandWordmark } from "@/components/BrandWordmark";

const goals: GoalType[] = ["减脂", "维持", "增肌"];

type RegisterSettings = {
  height_cm: number;
  weight_kg: number;
  age: number;
  gender: string;
  goal: GoalType;
  goal_detail: string;
  target_weight_kg: number;
  activity_level: ActivityLevel;
  training_experience: TrainingExperience;
  training_days_per_week: number;
  dietary_preference: string;
  injury_note: string;
  target_calories: number;
  target_protein: number;
};

export default function RegisterPage() {
  const [inviteCode, setInviteCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [settings, setSettings] = useState<RegisterSettings>({
    height_cm: 182,
    weight_kg: 92.5,
    age: 38,
    gender: "男",
    goal: "减脂",
    goal_detail: "减脂同时保留力量和肌肉量",
    target_weight_kg: 87.5,
    activity_level: "轻度活动",
    training_experience: "有基础",
    training_days_per_week: 3,
    dietary_preference: "",
    injury_note: "",
    target_calories: 2100,
    target_protein: 167
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInviteCode(params.get("invite") || "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(apiPath("/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: inviteCode, name, email, password, settings })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "注册失败");
      window.location.href = appPath("/");
    } catch (registerError) {
      setError(registerError instanceof Error ? registerError.message : "注册失败");
    } finally {
      setBusy(false);
    }
  }

  function updateSetting<K extends keyof RegisterSettings>(key: K, value: RegisterSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateGoal(goal: GoalType) {
    setSettings((current) => withEstimatedTargets({ ...current, goal, goal_detail: defaultGoalDetail(goal) }));
  }

  function applyEstimatedTargets() {
    setSettings((current) => withEstimatedTargets(current));
  }

  const estimatedTargets = estimateDailyTargets(settings);

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div>
          <div className="auth-brand">
            <img className="brand-mark" src={appPath("/brand/ranji-icon.svg")} alt="" width={36} height={36} />
            <BrandWordmark height={26} />
          </div>
          <h1>创建燃记账号</h1>
          <p>邀请码只可使用一次，注册后你的饮食、训练和身体数据会独立保存。</p>
        </div>

        <div className="auth-section">
          <span className="auth-step">1</span>
          <div>
            <h2>账号信息</h2>
            <p>用于登录和保护你的个人记录。</p>
          </div>
        </div>

        <label>
          <span>邀请码</span>
          <input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} required />
        </label>
        <label>
          <span>昵称</span>
          <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        </label>
        <label>
          <span>邮箱</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </label>
        <label>
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>

        <div className="auth-section">
          <span className="auth-step">2</span>
          <div>
            <h2>核心身体资料</h2>
            <p>只需填写 5 项，其余先用推荐值，之后可在“我的”里修改。</p>
          </div>
        </div>

        <div className="form-grid two">
          <NumberField label="身高 cm" value={settings.height_cm} onChange={(value) => updateSetting("height_cm", value)} />
          <NumberField
            label="当前体重 kg"
            value={settings.weight_kg}
            onChange={(value) =>
              setSettings((current) => withEstimatedTargets({ ...current, weight_kg: value }))
            }
          />
          <NumberField label="年龄" value={settings.age} onChange={(value) => updateSetting("age", Math.round(value))} />
          <label>
            <span>性别</span>
            <select value={settings.gender} onChange={(event) => updateSetting("gender", event.target.value)}>
              <option value="男">男</option>
              <option value="女">女</option>
              <option value="其他">其他</option>
            </select>
          </label>
          <label>
            <span>主要目标</span>
            <select value={settings.goal} onChange={(event) => updateGoal(event.target.value as GoalType)}>
              {goals.map((goal) => (
                <option key={goal} value={goal}>
                  {goal}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="target-estimate-card">
          <div>
            <span>为你生成的起始目标</span>
            <strong>{estimatedTargets.target_calories} kcal / {estimatedTargets.target_protein}g 蛋白</strong>
            <small>维持消耗约 {estimatedTargets.maintenance_calories} kcal，后续会根据记录继续调整</small>
          </div>
          <button className="mini-action primary" type="button" onClick={applyEstimatedTargets}>
            更新推荐值
          </button>
        </div>

        <details className="auth-advanced">
          <summary>
            <span>
              <strong>高级设置</strong>
              <small>活动量、训练经验、忌口和伤病</small>
            </span>
          </summary>
          <div className="auth-advanced-body">
            <div className="form-grid two">
              <NumberField label="目标体重 kg" value={settings.target_weight_kg} onChange={(value) => updateSetting("target_weight_kg", value)} />
              <label>
                <span>日常活动量（不含训练）</span>
                <select value={settings.activity_level} onChange={(event) => updateSetting("activity_level", event.target.value as ActivityLevel)}>
                  {activityLevels.map((level) => (
                    <option key={level} value={level}>
                      {level}{activityLevelDescription(level)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>训练经验</span>
                <select value={settings.training_experience} onChange={(event) => updateSetting("training_experience", event.target.value as TrainingExperience)}>
                  {trainingExperiences.map((level) => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </label>
              <NumberField
                label="每周计划训练天数"
                value={settings.training_days_per_week}
                onChange={(value) => updateSetting("training_days_per_week", Math.round(value))}
              />
              <NumberField label="每日目标 kcal" value={settings.target_calories} onChange={(value) => updateSetting("target_calories", Math.round(value))} />
              <NumberField label="每日蛋白 g" value={settings.target_protein} onChange={(value) => updateSetting("target_protein", Math.round(value))} />
            </div>

            <label>
              <span>目标补充说明</span>
              <textarea value={settings.goal_detail} onChange={(event) => updateSetting("goal_detail", event.target.value)} rows={2} />
            </label>
            <label>
              <span>饮食偏好 / 忌口</span>
              <textarea
                value={settings.dietary_preference}
                onChange={(event) => updateSetting("dietary_preference", event.target.value)}
                placeholder="例如：少吃辣、不喝酒、乳糖不耐"
                rows={2}
              />
            </label>
            <label>
              <span>伤病或训练限制</span>
              <textarea
                value={settings.injury_note}
                onChange={(event) => updateSetting("injury_note", event.target.value)}
                placeholder="例如：膝盖不适、腰椎不适、肩部旧伤"
                rows={2}
              />
            </label>
          </div>
        </details>

        {error ? <ErrorBlock message={error} /> : null}

        <button className="button primary full" type="submit" disabled={busy}>
          <UserPlus size={18} />
          {busy ? "注册中..." : "使用推荐设置并注册"}
        </button>

        <p className="auth-link">
          已有账号？<Link href="/login">去登录</Link>
        </p>
      </form>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="0.1"
        value={value}
        onChange={(event) => onChange(cleanNumber(event.target.value))}
      />
    </label>
  );
}

function cleanNumber(value: string) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
}

function defaultGoalDetail(goal: GoalType) {
  if (goal === "增肌") return "提升肌肉量和力量表现，同时控制脂肪增长";
  if (goal === "维持") return "保持体重和训练状态，提升长期稳定性";
  return "减脂同时保留力量和肌肉量";
}

function withEstimatedTargets(settings: RegisterSettings): RegisterSettings {
  const estimate = estimateDailyTargets(settings);
  return {
    ...settings,
    target_weight_kg: estimate.target_weight_kg,
    target_calories: estimate.target_calories,
    target_protein: estimate.target_protein
  };
}

function activityLevelDescription(level: ActivityLevel) {
  if (level === "久坐") return " · 多数时间坐着";
  if (level === "轻度活动") return " · 日常少量走动";
  if (level === "中等活动") return " · 经常走动或站立";
  return " · 体力工作或大量走动";
}
