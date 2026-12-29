"use client";
import { Icon } from "@/components/ui/Icon";
import { Timer as LuTimer } from "lucide-react";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { resolveCoachVideoForTier, posterUrlFor } from "@/lib/shared/coachVideo";
import { useCoachVideoAccess } from "@/features/programs/access";
import { assetPath } from "@/lib/shared/basePath";
import { formatSetLoad } from "@/lib/shared/trainingMode";
import { EXERCISE_MEDIA_VERSION } from "@/components/ExerciseMedia";
import type { MinimalStepItem } from "./MinimalGymView";
import "./focus-mode.css";

type Props = {
  step: MinimalStepItem;
  nextStep: MinimalStepItem | null;
  weight: number;
  reps: number;
  onChangeWeight: (n: number) => void;
  onChangeReps: (n: number) => void;
  onCompleteSet: () => void;
  ready: boolean;
  restTimer: { until: number; total: number; label: string } | null;
  restRemaining: number;
  onAdjustRest: (deltaSec: number) => void;
  onSkipRest: () => void;
  workoutElapsedSec: number;
  onClose: () => void;
  onEndWorkout: () => void;
};

function fmt(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

// Coach real-person clips are for invited users only; everyone else gets the AI standard demo (or nothing).
function demoFor(canViewCoachRealVideo: boolean, name: string, exerciseName?: string) {
  return resolveCoachVideoForTier(canViewCoachRealVideo, name, exerciseName);
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

/** Screen Wake Lock while focus mode is open; silently no-ops where unsupported. */
function useWakeLock() {
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } };
    if (!nav.wakeLock) { setSupported(false); return; }
    let sentinel: Sentinel | null = null;
    let disposed = false;
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request("screen");
        if (disposed) { s.release().catch(() => null); return; }
        sentinel = s;
      } catch { setSupported(false); }
    };
    acquire();
    const onVis = () => { if (document.visibilityState === "visible") acquire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVis);
      sentinel?.release().catch(() => null);
    };
  }, []);
  return supported;
}

