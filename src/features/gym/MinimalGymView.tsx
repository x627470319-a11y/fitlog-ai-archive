"use client";
import { completeCtaState } from "./completeCta";
import { Icon } from "@/components/ui/Icon";
import { Building2 as LuBuilding2, Clapperboard as LuClapperboard, Flame as LuFlame, Hourglass as LuHourglass, Lightbulb as LuLightbulb, MapPin as LuMapPin, PersonStanding as LuPersonStanding, Target as LuTarget } from "lucide-react";

import { useEffect, useRef, useState } from "react";
import {
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { resolveCoachVideo } from "@/lib/shared/coachVideo";
import { NoDemoCard } from "./NoDemoCard";
import { MuscleNavigator } from "./MuscleNavigator";
import { FocusTrainingMode } from "./FocusTrainingMode";
import { GymHeaderNav } from "@/components/GymHeaderNav";
import { formatWorkoutClock } from "./workoutClock";
import { programExerciseMatchesLog, type UserProgramExercise } from "@/lib/shared/programs";
import type { TrainingLog } from "@/lib/shared/types";
import { formatSetLoad } from "@/lib/shared/trainingMode";
import { useCoachVideoAccess } from "@/features/programs/access";
import { setsForExercise } from "./completedSets";
import { demoBadgeLabel } from "./demoBadge";
import type { GymEquipment, GymLogMode, GymMachine, GymMuscleFilterId } from "./demo";

export type MinimalStepItem = {
  id: string;
  name: string;
  /** Canonical exercise name (program exercise_name) — media fallback when the display name has no demo. */
  exerciseName?: string;
  prescription?: UserProgramExercise;
  machineId: string;
  machineName: string;
  muscleBadge: string;
  targetSets: number;
  doneSets: number;
  targetReps: string;
  /** From the exercise data (equipment 自重 → "reps"): only "load" moves show the weight dial. Defaults to "load". */
  mode?: GymLogMode;
  defaultWeight: number;
  defaultReps: number;
  coachNote?: string;
  /** Muscle group from the exercise data, used when logging (e.g. 胸 for 俯卧撑). */
  muscleGroup?: string | null;
  /** The user's real last logged set, e.g. "上次训练：自重 × 12 次"; hidden when null. */
  lastSetText?: string | null;
};

export type MinimalGymViewProps = {
  dayTitle: string;
  programTitle?: string;
  notice?: string | null;
  onDismissNotice?: () => void;
  workoutElapsedSec: number;
  workoutRunning: boolean;
  workoutPaused: boolean;
  onToggleWorkoutTimer: () => void;
  /** Manual start (no auto timing): starts/resumes the session clock without toggling. */
  onStartWorkoutTimer: () => void;
  onEndWorkout: () => void;
  onSwitchToFullVenue: (targetView?: "3d" | "2d" | "list") => void;
  steps: MinimalStepItem[];
  activeStepIndex: number;
  onSelectStep: (idx: number) => void;
  weight: number;
  reps: number;
  onChangeWeight: (next: number) => void;
  onChangeReps: (next: number) => void;
  onCompleteSet: () => void;
  restTimer: { until: number; total: number; label: string } | null;
  restRemaining: number;
  onAdjustRest: (deltaSec: number) => void;
  onSkipRest: () => void;
  completedSetsLog: Array<{ setNum: number; mode?: GymLogMode; weight: number; reps: number; timeLabel: string; exerciseName: string; log: TrainingLog }>;
  machines: readonly (GymMachine | GymEquipment)[];
  selectedMuscle: GymMuscleFilterId;
  selectedSubMuscle: string;
  activeMachineId: string | null;
  activeActionId: string;
  onSelectMuscle: (m: GymMuscleFilterId, subMuscle?: string) => void;
  onSelectSubMuscle: (sub: string) => void;
  onPickMachineAction: (machineId: string, actionId: string, actionName: string) => void;
  defaultDrawerOpen?: boolean;
  defaultVideoExpanded?: boolean;
  /** False while the venue layout is still loading: the log button is disabled instead of silently ignoring taps. */
  ready?: boolean;
  /** Equipment catalog used to suggest exercises when the venue has nothing for a muscle. */
  fallbackMachines?: readonly (GymMachine | GymEquipment)[];
};

export function MinimalGymView({
  dayTitle,
  programTitle,
  notice,
  onDismissNotice,
  workoutElapsedSec,
  workoutRunning,
  workoutPaused,
  onToggleWorkoutTimer,
  onStartWorkoutTimer,
  onEndWorkout,
  onSwitchToFullVenue,
  steps,
  activeStepIndex,
  onSelectStep,
  weight,
  reps,
  onChangeWeight,
  onChangeReps,
  onCompleteSet,
  restTimer,
  restRemaining,
  onAdjustRest,
  onSkipRest,
  completedSetsLog,
  machines,
  selectedMuscle,
  selectedSubMuscle,
  activeMachineId,
  activeActionId,
  onSelectMuscle,
  onSelectSubMuscle,
  onPickMachineAction,
  defaultDrawerOpen = false,
  defaultVideoExpanded = false,
  ready = true,
  fallbackMachines,
}: MinimalGymViewProps) {
  const navMuscle: GymMuscleFilterId = selectedMuscle === "all" ? "背" : selectedMuscle;
  const navSubMuscle = selectedMuscle === "all" && selectedSubMuscle === "all" ? "back-lats" : selectedSubMuscle;
  const findAction = (mId: string, aId: string) =>
    (machines.find((m) => m.id === mId) ?? fallbackMachines?.find((m) => m.id === mId))?.actions.find((a) => a.id === aId);
  const [drawerOpen, setDrawerOpen] = useState(defaultDrawerOpen);
  const [videoExpanded, setVideoExpanded] = useState(defaultVideoExpanded);
  const [foldRightTab, setFoldRightTab] = useState<"video" | "muscle" | "3d">("video");

  const currentStep = steps[activeStepIndex] ?? steps[0] ?? {
    id: "row-1",
    name: "单臂器械划船",
    machineId: "row",
    machineName: "坐姿划船机",
    muscleBadge: "背 · 背阔肌",
    targetSets: 3,
    doneSets: 0,
    targetReps: "8-12",
    defaultWeight: 20,
    defaultReps: 10,
    coachNote: "沉肩肘贴体侧向后拉至下腹侧，顶峰收缩1秒",
  };

  const logMode: GymLogMode = currentStep.mode ?? "load";
  const showWeight = logMode === "load";
  const amountUnit = logMode === "hold" ? "秒" : logMode === "timed" ? "分钟" : "次";
  const amountStep = logMode === "hold" ? 5 : 1;
  const amountLabel = logMode === "hold" ? "保持时长 (秒)" : logMode === "timed" ? "时长 (分钟)" : "完成次数 (次)";
  const doseText = formatSetLoad(showWeight ? weight : 0, reps, logMode);

  const originalDose = currentStep.prescription?.reps_label;
  const targetDose = originalDose && /秒|分钟/.test(originalDose) ? originalDose : `${currentStep.targetReps} ${amountUnit}`;

  const nextSetNum = Math.min(currentStep.targetSets, currentStep.doneSets + 1);
  const cta = completeCtaState(steps, activeStepIndex); // label stays 「完成第 N 组」; dose is shown in the steppers above
  const ownCoachVideo = resolveCoachVideo(currentStep.name, currentStep.exerciseName);
  const currentCoachVideo = ownCoachVideo;
  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const videoBadge = currentCoachVideo ? demoBadgeLabel(currentCoachVideo, canViewCoachRealVideo, true) : "暂无演示";
  const prescription = currentStep.prescription;
  const relevantSets = prescription ? completedSetsLog.filter(set => programExerciseMatchesLog(prescription, set.log)) : completedSetsLog;
  const stepSetsLog = setsForExercise(relevantSets, currentStep.name, currentStep.exerciseName);
  const isResting = Boolean(restTimer && restRemaining > 0);
  const restMm = String(Math.floor(restRemaining / 60)).padStart(2, "0");
  const restSs = String(restRemaining % 60).padStart(2, "0");

  const [focusOpen, setFocusOpen] = useState(false);
  const nextStepItem = steps[activeStepIndex + 1] ?? null;
  // In focus mode, when the rest after an exercise's last set ends, advance to the next exercise.
  const wasResting = useRef(isResting);
  useEffect(() => {
    if (focusOpen && wasResting.current && !isResting && currentStep.doneSets >= currentStep.targetSets && nextStepItem) {
      onSelectStep(activeStepIndex + 1);
    }
    wasResting.current = isResting;
  }, [focusOpen, isResting, currentStep.doneSets, currentStep.targetSets, nextStepItem, activeStepIndex, onSelectStep]);

  if (!steps.length) {
    return <div className="mgym-shell" data-testid="free-workout-picker">
      <GymHeaderNav minimal onSetMinimal={v => { if (!v) onSwitchToFullVenue(); }} todaySets={completedSetsLog.length} />
      <h2>自由训练 · 选择动作</h2>
      <MuscleNavigator
        machines={machines} fallbackMachines={fallbackMachines}
        selectedMuscle={selectedMuscle} selectedSubMuscle={selectedSubMuscle}
        activeMachineId={null} activeActionId=""
        onSelectMuscle={onSelectMuscle} onSelectSubMuscle={onSelectSubMuscle}
        onPickMachineAction={(machineId, actionId) =>
          onPickMachineAction(machineId, actionId, findAction(machineId, actionId)?.name ?? "")}
      />
    </div>;
  }

  return (
    <div className="mgym-shell" data-testid="minimal-gym-view">
      {/* Top 1-line ultra-clean status bar */}
      <GymHeaderNav minimal onSetMinimal={(v) => { if (!v) onSwitchToFullVenue(); }} todaySets={completedSetsLog.length} />
      {notice ? <div className="gym-notice gym-upgrade-notice" role="status" data-testid="workout-save-notice">{notice}<button type="button" onClick={onDismissNotice}>知道了</button></div> : null}
      <header className="mgym-topbar" data-testid="mgym-topbar">
        <div className="mgym-topbar-left">
          <span className="mgym-day-badge"><Icon as={LuFlame} /> 今日 · {dayTitle}</span>
          {programTitle ? <small className="mgym-prog-sub">{programTitle}</small> : null}
        </div>
        <div className="mgym-topbar-right">
          <button
            type="button"
            className={`mgym-timer-pill${workoutRunning && !workoutPaused ? " is-running" : ""}${!workoutRunning && workoutElapsedSec === 0 ? " is-idle" : ""}`}
            data-testid="mgym-timer-pill"
            title={!workoutRunning && workoutElapsedSec === 0 ? "点一下开始计时（记第一组也会自动开始）" : "进入专注训练页"}
            onClick={() => {
              // 未开始：只开始计时；已开始：进入专注页（暂停中则先继续）。
              if (!workoutRunning && workoutElapsedSec === 0) { onStartWorkoutTimer(); return; }
              if (!workoutRunning || workoutPaused) onStartWorkoutTimer();
              setFocusOpen(true);
            }}
          >
            {!workoutRunning && workoutElapsedSec === 0
              ? <><span className="play-glyph" aria-hidden="true">{"\u25B6\uFE0E"}</span><span>开始训练</span></>
              : <><Timer size={14} /><span>{formatWorkoutClock(workoutElapsedSec)}</span></>}
          </button>
          {workoutRunning || workoutPaused || workoutElapsedSec > 0 ? <>
            <button type="button" className="mini-action" onClick={onToggleWorkoutTimer}>{workoutPaused ? "继续训练" : "暂停训练"}</button>
            <button type="button" className="mini-action" onClick={() => { setFocusOpen(false); onSkipRest(); onEndWorkout(); }}>结束训练</button>
          </> : null}
        </div>
      </header>

      {/* Row 2: Clean horizontal action step pills */}
      <nav className="mgym-steps-bar" aria-label="今日计划动作切换" data-testid="mgym-steps-bar">
        {steps.map((st, idx) => {
          const isCurrent = idx === activeStepIndex;
          const isDone = st.doneSets >= st.targetSets;
          return (
            <button
              key={st.id}
              type="button"
              data-testid={`mgym-step-pill-${idx}`}
              className={`mgym-step-chip${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`}
              onClick={() => onSelectStep(idx)}
            >
              <span className="mgym-step-dot">{isDone ? "✓" : isCurrent ? "●" : "○"}</span>
              <span className="mgym-step-label">{st.name}</span>
              <small className="mgym-step-count">
                {st.doneSets}/{st.targetSets}
              </small>
            </button>
          );
        })}
        <button
          type="button"
          className={`mgym-step-chip is-add${drawerOpen ? " is-open" : ""}`}
          data-testid="mgym-open-muscle-drawer"
          onClick={() => setDrawerOpen((v) => !v)}
        >
          <Plus size={14} />
          <span>换动作/选部位</span>
        </button>
      </nav>

      {/* Main Responsive Split Grid:
          - On Straight Mobile (390px): 1 clean vertical column
          - On Foldable Expanded (900px+): 52% Left Logging Column + 48% Right Permanent Coach Video & Muscle Map Column */}
      <div className="mgym-main-grid">
        {/* Left Column: Core 1-Screen Set Logger */}
        <section className="mgym-logger-card" data-testid="mgym-logger-card">
          <div className="mgym-exercise-head">
            <div>
              <div className="mgym-exercise-tags">
                <span className="mgym-tag-muscle"><Icon as={LuTarget} /> {currentStep.muscleBadge}</span>
                <span className="mgym-tag-machine"><Icon as={LuMapPin} /> {currentStep.machineName}</span>
              </div>
              <h2 className="mgym-exercise-title">{currentStep.name}</h2>
            </div>
            <div className="mgym-set-progress-badge">
              <span>第 {nextSetNum} / {currentStep.targetSets} 组</span>
              <small>目标 {targetDose}</small>
            </div>
          </div>

          {currentStep.coachNote ? (
            <p className="mgym-coach-cue"><Icon as={LuLightbulb} /> 要点：{currentStep.coachNote}</p>
          ) : null}

          {/* Giant thumb-friendly Weight & Reps Dials */}
          <div className="mgym-dials-wrap">
          <div className={`mgym-dials-grid${showWeight ? "" : " is-single"}`} data-log-mode={logMode}>
            {showWeight ? (
            <div className="mgym-dial-box" data-testid="mgym-dial-weight">
              <span className="mgym-dial-label">本组重量 (KG)</span>
              <div className="mgym-dial-value-row">
                <button
                  type="button"
                  className="mgym-dial-step is-minus"
                  aria-label="重量减 2.5 kg"
                  onClick={() => onChangeWeight(Math.max(0, Number((weight - 2.5).toFixed(1))))}
                >
                  -2.5
                </button>
                <strong className="mgym-dial-number" aria-live="polite">{weight}</strong>
                <button
                  type="button"
                  className="mgym-dial-step is-plus"
                  aria-label="重量加 2.5 kg"
                  onClick={() => onChangeWeight(Number((weight + 2.5).toFixed(1)))}
                >
                  +2.5
                </button>
              </div>
            </div>
            ) : null}

            <div className="mgym-dial-box" data-testid="mgym-dial-reps">
              <span className="mgym-dial-label">
                {logMode === "reps" ? <span className="mgym-bodyweight-tag" data-testid="mgym-bodyweight-tag">自重</span> : null}
                {amountLabel}
              </span>
              <div className="mgym-dial-value-row">
                <button
                  type="button"
                  className="mgym-dial-step is-minus"
                  aria-label={`减 ${amountStep}`}
                  onClick={() => onChangeReps(Math.max(1, reps - amountStep))}
                >
                  -{amountStep}
                </button>
                <strong className="mgym-dial-number" aria-live="polite">{reps}</strong>
                <button
                  type="button"
                  className="mgym-dial-step is-plus"
                  aria-label={`加 ${amountStep}`}
                  onClick={() => onChangeReps(reps + amountStep)}
                >
                  +{amountStep}
                </button>
              </div>
              <small className="mgym-dial-sub">
                {showWeight ? `目标区间：${currentStep.targetReps} 次` : logMode === "reps" ? `自重动作 · 无需记重量 · 目标 ${currentStep.targetReps} 次` : `目标 ${targetDose}`}
              </small>
            </div>
            {/* One full-width meta line under both dials, so 「上次训练：50 kg × 12 次」 never wraps inside a half-width card. */}
            {currentStep.lastSetText ? (
              <small className="mgym-dial-sub mgym-dials-meta" data-testid="mgym-last-set">{currentStep.lastSetText}</small>
            ) : null}
          </div>
          </div>

          {/* Primary Action Button OR Inline Rest Countdown Bar */}
          {isResting ? (
            <div className="mgym-rest-transformed" data-testid="mgym-rest-transformed">
              <div className="mgym-rest-bar-main">
                <div className="mgym-rest-clock">
                  <span className="mgym-rest-icon"><Icon as={LuHourglass} /> </span>
                  <div>
                    <strong>组间休息 {restMm}:{restSs}</strong>
                    <small>下一组：第 {Math.min(currentStep.targetSets, currentStep.doneSets + 1)} 组 · {doseText}</small>
                  </div>
                </div>
                <div className="mgym-rest-btns">
                  <button type="button" onClick={() => onAdjustRest(-15)}>-15s</button>
                  <button type="button" onClick={() => onAdjustRest(30)}>+30s</button>
                  <button type="button" className="is-skip" onClick={onSkipRest}>跳过</button>
                </div>
              </div>
              <div className="mgym-rest-progress">
                <div
                  className="mgym-rest-progress-fill"
                  style={{
                    width: `${Math.min(100, Math.max(8, (restRemaining / (restTimer?.total || 120)) * 100))}%`,
                  }}
                />
              </div>
              <button
                type="button"
                className="mgym-early-log-btn"
                onClick={onCompleteSet}
                disabled={!ready}
              >
                <Check size={14} /> 休息够了，直接完成第 {Math.min(currentStep.targetSets, currentStep.doneSets + 1)} 组 ({doseText})
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="mgym-complete-cta"
              data-testid="mgym-complete-cta"
              onClick={cta.kind === "next" ? () => onSelectStep(cta.nextIndex) : onCompleteSet}
              disabled={!ready || cta.disabled}
              aria-busy={!ready}
              data-cta-kind={cta.kind}
            >
              {ready ? (
                <>
                  <Check size={20} strokeWidth={2.8} />
                  <span>{cta.label}</span>
                </>
              ) : (
                <>
                  <Loader2 size={20} strokeWidth={2.6} className="mgym-spin" />
                  <span>场馆加载中…</span>
                </>
              )}
            </button>
          )}

          {/* Completed Sets Strip */}
          <div className="mgym-completed-strip" data-testid="mgym-completed-strip">
            <div className="mgym-completed-head">
              <span className="mgym-completed-title">本动作今日已完成 <span className="ds-nowrap">({stepSetsLog.length} 组)</span></span>
            </div>
            {stepSetsLog.length > 0 ? (
              <div className="mgym-completed-pills">
                {stepSetsLog.map((item, idx) => (
                  <span key={idx} className="mgym-completed-pill">
                    <b>✓ 第{item.setNum}组</b> {formatSetLoad(item.weight, item.reps, item.mode ?? "load")}
                  </span>
                ))}
              </div>
            ) : (
              <div className="mgym-completed-pills">
                <span className="mgym-completed-pill is-placeholder">
                  尚未记组 · 点击上方橙色大按钮一键打卡第 1 组
                </span>
              </div>
            )}
          </div>

          {/* Mobile-only 1-line collapsible coach video card (hidden on foldable where right pane is permanent) */}
          <div className="mgym-mobile-video-drawer" data-testid="mgym-mobile-video-drawer">
            <button
              type="button"
              className="mgym-video-summary-bar mgym-video-row"
              aria-expanded={videoExpanded}
              data-testid="mgym-video-toggle"
              onClick={() => setVideoExpanded((v) => !v)}
            >
              <span className="mgym-video-row-text">
                <strong>{videoBadge || "动作示范"}</strong>
                <small>{currentStep.name} · {videoExpanded ? "点按收起视频" : "点按展开视频"}</small>
              </span>
              {videoExpanded ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
            </button>
            {videoExpanded ? (
              <div className="mgym-mobile-video-body">
                {currentCoachVideo ? (
                  <CoachVideoPlayer
                    video={currentCoachVideo}
                    compact={true}
                  />
                ) : <NoDemoCard name={currentStep.name} muscleGroup={currentStep.muscleGroup} note={currentStep.coachNote} />}
              </div>
            ) : null}
          </div>
        </section>

        {/* Right Column (Visible side-by-side on Foldable 900px+ inner screen!):
            Permanent Coach Demo Video + Quick Muscle Map & 3D Venue Switch */}
        <aside className="mgym-fold-right-pane" data-testid="mgym-fold-right-pane">
          <div className="mgym-fold-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={foldRightTab === "video"}
              className={foldRightTab === "video" ? "is-active" : ""}
              onClick={() => setFoldRightTab("video")}
            >
              <Icon as={LuClapperboard} /> 教练实拍示范 + 肌肉速选
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={foldRightTab === "muscle"}
              className={foldRightTab === "muscle" ? "is-active" : ""}
              onClick={() => setFoldRightTab("muscle")}
            >
              <Icon as={LuPersonStanding} /> 2D 全身肌肉图
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={foldRightTab === "3d"}
              className={foldRightTab === "3d" ? "is-active" : ""}
              onClick={() => onSwitchToFullVenue("3d")}
            >
              <Icon as={LuBuilding2} /> 展开 3D 场馆
            </button>
          </div>

          {foldRightTab === "video" ? (
            <div className="mgym-fold-right-stack">
              <div className="mgym-fold-video-card">
                {currentCoachVideo ? (
                  <CoachVideoPlayer
                    video={currentCoachVideo}
                    compact={true}
                  />
                ) : <NoDemoCard name={currentStep.name} muscleGroup={currentStep.muscleGroup} note={currentStep.coachNote} />}
              </div>
              <div className="mgym-fold-quick-muscle">
                <MuscleNavigator
                  machines={machines}
                  selectedMuscle={navMuscle}
                  selectedSubMuscle={navSubMuscle}
                fallbackMachines={fallbackMachines}
                  activeMachineId={activeMachineId}
                  activeActionId={activeActionId}
                  onSelectMuscle={onSelectMuscle}
                  onSelectSubMuscle={onSelectSubMuscle}
                  onPickMachineAction={(mId, aId) => {
                    const act = findAction(mId, aId);
                    onPickMachineAction(mId, aId, act?.name ?? "");
                  }}
                  collapsed={false}
                  autoCollapseOnPick={false}
                />
              </div>
            </div>
          ) : (
            <div className="mgym-fold-right-stack">
              <MuscleNavigator
                machines={machines}
                selectedMuscle={navMuscle}
                selectedSubMuscle={navSubMuscle}
                fallbackMachines={fallbackMachines}
                activeMachineId={activeMachineId}
                activeActionId={activeActionId}
                onSelectMuscle={onSelectMuscle}
                onSelectSubMuscle={onSelectSubMuscle}
                onPickMachineAction={(mId, aId) => {
                  const act = findAction(mId, aId);
                  onPickMachineAction(mId, aId, act?.name ?? "");
                }}
                collapsed={false}
                autoCollapseOnPick={false}
              />
            </div>
          )}
        </aside>
      </div>

      {focusOpen ? (
        <FocusTrainingMode
          step={currentStep}
          nextStep={nextStepItem}
          weight={weight}
          reps={reps}
          onChangeWeight={onChangeWeight}
          onChangeReps={onChangeReps}
          onCompleteSet={onCompleteSet}
          ready={ready}
          restTimer={restTimer}
          restRemaining={restRemaining}
          onAdjustRest={onAdjustRest}
          onSkipRest={onSkipRest}
          workoutElapsedSec={workoutElapsedSec}
          onEndWorkout={() => { setFocusOpen(false); onSkipRest(); onEndWorkout(); }}
          onClose={() => setFocusOpen(false)}
        />
      ) : null}

      {/* Bottom Sheet / Modal Drawer for Screen C: "[+ 换动作 / 按部位选]" */}
      {drawerOpen ? (
        <div className="mgym-drawer-backdrop" data-testid="mgym-muscle-drawer">
          <div className="mgym-drawer-sheet">
            <div className="mgym-drawer-head">
              <div>
                <strong><Icon as={LuTarget} /> 按肌肉部位换动作 / 找器械</strong>
                <small>选大肌群 → 细分小肌群 → 点动作立即返回记组</small>
              </div>
              <button
                type="button"
                className="mgym-drawer-close"
                data-testid="mgym-drawer-close"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={16} /> 关闭
              </button>
            </div>
            <div className="mgym-drawer-body">
              <MuscleNavigator
                machines={machines}
                selectedMuscle={navMuscle}
                selectedSubMuscle={navSubMuscle}
                fallbackMachines={fallbackMachines}
                activeMachineId={activeMachineId}
                activeActionId={activeActionId}
                onSelectMuscle={onSelectMuscle}
                onSelectSubMuscle={onSelectSubMuscle}
                onPickMachineAction={(mId, aId) => {
                  const act = findAction(mId, aId);
                  onPickMachineAction(mId, aId, act?.name ?? "");
                  setDrawerOpen(false);
                }}
                collapsed={false}
                autoCollapseOnPick={false}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
