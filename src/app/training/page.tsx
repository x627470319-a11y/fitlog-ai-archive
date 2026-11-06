"use client";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, ClipboardList, Library, Pause, Play, RotateCcw, Save, TimerReset, Trash2, Trophy } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { formatTrainingAmount, trainingLogMode } from "@/lib/shared/trainingMode";
import { PageHeader } from "@/components/PageHeader";
import { TrainingViews } from "@/components/TrainingViews";
import { WorkoutReminderTrigger } from "@/components/WorkoutReminder";
import { findNfcStickerByKey } from "@/features/nfc/nfcKitData";
import "@/features/nfc/nfc.css";
import { MyProgramToday } from "@/features/programs/MyProgramToday";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import { formatLocalDate, todayLocalDate } from "@/lib/shared/date";
import { TRAINING_LIMITS, validateTrainingInput } from "@/lib/shared/limits";
import { countTrainingSessions, formatVolumeKg } from "@/lib/shared/trainingStats";
import { hasRealExerciseMedia } from "@/lib/shared/exerciseDemo";
import { trainingPlanDraftStorageKey } from "@/lib/shared/trainingPlan";
import type { Exercise, TrainingLog, TrainingPlanDraft, TrainingTemplate, TrainingType } from "@/lib/shared/types";
import { muscleGroups, trainingTypes } from "@/lib/shared/types";

type FormState = {
  date: string;
  training_type: TrainingType;
  muscle_group: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  duration_minutes: number;
  note: string;
  save_template: boolean;
  template_name: string;
};

const defaultForm: FormState = {
  date: todayLocalDate(),
  training_type: "力量训练",
  muscle_group: "胸",
  exercise_name: "杠铃卧推",
  sets: 4,
  reps: 8,
  weight_kg: 0,
  // QA #7: no default duration; strength sets are not timed unless the user enters minutes.
  duration_minutes: 0,
  note: "",
  save_template: false,
  template_name: ""
};

const weeklyTargetMuscles = ["胸", "背", "肩", "腿", "臀", "核心"];