export function FocusTrainingMode(props: Props) {
  const { step, nextStep, weight, reps, onChangeWeight, onChangeReps, onCompleteSet, ready, restTimer, restRemaining, onAdjustRest, onSkipRest, workoutElapsedSec, onClose, onEndWorkout } = props;
  const reduced = usePrefersReducedMotion();
  const wakeOk = useWakeLock();
  const isResting = Boolean(restTimer && restRemaining > 0);
  const mode = step.mode ?? "load";
  const showWeight = mode === "load";
  const amountStep = mode === "hold" ? 5 : 1;
  const unit = mode === "hold" ? "秒" : mode === "timed" ? "分钟" : "次";
  const setNum = Math.min(step.targetSets, step.doneSets + 1);

  // Per-set stopwatch: restarts whenever a new set begins (rest ends or step changes).
  const [setStartedAt, setSetStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!isResting) { setSetStartedAt(Date.now()); setNow(Date.now()); } }, [isResting, step.id, step.doneSets]);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const setElapsed = Math.max(0, Math.floor((now - setStartedAt) / 1000));

  // Lock body scroll + Esc to exit.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // Swipe down to exit.
  const touchY = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touchY.current = e.touches[0]?.clientY ?? null; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchY.current; touchY.current = null;
    const end = e.changedTouches[0]?.clientY;
    if (start != null && end != null && end - start > 110 && start < window.innerHeight * 0.6) onClose();
  };

  const { canViewCoachRealVideo } = useCoachVideoAccess();
  const demo = demoFor(canViewCoachRealVideo, step.name, step.exerciseName);
  const [demoLoaded, setDemoLoaded] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => { setDemoLoaded(false); setVideoFailed(false); }, [demo?.mp4Url]);
  const mediaV = `?v=${EXERCISE_MEDIA_VERSION}`;
  const dose = formatSetLoad(showWeight ? weight : 0, reps, mode);
  const sameExerciseNext = step.doneSets < step.targetSets;
  const ringR = 110;
  const circ = 2 * Math.PI * ringR;
  const restFrac = restTimer ? Math.min(1, Math.max(0, restRemaining / Math.max(1, restTimer.total))) : 0;

  return (
    <div
      className={`fm-root${isResting ? " is-rest" : " is-set"}`}
      role="dialog"
      aria-modal="true"
      aria-label="专注训练模式"
      data-testid="focus-mode"
      data-state={isResting ? "rest" : "set"}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="fm-top">
        <button type="button" className="fm-close" data-testid="focus-close" aria-label="退出专注模式" onClick={onClose}><X size={20} /></button>
        <button type="button" className="mini-action" onClick={onEndWorkout}>结束训练</button>
        <span className="fm-total" data-testid="focus-total"><Icon as={LuTimer} /> 总时长 {fmt(workoutElapsedSec)}</span>
      </div>

      {isResting ? (
        <div className="fm-rest" data-testid="focus-rest">
          <div className="fm-ring" role="timer" aria-live="off">
            <svg viewBox="0 0 250 250" width="100%" height="100%" aria-hidden="true">
              <defs>
                <linearGradient id="fmRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffb05a" />
                  <stop offset="100%" stopColor="#ff5a1f" />
                </linearGradient>
              </defs>
              <circle cx="125" cy="125" r={ringR} fill="none" stroke="#26262b" strokeWidth="14" />
              <circle cx="125" cy="125" r={ringR} fill="none" stroke="url(#fmRingGrad)" strokeWidth="14" strokeLinecap="round"
                strokeDasharray={circ} strokeDashoffset={circ * (1 - restFrac)} className="fm-ring-arc" />
            </svg>
            <div className="fm-ring-label">
              <small>组间休息</small>
              <strong data-testid="focus-rest-time">{fmt(restRemaining)}</strong>
            </div>
          </div>
          <div className="fm-next-list">
            {sameExerciseNext ? (
              <div className="fm-next" data-testid="focus-next-set">
                {demo ? <img src={`${assetPath(posterUrlFor(demo))}${mediaV}`} alt="" loading="lazy" decoding="async" /> : <span className="fm-next-ph" />}
                <div><small>下一组</small><strong>{step.name} · 第 {setNum}/{step.targetSets} 组</strong><em>{dose}</em></div>
              </div>
            ) : null}
            {nextStep ? (
              <div className="fm-next" data-testid="focus-next-exercise">
                {demoFor(canViewCoachRealVideo, nextStep.name, nextStep.exerciseName) ? <img src={`${assetPath(posterUrlFor(demoFor(canViewCoachRealVideo, nextStep.name, nextStep.exerciseName)!))}${mediaV}`} alt="" loading="lazy" decoding="async" /> : <span className="fm-next-ph" />}
                <div><small>下一动作</small><strong>{nextStep.name}</strong>
                  <em>{formatSetLoad((nextStep.mode ?? "load") === "load" ? nextStep.defaultWeight : 0, nextStep.defaultReps, nextStep.mode ?? "load")}</em></div>
              </div>
            ) : null}
          </div>
          <div className="fm-rest-btns">
            <button type="button" className="fm-ghost" data-testid="focus-rest-plus30" onClick={() => onAdjustRest(30)}>+30 秒</button>
            <button type="button" className="fm-ghost" data-testid="focus-rest-skip" onClick={onSkipRest}>跳过 ›</button>
          </div>
        </div>
      ) : (
        <div className="fm-set" data-testid="focus-set">
          <div className="fm-demo" data-loaded={demo ? String(demoLoaded) : undefined}>
            {demo ? (
              reduced || videoFailed ? (
                <img src={`${assetPath(demo.webpUrl)}${mediaV}`} alt={`${step.name} 动作演示`}
                  onLoad={() => setDemoLoaded(true)} onError={() => setDemoLoaded(true)} />
              ) : (
                <video key={demo.mp4Url} src={`${assetPath(demo.mp4Url)}${mediaV}`} poster={`${assetPath(posterUrlFor(demo))}${mediaV}`}
                  autoPlay muted loop playsInline preload="auto" aria-label={`${step.name} 动作演示`}
                  onLoadedData={() => setDemoLoaded(true)} onError={() => setVideoFailed(true)} />
              )
            ) : <span className="fm-demo-ph">暂无演示</span>}
            {demo && !demoLoaded ? <span className="fm-demo-loading" data-testid="focus-demo-loading">演示加载中…</span> : null}
          </div>
          <div className="fm-panel">
            <div className="fm-name">
              <h2 data-testid="focus-ex-name">{step.name}</h2>
              <p>第 {setNum} / {step.targetSets} 组</p>
            </div>
            <div className="fm-big" data-testid="focus-set-timer">{fmt(setElapsed)}</div>
            <small className="fm-big-sub">本组用时</small>
            <div className="fm-dials">
              {showWeight ? (
                <div className="fm-row" data-testid="focus-weight">
                  <button type="button" className="fm-b" aria-label="减重量" onClick={() => onChangeWeight(Math.max(0, Number((weight - 2.5).toFixed(1))))}>−</button>
                  <div className="fm-pill">{weight} kg<small>重量</small></div>
                  <button type="button" className="fm-b" aria-label="加重量" onClick={() => onChangeWeight(Number((weight + 2.5).toFixed(1)))}>+</button>
                </div>
              ) : mode === "reps" ? <div className="fm-bw" data-testid="focus-bodyweight">自重</div> : null}
              <div className="fm-row" data-testid="focus-reps">
                <button type="button" className="fm-b" aria-label="减少" onClick={() => onChangeReps(Math.max(1, reps - amountStep))}>−</button>
                <div className="fm-pill">{reps} {unit}<small>{mode === "hold" ? "保持" : mode === "timed" ? "时长" : "次数"}</small></div>
                <button type="button" className="fm-b" aria-label="增加" onClick={() => onChangeReps(reps + amountStep)}>+</button>
              </div>
            </div>
            <button type="button" className="fm-go" data-testid="focus-complete" disabled={!ready} onClick={onCompleteSet}>
              完成本组 ✓
            </button>
          </div>
        </div>
      )}
      <div className="fm-hint">{wakeOk ? "下滑退出 · 屏幕保持常亮" : "下滑退出"}</div>
    </div>
  );
}
