"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen as LuBookOpen, ClipboardList, Pause, Play, Plus as LuPlus, Save, Timer as LuTimer, TimerReset, Trash2 } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { ExerciseMedia } from "@/components/ExerciseMedia";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { accountOwner } from "@/lib/client/accountOwner";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { todayLocalDate } from "@/lib/shared/date";
import { recordDateError, TRAINING_LIMITS, validateTrainingInput } from "@/lib/shared/limits";
import { formatTrainingAmount, trainingLogMode } from "@/lib/shared/trainingMode";
import { hasRealExerciseMedia, reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import { resolveCoachVideoForTier } from "@/lib/shared/coachVideo";
import { useCoachVideoAccess } from "@/features/programs/access";
import { trainingPlanDraftStorageKey } from "@/lib/shared/trainingPlan";
import type { Exercise, TrainingLog, TrainingPlanDraft, TrainingTemplate, TrainingType } from "@/lib/shared/types";
import { muscleGroups, trainingTypes } from "@/lib/shared/types";

export type EntryPreset = { owner: number | null; draft: TrainingPlanDraft; message: string };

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
  date: "",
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

export function TrainingEntry({ exercises, preset, onSaved }: {
  exercises: Exercise[];
  preset: EntryPreset | null;
  onSaved: (date: string) => void;
}) {
  const [form, setForm] = useState<FormState>(() => ({ ...defaultForm, date: todayLocalDate() }));
  const today = useLocalToday();
  const previousToday = useRef(today);
  const explicitDate = useRef(false);
  const saving = useRef(false);
  useEffect(() => {
    if (previousToday.current !== today && !explicitDate.current) {
      setForm(current => ({ ...current, date: today }));
    }
    previousToday.current = today;
  }, [today]);
  const [savedDate, setSavedDate] = useState("");
  const [templates, setTemplates] = useState<TrainingTemplate[]>([]);
  const [templateRevision, setTemplateRevision] = useState(0);
  const templateRequest = useRef(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletingTemplateId, setDeletingTemplateId] = useState<number | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerCompleted, setTimerCompleted] = useState(false);

  function fillDraft(draft: TrainingPlanDraft, notice: string) {
    explicitDate.current = true;
    setForm({ ...defaultForm, ...draft });
    setMessage(notice);
    setSavedDate("");
    setError("");
    scrollToForm();
  }

  useEffect(() => {
    if (preset?.owner && preset.owner === accountOwner()) fillDraft(preset.draft, preset.message);
  }, [preset]);

  useEffect(() => {
    const owner = accountOwner();
    if (!owner) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("from") === "plan") {
      const legacy = readTrainingPlanDraft(owner);
      if (legacy) {
        fillDraft(legacy, "已套用计划动作。");
        return;
      }
    }
    const id = Number(params.get("repeat"));
    const date = params.get("date") ?? "";
    if (!params.has("repeat") && date && !recordDateError(date) && date <= todayLocalDate()) {
      explicitDate.current = true;
      setForm(current => ({ ...current, date }));
      scrollToForm();
      return;
    }
    if (!Number.isSafeInteger(id) || !id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const controller = new AbortController();
    async function loadRepeat() {
      try {
        const response = await fetch(apiPath(`/training/logs?month=${date.slice(0, 7)}`), { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted || owner !== accountOwner()) return;
        const log = (data.logs as TrainingLog[] | undefined)?.find(row => row.id === id && row.date === date);
        if (!response.ok || data.user_id !== owner || !log) throw new Error("无法读取这条训练记录，请返回日历重新选择。");
        const { training_type, muscle_group, exercise_name, sets, reps, weight_kg, duration_minutes, note } = log;
        fillDraft({ date: todayLocalDate(), training_type, muscle_group, exercise_name, sets, reps, weight_kg, duration_minutes, note }, `已套用历史记录：${exercise_name}`);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "训练记录加载失败");
      }
    }
    void loadRepeat();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let controller: AbortController;
    async function refresh() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const seq = ++templateRequest.current;
      const owner = accountOwner();
      if (!owner) { setTemplates([]); return; }
      try {
        const response = await fetch(apiPath("/training/templates"), { signal: request.signal, cache: "no-store" });
        const data = await response.json();
        if (seq !== templateRequest.current || request.signal.aborted) return;
        if (accountOwner() !== owner || (response.ok && data.user_id !== owner) || response.status === 401 || response.status === 409) {
          setTemplates([]);
          return;
        }
        if (response.ok && Array.isArray(data.templates)) setTemplates(data.templates);
      } catch { /* An unsuccessful background refresh leaves the current list visible. */ }
    }
    void refresh();
    const stop = subscribeTrainingChanges(refresh);
    return () => { stop(); controller?.abort(); };
  }, [templateRevision]);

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

  const filteredExercises = useMemo(
    () => getExerciseOptions(exercises, form.training_type, form.muscle_group),
    [exercises, form.muscle_group, form.training_type]
  );

  const selectedExercise = useMemo(
    () => filteredExercises.find((exercise) => exercise.name === form.exercise_name) ?? null,
    [filteredExercises, form.exercise_name]
  );
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const selectedCard = reviewedDemoCard(selectedExercise?.name) ?? selectedExercise?.demo_media_url;
  const selectedDemo = useMemo(
    () => (selectedExercise ? resolveCoachVideoForTier(canViewCoachRealVideo, selectedExercise.name, selectedExercise.demo_media_url) : null),
    [selectedExercise, canViewCoachRealVideo]
  );

  const logMode = trainingLogMode(form.training_type, selectedExercise);
  const showLoad = logMode === "load" || (logMode === "reps" && form.weight_kg > 0);
  const modeFor = (log: Pick<TrainingLog, "training_type" | "exercise_name">) =>
    trainingLogMode(log.training_type, exercises.find((exercise) => exercise.name === log.exercise_name && exercise.training_type === log.training_type) ?? exercises.find((exercise) => exercise.name === log.exercise_name));

  async function saveTraining(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    setError("");
    setMessage("");
    // QA #7: only send the fields that make sense for this kind of exercise.
    const payload = {
      ...form,
      weight_kg: showLoad ? form.weight_kg : 0,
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
    const invalid = payload.date > todayLocalDate() ? "不能记录未来日期。" : validateTrainingInput(payload);
    if (invalid) {
      setError(invalid);
      return;
    }
    const owner = accountOwner();
    saving.current = true;
    setBusy(true);

    try {
      const response = await fetch(apiPath("/training/logs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (owner !== accountOwner()) return;
      if (!response.ok) throw new Error(data.error || "保存失败");

      onSaved(payload.date);
      setSavedDate(payload.date);
      setMessage(data.queued ? "训练已保存在本机，联网后同步。" : "训练记录已保存。");
      setForm((current) => ({ ...current, note: "", save_template: false, template_name: "" }));
      if (payload.save_template) setTemplateRevision(n => n + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    if (key === "date") explicitDate.current = true;
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectCategory(trainingType: TrainingType, muscleGroup: string) {
    const [first] = getExerciseOptions(exercises, trainingType, muscleGroup);
    setForm(current => ({
      ...current, training_type: trainingType, muscle_group: muscleGroup, exercise_name: first?.name ?? "",
      duration_minutes: trainingType === current.training_type ? current.duration_minutes : 0,
      weight_kg: trainingLogMode(trainingType, first) === "load" ? current.weight_kg : 0,
      reps: trainingLogMode(trainingType, first) === "hold" && current.reps < 10 ? 30 : current.reps
    }));
  }

  function updateTrainingType(trainingType: TrainingType) {
    selectCategory(trainingType, ["有氧运动", "无氧运动"].includes(trainingType) ? "全身" : form.muscle_group);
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
    setSavedDate("");
    setMessage(`已套用模板：${template.name}`);
    setError("");
    scrollToForm();
  }

  function scrollToForm() {
    // QA2 #13: land on the pre-filled form, not the top of the page three screens above it.
    window.setTimeout(() => document.getElementById("training-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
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
      setTemplateRevision(n => n + 1);
      setTemplates((current) => current.filter((item) => item.id !== template.id));
      setMessage("训练模板已删除。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingTemplateId(null);
    }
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
    <>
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
                  <Trash2 size={14} />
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
            <input type="date" max={today} value={form.date} onChange={(event) => update("date", event.target.value)} />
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
            <select value={form.muscle_group} onChange={(event) => selectCategory(form.training_type, event.target.value)}>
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
              onChange={(event) => {
                const name = event.target.value === "__custom" ? "" : event.target.value;
                const mode = trainingLogMode(form.training_type, filteredExercises.find(item => item.name === name));
                setForm(current => ({ ...current, exercise_name: name, weight_kg: mode === "load" ? current.weight_kg : 0,
                  reps: mode === "hold" && current.reps < 10 ? 30 : current.reps }));
              }}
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
              onChange={(value) => update("duration_minutes", value)}
            />
          </div>
        ) : (
          <div className={`training-metrics-3col${showLoad ? "" : " is-2col"}`} data-testid="training-metrics-3col">
            {showLoad ? (
              <NumberField label={logMode === "reps" ? "额外负重 (kg)" : "重量 (kg)"} max={TRAINING_LIMITS.weight_kg.max} value={form.weight_kg} onChange={(value) => update("weight_kg", value)} />
            ) : null}
            <NumberField label="组数" max={TRAINING_LIMITS.sets.max} value={form.sets} onChange={(value) => update("sets", Math.round(value))} />
            {logMode === "hold" ? (
              <NumberField label="保持 (秒)" max={TRAINING_LIMITS.reps.max} value={form.reps} onChange={(value) => update("reps", Math.round(value))} />
            ) : (
              <NumberField label={logMode === "reps" ? "次数 (徒手)" : "次数"} max={TRAINING_LIMITS.reps.max} value={form.reps} onChange={(value) => update("reps", Math.round(value))} />
            )}
          </div>
        )}

        {message ? <div className="inline-message" role="status">
          {message} {savedDate && <Link href={`/training?date=${savedDate}#training-history`}>查看训练记录</Link>}
        </div> : null}
        {error ? <ErrorBlock message={error} /> : null}

        <div className="sticky-save-bar">
          <button className="button primary full" type="submit" disabled={busy}>
            <Save size={16} />
            {busy ? "保存中..." : "保存训练记录"}
          </button>
        </div>

        {/* 紧凑单行组间休息计时条 */}
        <div className="rest-timer is-compact-bar">
          <div className="rest-timer-head">
            <div className="rest-timer-inline-title">
              <span><Icon as={LuTimer} /> 组间休息</span>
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
                  <Pause size={14} />
                </button>
              ) : timerRemaining > 0 ? (
                <button className="icon-button ghost tiny-icon-btn" type="button" onClick={resumeTimer} aria-label="继续计时器">
                  <Play size={14} />
                </button>
              ) : null}
              <button className="icon-button ghost tiny-icon-btn" type="button" onClick={resetTimer} aria-label="重置计时器">
                <TimerReset size={14} />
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
          <summary><Icon as={LuPlus} /> 选填：时长 / 训练备注 / 存为常用模板 ▾</summary>
          <div className="training-optional-body">
            {logMode !== "timed" ? (
              <NumberField
                max={TRAINING_LIMITS.duration_minutes.max}
                label="时长（分钟，选填）"
                value={form.duration_minutes}
                placeholder="不填则不计入近7天时长"
                onChange={(value) => update("duration_minutes", value)}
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
              <span><Icon as={LuBookOpen} /> 动作要领与图解：{selectedExercise.name}</span>
              <small>{selectedExercise.suggested_sets} · <span className="ds-nowrap">{selectedExercise.suggested_reps} · 展开 ▾</span></small>
            </summary>
            <div className="selected-exercise">
              <div className="selected-exercise-head">
                <strong>{selectedExercise.name}</strong>
                <span>{selectedExercise.suggested_sets} · {selectedExercise.suggested_reps} · {selectedExercise.equipment}</span>
                <p>{selectedExercise.tips}</p>
              </div>
              {selectedDemo ? (
                <div className="selected-exercise-media">
                  <ExerciseMedia key={selectedDemo.gifUrl} url={selectedDemo.gifUrl} alt={`${selectedExercise.name} 动态演示`} sizesAttr="(min-width: 1024px) 360px, 92vw" />
                </div>
              ) : hasRealExerciseMedia(selectedCard) ? (
                <div className="selected-exercise-media">
                  <ExerciseMedia url={selectedCard!} alt={`${selectedExercise.name} 动作教学图`} sizesAttr="(min-width: 1024px) 360px, 92vw" />
                </div>
              ) : (
                reviewedDemoCard(selectedExercise.name) === "" ? <p>暂无同器械示范。{selectedExercise.steps}</p> : <ExerciseGuide exercise={selectedExercise} compact />
              )}
            </div>
          </details>
        ) : null}
      </form>
    </>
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

function readTrainingPlanDraft(owner: number): TrainingPlanDraft | null {
  const raw = window.localStorage.getItem(trainingPlanDraftStorageKey);
  if (!raw) return null;

  window.localStorage.removeItem(trainingPlanDraftStorageKey);

  try {
    const draft = JSON.parse(raw) as Partial<TrainingPlanDraft> & { owner_id?: number };
    if (draft.owner_id !== owner) return null;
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