export default function TrainingPage() {
  const [form, setForm] = useState<FormState>(defaultForm);
  const [exercises, setExercises] = useState<Exercise[]>(() => readSwrCacheInitial<Exercise[]>("exercises:all", []));
  const [logs, setLogs] = useState<TrainingLog[]>(() => readSwrCacheInitial<TrainingLog[]>("training:logs", []));
  const [templates, setTemplates] = useState<TrainingTemplate[]>(() => readSwrCacheInitial<TrainingTemplate[]>("training:templates", []));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState<number | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerCompleted, setTimerCompleted] = useState(false);
  const [showTrainingGuide, setShowTrainingGuide] = useState(false);
  const [nfcBanner, setNfcBanner] = useState<{ code: string; title: string; exName: string } | null>(null);

  useEffect(() => {
    loadData();
    try {
      if (window.localStorage.getItem("fitlog_training_guide_dismissed_v1") === "1") {
        setShowTrainingGuide(false);
      }
    } catch { /* ignore */ }
  }, []);

  function dismissTrainingGuide() {
    setShowTrainingGuide(false);
    try {
      window.localStorage.setItem("fitlog_training_guide_dismissed_v1", "1");
    } catch { /* ignore */ }
  }

  function toggleTrainingGuide() {
    setShowTrainingGuide((prev) => {
      const next = !prev;
      try {
        if (next) window.localStorage.removeItem("fitlog_training_guide_dismissed_v1");
        else window.localStorage.setItem("fitlog_training_guide_dismissed_v1", "1");
      } catch { /* ignore */ }
      return next;
    });
  }

  useEffect(() => {
    if (!timerRunning || timerRemaining <= 0) {
      if (timerRunning && timerRemaining <= 0) {
        setTimerRunning(false);
        setTimerCompleted(true);
        setMessage("休息结束，可以开始下一组。");
        window.navigator.vibrate?.([180, 80, 180]);
      }
      return;
    }

    const id = window.setInterval(() => {
      setTimerRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(id);
  }, [timerRemaining, timerRunning]);

  async function loadData() {
    const cachedEx = readSwrCache<Exercise[]>("exercises:all");
    const cachedLogs = readSwrCache<TrainingLog[]>("training:logs");
    const cachedTemplates = readSwrCache<TrainingTemplate[]>("training:templates");
    if (cachedEx) setExercises(cachedEx);
    if (cachedLogs) setLogs(cachedLogs);
    if (cachedTemplates) setTemplates(cachedTemplates);

    const [exerciseResponse, logsResponse, templateResponse] = await Promise.all([
      fetch(apiPath("/exercises")),
      fetch(apiPath("/training/logs")),
      fetch(apiPath("/training/templates"))
    ]);
    const exerciseData = await exerciseResponse.json();
    const logsData = await logsResponse.json();
    const templateData = await templateResponse.json();
    const nextEx = (exerciseData.exercises ?? []) as Exercise[];
    const nextLogs = (logsData.logs ?? []) as TrainingLog[];
    const nextTemplates = (templateData.templates ?? []) as TrainingTemplate[];
    setExercises(nextEx);
    setLogs(nextLogs);
    setTemplates(nextTemplates);
    writeSwrCache("exercises:all", nextEx);
    writeSwrCache("training:logs", nextLogs);
    writeSwrCache("training:templates", nextTemplates);

    try {
      const sp = new URLSearchParams(window.location.search);
      const nfcKey = sp.get("nfc");
      if (nfcKey) {
        const sticker = findNfcStickerByKey(nfcKey);
        const exParam = sp.get("ex") || "坡度快走";
        const isCardio = sp.get("type") === "有氧" || nfcKey === "cardio_treadmill";
        setForm((current) => ({
          ...current,
          date: todayLocalDate(),
          training_type: isCardio ? "有氧运动" : "力量训练",
          muscle_group: isCardio ? "全身" : current.muscle_group,
          exercise_name: exParam,
          duration_minutes: isCardio ? 30 : 0,
          note: `来自 ${sticker?.code ?? "#07"} NFC 贴纸碰一碰直达打卡`
        }));
        setNfcBanner({
          code: sticker?.code ?? "#07",
          title: sticker?.title ?? "有氧燃脂 · 跑步机/爬坡机",
          exName: exParam
        });
        setMessage(`📳 NFC 感应已触发：已自动预填「${exParam} · 30 分钟」，点击下方保存即可打卡。`);
        scrollToForm();
      }
    } catch { /* ignore */ }

    const planDraft = readTrainingPlanDraft();
    if (planDraft) {
      setForm((current) => ({
        ...current,
        ...planDraft,
        save_template: false,
        template_name: ""
      }));
      setMessage("已套用智能训练计划动作，请确认重量和次数后保存。");
      setError("");
      scrollToForm();
    }
  }

  const filteredExercises = useMemo(
    () => getExerciseOptions(exercises, form.training_type, form.muscle_group),
    [exercises, form.muscle_group, form.training_type]
  );

  const selectedExercise = useMemo(
    () => filteredExercises.find((exercise) => exercise.name === form.exercise_name) ?? null,
    [filteredExercises, form.exercise_name]
  );

  useEffect(() => {
    if (!exercises.length) return;

    setForm((current) => {
      const options = getExerciseOptions(exercises, current.training_type, current.muscle_group);
      if (!options.length) {
        return current.exercise_name ? { ...current, exercise_name: "" } : current;
      }

      return options.some((exercise) => exercise.name === current.exercise_name)
        ? current
        : { ...current, exercise_name: options[0].name };
    });
  }, [exercises, form.muscle_group, form.training_type]);

  const logMode = trainingLogMode(form.training_type, selectedExercise);
  const modeFor = (log: Pick<TrainingLog, "training_type" | "exercise_name">) =>
    trainingLogMode(log.training_type, exercises.find((exercise) => exercise.name === log.exercise_name && exercise.training_type === log.training_type) ?? exercises.find((exercise) => exercise.name === log.exercise_name));

  useEffect(() => {
    // Holds are logged in seconds; don't carry "8 reps" over as "8 seconds".
    if (logMode === "hold") setForm((current) => (current.reps < 10 ? { ...current, reps: 30 } : current));
  }, [logMode]);

  const weeklyLogs = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 6);
    // QA2 #12: local date, not UTC (toISOString shifted the window by a day before 08:00 in UTC+8).
    const cutoffText = formatLocalDate(cutoff);
    return logs.filter((log) => log.date >= cutoffText);
  }, [logs]);

  const weeklyMuscles = useMemo(() => {
    const counts = new Map<string, number>();
    weeklyLogs.forEach((log) => counts.set(log.muscle_group, (counts.get(log.muscle_group) ?? 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [weeklyLogs]);

  const weeklyVolume = useMemo(
    () => weeklyLogs.reduce((sum, log) => sum + log.sets * log.reps * log.weight_kg, 0),
    [weeklyLogs]
  );

  const missingMuscles = useMemo(() => {
    const covered = new Set(weeklyLogs.map((log) => log.muscle_group));
    return weeklyTargetMuscles.filter((muscle) => !covered.has(muscle));
  }, [weeklyLogs]);

  const personalRecords = useMemo(() => {
    const byExercise = new Map<string, { exercise: string; maxWeight: number; maxVolume: number; lastDate: string }>();
    for (const log of logs) {
      const current = byExercise.get(log.exercise_name) ?? {
        exercise: log.exercise_name,
        maxWeight: 0,
        maxVolume: 0,
        lastDate: log.date
      };
      current.maxWeight = Math.max(current.maxWeight, log.weight_kg);
      current.maxVolume = Math.max(current.maxVolume, log.sets * log.reps * log.weight_kg);
      current.lastDate = log.date > current.lastDate ? log.date : current.lastDate;
      byExercise.set(log.exercise_name, current);
    }

    return Array.from(byExercise.values())
      .filter((record) => record.maxWeight > 0 || record.maxVolume > 0)
      .sort((a, b) => b.maxVolume - a.maxVolume)
      .slice(0, 5);
  }, [logs]);

  async function saveTraining(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    // QA #7: only send the fields that make sense for this kind of exercise.
    const payload = {
      ...form,
      weight_kg: logMode === "load" ? form.weight_kg : 0,
      sets: logMode === "timed" ? 1 : form.sets,
      reps: logMode === "timed" ? 0 : form.reps
    };
    if (logMode === "timed" && payload.duration_minutes <= 0) {
      setError("请填写训练时长（分钟）。");
      return;
    }
    if (logMode !== "timed" && (payload.sets <= 0 || payload.reps <= 0)) {
      setError(logMode === "hold" ? "请填写组数和每组保持的秒数。" : "请填写组数和次数。");
      return;
    }
    // QA2 #1: same sanity limits as the API (e.g. 99999 kg used to be saved).
    const invalid = validateTrainingInput(payload);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);

    try {
      const response = await fetch(apiPath("/training/logs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存失败");

      setMessage("训练记录已保存。");
      setForm((current) => ({ ...current, note: "", save_template: false, template_name: "" }));
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateTrainingType(trainingType: TrainingType) {
    // QA2 #11: minutes typed for cardio must not ride along into a strength log (and vice versa).
    setForm((current) => ({
      ...current,
      training_type: trainingType,
      muscle_group: ["有氧运动", "无氧运动"].includes(trainingType) ? "全身" : current.muscle_group,
      duration_minutes: trainingType === current.training_type ? current.duration_minutes : 0
    }));
  }

  function applyTemplate(template: TrainingTemplate) {
    setForm((current) => ({
      ...current,
      training_type: template.training_type,
      muscle_group: template.muscle_group,
      exercise_name: template.exercise_name,
      sets: template.sets,
      reps: template.reps,
      weight_kg: template.weight_kg,
      duration_minutes: template.duration_minutes,
      note: template.note,
      save_template: false,
      template_name: template.name
    }));
    setMessage(`已套用模板：${template.name}`);
    setError("");
    scrollToForm();
  }

  function scrollToForm() {
    // QA2 #13: land on the pre-filled form, not the top of the page three screens above it.
    window.setTimeout(() => document.getElementById("training-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
  }

  function reuseLog(log: TrainingLog) {
    setForm((current) => ({
      ...current,
      date: todayLocalDate(),
      training_type: log.training_type,
      muscle_group: log.muscle_group,
      exercise_name: log.exercise_name,
      sets: log.sets,
      reps: log.reps,
      weight_kg: log.weight_kg,
      duration_minutes: log.duration_minutes,
      note: log.note,
      save_template: false,
      template_name: ""
    }));
    setMessage(`已套用历史记录：${log.exercise_name}`);
    setError("");
    scrollToForm();
  }

  async function deleteTraining(log: TrainingLog) {
    if (!window.confirm(`删除 ${log.date} 的「${log.exercise_name}」训练记录？`)) return;

    setDeletingId(log.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiPath(`/training/logs/${log.id}`), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "删除失败");
      setMessage("训练记录已删除，首页热量差会同步更新。");
      await loadData();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingId(null);
    }
  }

  async function deleteTemplate(template: TrainingTemplate) {
    if (!window.confirm(`删除训练模板「${template.name}」？`)) return;

    setDeletingTemplateId(template.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiPath(`/training/templates/${template.id}`), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "删除失败");
      setTemplates((current) => current.filter((item) => item.id !== template.id));
      setMessage("训练模板已删除。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingTemplateId(null);
    }
  }

  function applyProgramExercise(draft: TrainingPlanDraft, label: string) {
    setForm((current) => ({ ...current, ...draft, save_template: false, template_name: "" }));
    setMessage(`已套用名师计划动作：${label}，请确认重量和次数后保存。`);
    setError("");
    window.setTimeout(() => document.querySelector("form.panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  }

  function startTimer(seconds = timerSeconds) {
    setTimerSeconds(seconds);
    setTimerRemaining(seconds);
    setTimerRunning(true);
    setTimerCompleted(false);
  }

  function pauseTimer() {
    setTimerRunning(false);
  }

  function resumeTimer() {
    if (timerRemaining > 0) {
      setTimerRunning(true);
      setTimerCompleted(false);
    }
  }

  function resetTimer() {
    setTimerRemaining(0);
    setTimerRunning(false);
    setTimerCompleted(false);
  }

  const timerProgress =
    timerSeconds > 0 && timerRemaining > 0
      ? Math.min(100, Math.round(((timerSeconds - timerRemaining) / timerSeconds) * 100))
      : 0;

  return (
    <div className="page-stack">
      <header className="gym-compact-header" data-testid="training-compact-header" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px", padding: "6px 10px", borderRadius: "14px", background: "var(--surface, #fff)", border: "1px solid var(--line, #e2e7ee)" }}>
        <TrainingViews active="records" />
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", minWidth: 0 }}>
          <WorkoutReminderTrigger />
          <Link className="gym-compact-pill" href="/exercises" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px", padding: "6px 10px", borderRadius: "999px", border: "1px solid var(--line, #d5dce4)", background: "var(--surface-muted, #f4f6f9)", color: "var(--ink, #1e242b)", fontSize: "12px", fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, lineHeight: 1.2 }}>
            <Library size={14} /> 动作库
          </Link>
          <button
            type="button"
            data-testid="training-guide-reopen"
            onClick={toggleTrainingGuide}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px", padding: "6px 10px", borderRadius: "999px", border: "1px solid rgba(255, 106, 26, 0.45)", background: showTrainingGuide ? "rgba(255, 106, 26, 0.14)" : "var(--surface-muted, #f4f6f9)", color: showTrainingGuide ? "#c94700" : "var(--ink, #1e242b)", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, lineHeight: 1.2 }}
          >
            ❓ 玩法引导
          </button>
        </div>
      </header>

      {nfcBanner ? (
        <section className="nfc-wakeup-banner" data-testid="nfc-wakeup-banner" role="status">
          <div className="nfc-wakeup-top">
            <div className="nfc-wakeup-title">
              <span>📳 NFC 感应已触发：已自动定位【{nfcBanner.code} {nfcBanner.title}】</span>
            </div>
            <button type="button" className="nfc-wakeup-close" onClick={() => setNfcBanner(null)}>✕ 收起</button>
          </div>
          <p className="nfc-wakeup-desc">
            已自动切换为 <b>「有氧运动 · {nfcBanner.exName}（30 分钟）」</b> 并滚动至录入面板，确认时长后点击「保存训练记录」即可完成今日有氧打卡！
          </p>
        </section>
      ) : null}

      {showTrainingGuide ? (
        <section data-testid="training-beginner-guide" style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "11px 13px", borderRadius: "14px", background: "linear-gradient(145deg, #fffaf5 0%, #fff3e6 100%)", border: "1px solid rgba(255, 106, 26, 0.35)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <strong style={{ fontSize: "13px", fontWeight: 800, color: "#181c22" }}>👋 训练记录快速上手：点今日计划动作或下方表单直接记组数，保存后自动开启组间休息倒计时</strong>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px", paddingTop: "4px", borderTop: "1px dashed rgba(255, 106, 26, 0.25)" }}>
            <span style={{ fontSize: "12px", color: "#654328", fontWeight: 600 }}>💡 熟悉后可关闭此引导，下次打开首屏直达今日训练录入（随时点 ❓ 重看）</span>
            <button type="button" data-testid="training-guide-dismiss" onClick={dismissTrainingGuide} style={{ padding: "5px 12px", borderRadius: "999px", border: "none", background: "#1b2026", color: "#fff", fontSize: "12px", fontWeight: 800, cursor: "pointer" }}>
              ✕ 我熟悉了，收起引导
            </button>
          </div>
        </section>
      ) : null}

      {/* 名师计划（内测）：今天要练的动作，点「记录」填到下面的表单 */}
      <MyProgramToday variant="training" logs={logs} exercises={exercises} onRecord={applyProgramExercise} />

      {templates.length ? (
        <section className="training-template-strip" data-testid="training-template-strip" aria-label="快捷训练模板">
          <span className="template-strip-label"><ClipboardList size={14} /> 快捷模板</span>
          <div className="template-strip-scroll">
            {templates.slice(0, 10).map((template) => (
              <div className="template-chip" key={template.id}>
                <button className="template-chip-main" type="button" onClick={() => applyTemplate(template)}>
                  <strong>{template.name}</strong>
                  <span>{formatTrainingAmount(modeFor(template), template)}</span>
                </button>
                <button
                  className="template-chip-del"
                  type="button"
                  aria-label={`删除模板 ${template.name}`}
                  onClick={() => deleteTemplate(template)}
                  disabled={deletingTemplateId === template.id}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Mobile #4: compact 2-col + 3-col record form first, optional fields & exercise media folded. */}
      <form className="panel training-compact-form" id="training-form" onSubmit={saveTraining} noValidate>
        <div className="section-head compact-form-head">
          <h2>新增训练</h2>
          <span className="muted-inline">选动作填组次即可打卡</span>
        </div>

        <div className="form-grid two compact-2col-mobile">
          <label>
            <span>日期</span>
            <input type="date" value={form.date} onChange={(event) => update("date", event.target.value)} />
          </label>
          <label>
            <span>训练类型</span>
            <select value={form.training_type} onChange={(event) => updateTrainingType(event.target.value as TrainingType)}>
              {trainingTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>肌肉群</span>
            <select value={form.muscle_group} onChange={(event) => update("muscle_group", event.target.value)}>
              {muscleGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>动作</span>
            <select
              value={selectedExercise ? selectedExercise.name : "__custom"}
              onChange={(event) => update("exercise_name", event.target.value === "__custom" ? "" : event.target.value)}
            >
              {filteredExercises.map((exercise) => (
                <option key={exercise.id} value={exercise.name}>
                  {exercise.name}
                </option>
              ))}
              <option value="__custom">自定义动作</option>
            </select>
          </label>
          {!selectedExercise ? (
            <label style={{ gridColumn: "1 / -1" }}>
              <span>自定义动作名</span>
              <input value={form.exercise_name} onChange={(event) => update("exercise_name", event.target.value)} placeholder="例如：壶铃摆动" />
            </label>
          ) : null}
        </div>

        {/* 重量 + 组数 + 次数 单行三列紧凑排列 */}
        {logMode === "timed" ? (
          <div className="training-metrics-row is-timed">
            <NumberField
              max={TRAINING_LIMITS.duration_minutes.max}
              label="时长（分钟）"
              value={form.duration_minutes}
              placeholder="例如 30"
              onChange={(value) => update("duration_minutes", Math.round(value))}
            />
          </div>
        ) : (
          <div className={`training-metrics-3col${logMode === "load" ? "" : " is-2col"}`} data-testid="training-metrics-3col">
            {logMode === "load" ? (
              <NumberField label="重量 (kg)" max={TRAINING_LIMITS.weight_kg.max} value={form.weight_kg} onChange={(value) => update("weight_kg", value)} />
            ) : null}
            <NumberField label="组数" max={TRAINING_LIMITS.sets.max} value={form.sets} onChange={(value) => update("sets", Math.round(value))} />
            {logMode === "hold" ? (
              <NumberField label="保持 (秒)" max={TRAINING_LIMITS.reps.max} value={form.reps} onChange={(value) => update("reps", Math.round(value))} />
            ) : (
              <NumberField label={logMode === "reps" ? "次数 (徒手)" : "次数"} max={TRAINING_LIMITS.reps.max} value={form.reps} onChange={(value) => update("reps", Math.round(value))} />
            )}
          </div>
        )}

        {message ? <div className="inline-message">{message}</div> : null}
        {error ? <ErrorBlock message={error} /> : null}

        <div className="sticky-save-bar">
          <button className="button primary full" type="submit" disabled={busy}>
            <Save size={17} />
            {busy ? "保存中..." : "保存训练记录"}
          </button>
        </div>

        {/* 紧凑单行组间休息计时条 */}
        <div className="rest-timer is-compact-bar">
          <div className="rest-timer-head">
            <div className="rest-timer-inline-title">
              <span>⏱ 组间休息</span>
              <strong>{formatTimer(timerRemaining || timerSeconds)}</strong>
              <em className={timerCompleted ? "timer-status done" : timerRunning ? "timer-status running" : "timer-status"}>
                {timerCompleted ? "休息结束" : timerRunning ? "计时中" : timerRemaining > 0 ? "已暂停" : "点秒数开始"}
              </em>
            </div>
            <div className="timer-actions">
              {[60, 90, 120, 180].map((seconds) => (
                <button className="button secondary tiny-timer-btn" type="button" key={seconds} onClick={() => startTimer(seconds)}>
                  {seconds}s
                </button>
              ))}
              {timerRunning ? (
                <button className="icon-button ghost tiny-icon-btn" type="button" onClick={pauseTimer} aria-label="暂停计时器">
                  <Pause size={15} />
                </button>
              ) : timerRemaining > 0 ? (
                <button className="icon-button ghost tiny-icon-btn" type="button" onClick={resumeTimer} aria-label="继续计时器">
                  <Play size={15} />
                </button>
              ) : null}
              <button className="icon-button ghost tiny-icon-btn" type="button" onClick={resetTimer} aria-label="重置计时器">
                <TimerReset size={15} />
              </button>
            </div>
          </div>
          {(timerRunning || timerRemaining > 0 || timerCompleted) ? (
            <div className="timer-progress" aria-hidden="true">
              <span style={{ width: `${timerCompleted ? 100 : timerProgress}%` }} />
            </div>
          ) : null}
        </div>

        {/* 选填项（时长、备注、保存模板）默认收起 */}
        <details className="training-optional-fold" data-testid="training-optional-fold">
          <summary>➕ 选填：时长 / 训练备注 / 存为常用模板 ▾</summary>
          <div className="training-optional-body">
            {logMode !== "timed" ? (
              <NumberField
                max={TRAINING_LIMITS.duration_minutes.max}
                label="时长（分钟，选填）"
                value={form.duration_minutes}
                placeholder="不填则不计入本周时长"
                onChange={(value) => update("duration_minutes", Math.round(value))}
              />
            ) : null}
            <label>
              <span>备注</span>
              <textarea value={form.note} onChange={(event) => update("note", event.target.value)} rows={2} placeholder="训练感受、RPE、疼痛或下次调整" />
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={form.save_template} onChange={(event) => update("save_template", event.target.checked)} />
              <span>保存为训练模板</span>
            </label>
            {form.save_template ? (
              <label>
                <span>模板名称</span>
                <input
                  value={form.template_name}
                  onChange={(event) => update("template_name", event.target.value)}
                  placeholder={form.exercise_name || "例如：胸部主训练"}
                />
              </label>
            ) : null}
          </div>
        </details>

        {/* 当前所选动作教学图解默认收起，避免撑高表单 */}
        {selectedExercise ? (
          <details className="selected-exercise-fold" data-testid="selected-exercise-fold">
            <summary>
              <span>📖 动作要领与图解：{selectedExercise.name}</span>
              <small>{selectedExercise.suggested_sets} · {selectedExercise.suggested_reps} · 展开 ▾</small>
            </summary>
            <div className="selected-exercise">
              <div className="selected-exercise-head">
                <strong>{selectedExercise.name}</strong>
                <span>{selectedExercise.suggested_sets} · {selectedExercise.suggested_reps} · {selectedExercise.equipment}</span>
                <p>{selectedExercise.tips}</p>
              </div>
              {hasRealExerciseMedia(selectedExercise.demo_media_url) ? (
                <div className="selected-exercise-media">
                  <ExerciseMedia url={selectedExercise.demo_media_url!} alt={`${selectedExercise.name} 动作教学图`} sizesAttr="(min-width: 1024px) 360px, 92vw" />
                </div>
              ) : (
                <ExerciseGuide exercise={selectedExercise} compact />
              )}
            </div>
          </details>
        ) : null}
      </form>

      <section className="metric-grid training-stats">
        <div className="metric-card tone-green">
          <span>本周训练</span>
          <strong title="同一天的多个动作算一次训练">{countTrainingSessions(weeklyLogs)}<small>次</small></strong>
        </div>
        <div className="metric-card tone-orange">
          <span>本周时长</span>
          <strong>{weeklyLogs.reduce((sum, log) => sum + log.duration_minutes, 0)}<small>分钟</small></strong>
        </div>
        <div className="metric-card">
          <span>本周容量</span>
          <strong>{formatVolumeKg(weeklyVolume)}<small>kg</small></strong>
        </div>
      </section>

      <details className="panel dashboard-details compact-fold" data-testid="training-stats-fold">
        <summary>
          <span>🏆 本周部位覆盖与动作最大重量 PR</span>
          <small>点击展开</small>
        </summary>
        <div className="dashboard-details-body">
          <div className="coverage-grid">
            {weeklyMuscles.length ? (
              weeklyMuscles.map(([muscle, count]) => (
                <div key={muscle}>
                  <span>{muscle}</span>
                  <strong>{count}</strong>
                </div>
              ))
            ) : (
              <p className="empty-text">本周还没有训练记录</p>
            )}
          </div>
          <div className="tag-row">
            {missingMuscles.length ? missingMuscles.map((muscle) => <span key={muscle}>建议补 {muscle}</span>) : <span>主要部位本周都有覆盖</span>}
          </div>
          {personalRecords.length ? (
            <div className="record-grid">
              {personalRecords.map((record) => (
                <div key={record.exercise}>
                  <strong>{record.exercise}</strong>
                  <span>最大重量 {record.maxWeight} kg</span>
                  <small>最大容量 {Math.round(record.maxVolume)} kg · {record.lastDate}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-text">记录重量后会显示你的动作 PR 和最大训练容量。</p>
          )}
        </div>
      </details>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>训练历史</h2>
            <p>最近 60 条记录</p>
          </div>
        </div>
        <div className="list-stack">
          {logs.length ? (
            logs.map((log) => (
              <div className="list-row tall" key={log.id}>
                <div>
                  <strong>{log.exercise_name}</strong>
                  <span>{log.date} · {log.training_type} · {log.muscle_group}</span>
                  <small>
                    {formatTrainingAmount(modeFor(log), log)}
                  </small>
                </div>
                <div className="history-actions">
                  <button className="mini-action primary" type="button" onClick={() => reuseLog(log)}>
                    <RotateCcw size={14} />
                    再练一次
                  </button>
                  <button className="mini-action danger" type="button" onClick={() => deleteTraining(log)} disabled={deletingId === log.id}>
                    <Trash2 size={14} />
                    {deletingId === log.id ? "删除中" : "删除"}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-text">还没有训练记录</p>
          )}
        </div>
      </section>
    </div>
  );
}

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function getExerciseOptions(exercises: Exercise[], trainingType: TrainingType, muscleGroup: string) {
  return exercises.filter(
    (exercise) =>
      exercise.training_type === trainingType &&
      (muscleGroup === "全身" ||
        exercise.muscle_group === muscleGroup ||
        (muscleGroup === "手臂" && ["二头", "三头"].includes(exercise.muscle_group)))
  );
}

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  max
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  max?: number;
}) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        max={max}
        step="0.5"
        value={placeholder && !value ? "" : value}
        placeholder={placeholder}
        onChange={(event) => onChange(cleanNumber(event.target.value))}
      />
    </label>
  );
}

function cleanNumber(value: string) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : 0;
}

function readTrainingPlanDraft(): TrainingPlanDraft | null {
  const raw = window.localStorage.getItem(trainingPlanDraftStorageKey);
  if (!raw) return null;

  window.localStorage.removeItem(trainingPlanDraftStorageKey);

  try {
    const draft = JSON.parse(raw) as Partial<TrainingPlanDraft>;
    const trainingType = trainingTypes.includes(draft.training_type as TrainingType)
      ? (draft.training_type as TrainingType)
      : "力量训练";
    const exerciseName = typeof draft.exercise_name === "string" ? draft.exercise_name.trim() : "";
    if (!exerciseName) return null;

    return {
      date: typeof draft.date === "string" && draft.date ? draft.date : todayLocalDate(),
      training_type: trainingType,
      muscle_group: typeof draft.muscle_group === "string" && draft.muscle_group ? draft.muscle_group : "全身",
      exercise_name: exerciseName,
      sets: cleanNumber(String(draft.sets ?? 0)),
      reps: cleanNumber(String(draft.reps ?? 0)),
      weight_kg: cleanNumber(String(draft.weight_kg ?? 0)),
      duration_minutes: cleanNumber(String(draft.duration_minutes ?? 0)),
      note: typeof draft.note === "string" ? draft.note.slice(0, 500) : ""
    };
  } catch {
    return null;
  }
}
