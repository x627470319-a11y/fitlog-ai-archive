"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, ListChecks, Palette, Plus, Save, Trash2, LogOut, Library, AlarmClock } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { OfflineSyncPanel } from "@/components/OfflineSyncPanel";
import { WorkoutReminderTrigger } from "@/components/WorkoutReminder";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import { todayLocalDate } from "@/lib/shared/date";
import { SETTINGS_LIMITS, validateSettingsInput } from "@/lib/shared/limits";
import { estimateDailyTargets } from "@/lib/shared/targetPlanner";
import type { ActivityLevel, GoalType, TrainingExperience, UserSettings, WeightLog } from "@/lib/shared/types";
import { activityLevels, trainingExperiences } from "@/lib/shared/types";

const goals: GoalType[] = ["减脂", "维持", "增肌"];

export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(() => readSwrCacheInitial<UserSettings | null>("user:settings", null));
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>(() => readSwrCacheInitial<WeightLog[]>("weight:logs", []));
  const [weightDate, setWeightDate] = useState(todayLocalDate());
  const [weightValue, setWeightValue] = useState(() => String(readSwrCacheInitial<UserSettings | null>("user:settings", null)?.weight_kg ?? ""));
  const [weightError, setWeightError] = useState("");
  const weightInput = useRef<HTMLInputElement>(null);
  const [deletingWeightDate, setDeletingWeightDate] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [weightBusy, setWeightBusy] = useState(false);

  useEffect(() => {
    loadSettings();
    loadWeightLogs();
  }, []);

  async function loadSettings() {
    const cached = readSwrCache<UserSettings>("user:settings");
    if (cached) {
      setSettings(cached);
      setWeightValue(String(cached.weight_kg ?? ""));
    }
    try {
      const response = await fetch(apiPath("/settings"));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "设置加载失败");
      setSettings(data.settings);
      setWeightValue(String(data.settings?.weight_kg ?? ""));
      writeSwrCache("user:settings", data.settings);
    } catch (loadError) {
      if (!cached) {
        setError(loadError instanceof Error ? loadError.message : "设置加载失败");
      }
    }
  }

  async function loadWeightLogs() {
    const cached = readSwrCache<WeightLog[]>("weight:logs");
    if (cached) setWeightLogs(cached);
    try {
      const response = await fetch(apiPath("/weight/logs?limit=14"));
      const data = await response.json();
      if (response.ok) {
        const nextLogs = (data.logs ?? []) as WeightLog[];
        setWeightLogs(nextLogs);
        writeSwrCache("weight:logs", nextLogs);
      }
    } catch {
      // 设置页主表单优先可用；体重列表失败时不阻断页面。
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    const invalid = validateSettingsInput(settings as unknown as Record<string, unknown>);
    if (invalid) {
      // QA2 #9: tell the user instead of letting the server clamp e.g. height 0 → 120.
      setMessage("");
      setError(invalid);
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/settings"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存失败");
      setSettings(data.settings);
      writeSwrCache("user:settings", data.settings);
      setMessage("设置已保存，当前体重已同步到今天的体重趋势。");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  function update<K extends keyof UserSettings>(key: K, value: UserSettings[K]) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  function applyEstimatedTargets() {
    setSettings((current) => {
      if (!current) return current;
      const estimate = estimateDailyTargets(current);
      return {
        ...current,
        target_weight_kg: estimate.target_weight_kg,
        target_calories: estimate.target_calories,
        target_protein: estimate.target_protein
      };
    });
  }

  async function saveWeightLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWeightError("");
    const value = weightValue.trim() === "" ? NaN : Number(weightValue);
    if (!Number.isFinite(value) || value < 30 || value > 250) {
      setWeightError("请填写30–250 kg之间的体重。"); weightInput.current?.focus(); return;
    }
    setWeightBusy(true);
    setMessage("");

    try {
      const response = await fetch(apiPath("/weight/logs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: weightDate, weight_kg: value, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "体重记录保存失败");

      setWeightLogs(data.logs ?? []);
      if (weightDate === todayLocalDate()) {
        setSettings((current) => (current ? { ...current, weight_kg: Number(data.log.weight_kg) } : current));
      }
      setMessage("体重记录已保存，首页体重趋势会同步更新。");
    } catch (saveError) {
      setWeightError(saveError instanceof Error ? saveError.message : "体重记录保存失败");
    } finally {
      setWeightBusy(false);
    }
  }

  async function deleteWeightLog(log: WeightLog) {
    if (!window.confirm(`删除 ${log.date} 的体重记录？`)) return;

    setDeletingWeightDate(log.date);
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiPath(`/weight/logs/${log.date}`), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "删除失败");

      setWeightLogs((current) => current.filter((item) => item.date !== log.date));
      setMessage("体重记录已删除。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingWeightDate(null);
    }
  }

  if (!settings && !error) return <LoadingBlock label="正在读取设置..." />;

  const estimatedTargets = settings ? estimateDailyTargets(settings) : null;

  return (
    <div className="page-stack">
      <PageHeader title="设置" description="个人基础数据和每日目标" />

      <Link className="panel theme-entry" href="/settings/theme">
        <span className="theme-entry-icon">
          <Palette size={20} />
        </span>
        <span>
          <strong>主题与外观</strong>
          <small>5 套配色 + 自定义主色，柔和 / 扁平两种皮肤</small>
        </span>
        <ChevronRight size={16} />
      </Link>
      <Link className="panel theme-entry" href="/onboarding" data-testid="settings-onboarding">
        <span className="theme-entry-icon">
          <ListChecks size={20} />
        </span>
        <span>
          <strong>重新做入门问卷</strong>
          <small>重新推荐训练计划，并更新每日热量和蛋白目标</small>
        </span>
        <ChevronRight size={16} />
      </Link>
      <section className="panel" data-testid="settings-tools" aria-label="训练工具">
        <div className="section-head"><div><h2>训练工具</h2><p>从训练页收进「我的」的次要入口</p></div></div>
        <div className="list-stack">
          <Link className="list-row" href="/exercises" data-testid="settings-exercises">
            <div><strong><Library size={16} style={{verticalAlign:-2,marginRight:6}} />动作库</strong><span>按肌群与器械查动作</span></div>
            <ChevronRight size={16} />
          </Link>
          <div className="list-row" data-testid="settings-reminder">
            <div><strong><AlarmClock size={16} style={{verticalAlign:-2,marginRight:6}} />打卡提醒</strong><span>训练与三餐提醒</span></div>
            <WorkoutReminderTrigger compact={false} />
          </div>
        </div>
      </section>
      <OfflineSyncPanel />
      {error ? <ErrorBlock message={error} /> : null}

      {settings ? (
        <form className="panel" onSubmit={save} noValidate>
          <div className="section-head">
            <div>
              <h2>身体目标</h2>
              <p>用于计算基础代谢、热量差和每日目标。</p>
            </div>
          </div>

          {estimatedTargets ? (
            <div className="target-estimate-card">
              <div>
                <span>按当前资料估算</span>
                <strong>{estimatedTargets.target_calories} kcal / {estimatedTargets.target_protein}g 蛋白</strong>
                <small>维持消耗约 {estimatedTargets.maintenance_calories} kcal，目标体重 {estimatedTargets.target_weight_kg} kg</small>
              </div>
              <button className="mini-action primary" type="button" onClick={applyEstimatedTargets}>
                套用估算
              </button>
            </div>
          ) : null}

          <div className="form-grid two">
            <NumberField label="身高 cm" limit={SETTINGS_LIMITS.height_cm} value={settings.height_cm} onChange={(value) => update("height_cm", value)} />
            <NumberField label="当前体重 kg" limit={SETTINGS_LIMITS.weight_kg} value={settings.weight_kg} onChange={(value) => update("weight_kg", value)} />
            <NumberField label="年龄" limit={SETTINGS_LIMITS.age} value={settings.age} onChange={(value) => update("age", Math.round(value))} />
            <label>
              <span>性别</span>
              <select value={settings.gender} onChange={(event) => update("gender", event.target.value)}>
                <option value="男">男</option>
                <option value="女">女</option>
                <option value="其他">其他</option>
              </select>
            </label>
            <label>
              <span>目标</span>
              <select value={settings.goal} onChange={(event) => update("goal", event.target.value as GoalType)}>
                {goals.map((goal) => (
                  <option key={goal} value={goal}>
                    {goal}
                  </option>
                ))}
              </select>
            </label>
            <NumberField label="目标体重 kg" limit={SETTINGS_LIMITS.target_weight_kg} allowZero value={settings.target_weight_kg} onChange={(value) => update("target_weight_kg", value)} />
            <label>
              <span>日常活动量（不含训练）</span>
              <select value={settings.activity_level} onChange={(event) => update("activity_level", event.target.value as ActivityLevel)}>
                {activityLevels.map((level) => (
                  <option key={level} value={level}>
                    {level}{activityLevelDescription(level)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>训练经验</span>
              <select value={settings.training_experience} onChange={(event) => update("training_experience", event.target.value as TrainingExperience)}>
                {trainingExperiences.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
            <NumberField
              label="每周计划训练天数"
              limit={SETTINGS_LIMITS.training_days_per_week}
              value={settings.training_days_per_week}
              onChange={(value) => update("training_days_per_week", Math.round(value))}
            />
            <NumberField label="每日目标 kcal" limit={SETTINGS_LIMITS.target_calories} value={settings.target_calories} onChange={(value) => update("target_calories", Math.round(value))} />
            <NumberField label="每日蛋白 g" limit={SETTINGS_LIMITS.target_protein} value={settings.target_protein} onChange={(value) => update("target_protein", Math.round(value))} />
          </div>

          <div className="form-grid">
            <label>
              <span>目标补充说明</span>
              <textarea value={settings.goal_detail} onChange={(event) => update("goal_detail", event.target.value)} rows={2} />
            </label>
            <label>
              <span>饮食偏好 / 忌口</span>
              <textarea
                value={settings.dietary_preference}
                onChange={(event) => update("dietary_preference", event.target.value)}
                placeholder="例如：少吃辣、不喝酒、偏好中餐、乳糖不耐"
                rows={2}
              />
            </label>
            <label>
              <span>伤病或训练限制</span>
              <textarea
                value={settings.injury_note}
                onChange={(event) => update("injury_note", event.target.value)}
                placeholder="例如：膝盖不适、腰椎不适、肩部旧伤"
                rows={2}
              />
            </label>
          </div>

          {message ? <div className="inline-message">{message}</div> : null}
          {error ? <ErrorBlock message={error} /> : null}
          <button className="button primary full" type="submit" disabled={busy}>
            <Save size={16} />
            {busy ? "保存中..." : "保存设置"}
          </button>
        </form>
      ) : null}

      {settings ? (
        <section className="panel">
          <div className="section-head">
            <div>
              <h2>体重记录</h2>
              <p>用于首页最近 7 天体重趋势，误记可以删除。</p>
            </div>
          </div>

          <form className="inline-weight-form" onSubmit={saveWeightLog} noValidate>
            <label>
              <span>日期</span>
              <input type="date" value={weightDate} onChange={(event) => setWeightDate(event.target.value)} />
            </label>
            <label><span>体重 kg</span><input ref={weightInput} type="number" inputMode="decimal" min="30" max="250" step="0.1" value={weightValue} onChange={event => { setWeightValue(event.target.value); setWeightError(""); }} aria-invalid={!!weightError} aria-describedby={weightError ? "weight-record-error" : undefined} /></label>
            <button className="button secondary" type="submit" disabled={weightBusy}>
              <Plus size={16} />
              {weightBusy ? "保存中..." : "保存体重"}
            </button>
          </form>

          {weightError ? <p id="weight-record-error" role="alert" className="field-invalid">{weightError}</p> : null}
          <div className="weight-log-list">
            {weightLogs.length ? (
              weightLogs.map((log) => (
                <div className="weight-log-row" key={log.date}>
                  <div>
                    <strong>{log.weight_kg} kg</strong>
                    <span>{log.date}</span>
                  </div>
                  <button
                    className="mini-action danger"
                    type="button"
                    onClick={() => deleteWeightLog(log)}
                    disabled={deletingWeightDate === log.date}
                  >
                    <Trash2 size={14} />
                    {deletingWeightDate === log.date ? "删除中" : "删除"}
                  </button>
                </div>
              ))
            ) : (
              <p className="empty-text">还没有额外体重记录。保存设置时会自动记录今天体重。</p>
            )}
          </div>
        </section>
      ) : null}

      {/* Mobile #19: logout lives at the bottom of 我的 (with confirmation), not only as the top-bar icon. */}
      <button className="button secondary full settings-logout" type="button" onClick={() => window.dispatchEvent(new Event("fitlog:logout-request"))}>
        <LogOut size={16} />
        退出登录
      </button>

      <DeleteAccountSection />
      <nav className="legal-links settings-legal" aria-label="说明">
        <Link href="/privacy">隐私政策</Link>
        <Link href="/credits">素材署名</Link>
        <Link href="/account-deletion">注销说明</Link>
      </nav>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  limit,
  allowZero
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  limit?: { min: number; max: number; unit: string };
  allowZero?: boolean;
}) {
  const out = Boolean(limit && !(allowZero && value === 0) && (value < limit.min || value > limit.max));
  return (
    <label className={out ? "field-invalid" : undefined}>
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={limit?.min ?? 0}
        max={limit?.max}
        step="0.1"
        value={value}
        aria-invalid={out || undefined}
        onChange={(event) => onChange(cleanNumber(event.target.value))}
      />
      {limit ? <small className="field-hint">{out ? `请填写 ${limit.min}–${limit.max} ${limit.unit}` : `${limit.min}–${limit.max} ${limit.unit}`}</small> : null}
    </label>
  );
}

function cleanNumber(value: string) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
}

function activityLevelDescription(level: ActivityLevel) {
  if (level === "久坐") return " · 多坐少动";
  if (level === "轻度活动") return " · 少量走动";
  if (level === "中等活动") return " · 常走动站立";
  return " · 体力劳动";
}
