"use client";
import { completeCtaState } from "./completeCta";
import { Icon } from "@/components/ui/Icon";
import { CircleHelp as LuCircleHelp, Clapperboard as LuClapperboard, Hand as LuHand, Hourglass as LuHourglass, Lightbulb as LuLightbulb, MapPin as LuMapPin, Sparkles as LuSparkles, Square as LuSquare, Target as LuTarget } from "lucide-react";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { resolveCoachVideo, resolveCoachVideosForActions, type CoachVideoMeta } from "@/lib/shared/coachVideo";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Bell, BellOff, Bookmark, Box, Check, ChevronDown, ChevronRight, Dumbbell, Edit3, FastForward, Home, Info, Map, MapPin, Navigation, PlayCircle, RotateCcw, X, Plus, Trash2, Undo2, Save, Move, RotateCw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, LayoutGrid, PersonStanding, Sparkles, Timer } from "lucide-react";

import type { GymRoutePath } from "./scene";
import { PageHeader } from "@/components/PageHeader";
import { GymHeaderNav } from "@/components/GymHeaderNav";
import { accountOwner } from "@/lib/client/accountOwner";
import { newClientId } from "@/lib/client/offlineQueue";
import { WORKOUT_MAX_SEC, formatWorkoutClock } from "./workoutClock";
import { TrainingMoreMenu } from "@/components/TrainingMoreMenu";
import { apiPath } from "@/lib/shared/basePath";
import { useLocalToday } from "@/lib/client/useLocalToday";
import { todayLocalDate } from "@/lib/shared/date";
import { progressionUpgrade } from "@/lib/shared/homeMoves";
import { doseLabel, scheduledProgramDay, type UserProgram, type UserProgramDay, type UserProgramExercise } from "@/lib/shared/programs";
import type { TrainingLog } from "@/lib/shared/types";
import { useOwnedPrograms } from "@/features/programs/useOwnedPrograms";
import { dayShortLabel, ExerciseDemoSheet, type ExerciseDemoTarget } from "@/features/programs/ui";
import { DEFAULT_EQUIPMENT, type DemoSet, type GymEquipment, type GymLogMode, type GymMachine, type GymMuscleFilterId } from "./demo";
import { defaultAmountForMode, formatSetLoad } from "@/lib/shared/trainingMode";
import { actionMatchesMuscleFilter, resolveSubMuscle } from "./catalog";
import { MuscleNavigator } from "./MuscleNavigator";
import { subscribeTrainingChanges } from "@/lib/client/trainingChanges";
import { MinimalGymView, type MinimalStepItem } from "./MinimalGymView";
import { autoPlace, baseId, catalogMap, footprintCells, instanceNumber, MIN_LENGTH_CELLS, nextInstanceId, placeLayout, placementProblem, PROBLEM_TEXT, tidyLayout, type GymLayout, type LayoutItem, type Rot } from "./layout";
import { coachTarget, planWalk, sampleWalk, type CoachWalk } from "./nav";
import { gymAsset, ZONE_LABELS } from "./assets";
import { demoSpec, type DemoName } from "./demos";
import { demoForAction } from "./actionDemo";
import { GymMap } from "./GymMap";
import { GymScene } from "./GymScene";
import { EquipmentArtwork } from "./EquipmentArtwork";
import { useGymLibrary, type GymSlotIndex } from "./useGymLibrary";
import { GymLibraryPicker } from "./GymLibraryPicker";
import "./gym.css";
import "./gym-redo.css";
import "./gym-qa.css";
import "./gym-mobile.css";

const STEP_CIRCLES = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫"];

function findEquipmentForProgramExercise(ex: UserProgramExercise, catalog: GymEquipment[]): GymEquipment | undefined {
  if (ex.gym_equipment_id) {
    const direct = catalog.find(g => g.id === ex.gym_equipment_id);
    if (direct) return direct;
  }
  const groups = catalog.filter(g =>
    g.actions.some(a =>
      (ex.exercise_id !== null && a.id === String(ex.exercise_id)) ||
      a.name === ex.exercise_name ||
      a.name === ex.display_name
    )
  );
  return groups.find(g => g.id !== "bench") ?? groups[0];
}

function findPlacedMachineForExercise(ex: UserProgramExercise, machines: GymMachine[], catalog: GymEquipment[]): GymMachine | undefined {
  const eq = findEquipmentForProgramExercise(ex, catalog);
  if (eq) {
    const direct = machines.find(m => baseId(m.id) === eq.id || m.id === eq.id);
    if (direct) return direct;
  }
  return machines.find(m =>
    m.actions.some(a =>
      (ex.exercise_id !== null && a.id === String(ex.exercise_id)) ||
      a.name === ex.exercise_name ||
      a.name === ex.display_name
    )
  );
}

/** Log mode (load / reps / hold / timed) of a program exercise, read from the exercise data (equipment 自重 → reps). */
function findActionModeForExercise(ex: UserProgramExercise, machines: readonly GymMachine[], catalog: readonly GymEquipment[]): GymLogMode {
  const match = (a: GymEquipment["actions"][number]) =>
    (ex.exercise_id !== null && a.id === String(ex.exercise_id)) || a.name === ex.exercise_name || a.name === ex.display_name;
  const action = machines.flatMap(m => m.actions).find(match) ?? catalog.flatMap(m => m.actions).find(match);
  if (!action) return "load";
  return action.mode ?? (action.timed ? "timed" : "load");
}

/** The library action (name, muscle group, equipment) behind a program exercise: placed machines first, then the catalog. */
function findActionForExercise(ex: UserProgramExercise, machines: readonly GymMachine[], catalog: readonly GymEquipment[]) {
  const match = (a: GymEquipment["actions"][number]) =>
    (ex.exercise_id !== null && a.id === String(ex.exercise_id)) || a.name === ex.exercise_name || a.name === ex.display_name;
  return machines.flatMap(m => m.actions).find(match) ?? catalog.flatMap(m => m.actions).find(match);
}

/** Label for a move that has no placed station: bodyweight / hold moves are 自重 · 徒手, anything else 自选器械. */
function fallbackStationName(mode: GymLogMode) {
  return mode === "load" ? "自选器械" : "自重 · 徒手";
}

/** "上次训练" text from the user's real logs (newest first). Prior days first, else today's latest set; null when never logged. */
function lastSetTextFromLogs(logs: readonly TrainingLog[], names: readonly string[], mode: GymLogMode, today: string): string | null {
  const wanted = new Set(names.filter(Boolean));
  const mine = logs.filter(l => wanted.has(l.exercise_name));
  if (mine.length === 0) return null;
  const amountOf = (l: TrainingLog) => (mode === "timed" ? l.duration_minutes || l.reps : l.reps);
  const prior = mine.find(l => l.date < today);
  const pick = prior ?? mine[0];
  const amount = amountOf(pick);
  if (!amount || amount <= 0) return null;
  const text = formatSetLoad(mode === "load" ? pick.weight_kg : (mode === "reps" ? pick.weight_kg : 0), amount, mode);
  return prior ? `上次训练：${text}` : `上一组：${text}`;
}

/** Stand-in station for a bodyweight move whose station is not in the catalog (only id/name/kind/actions are read). */
function bodyweightStation(name: string): GymEquipment {
  return { id: "bodyweight", kind: "mat", name: name || "自重 · 徒手", note: "", size: { width: 0, height: 0, depth: 0 }, actions: [] };
}

function findActionIdForExercise(ex: UserProgramExercise, machine: GymMachine): string | undefined {
  const match = machine.actions.find(a =>
    (ex.exercise_id !== null && a.id === String(ex.exercise_id)) ||
    a.name === ex.exercise_name ||
    a.name === ex.display_name
  );
  return match?.id ?? machine.actions[0]?.id;
}

function getDefaultActionForMachine(
  machine: GymMachine,
  activeDay: UserProgramDay | null,
  activeProgram: UserProgram | null
) {
  if (activeDay) {
    for (const ex of activeDay.exercises) {
      const m = machine.actions.find(
        a => (ex.exercise_id !== null && String(ex.exercise_id) === a.id) || a.name === ex.exercise_name || a.name === ex.display_name
      );
      if (m) return m;
    }
  }
  if (activeProgram) {
    for (const d of activeProgram.data.days) {
      for (const ex of d.exercises) {
        const m = machine.actions.find(
          a => (ex.exercise_id !== null && String(ex.exercise_id) === a.id) || a.name === ex.exercise_name || a.name === ex.display_name
        );
        if (m) return m;
      }
    }
  }
  const withCoach = machine.actions.find(a => resolveCoachVideo(a.name) !== null);
  return withCoach ?? machine.actions[0];
}

function playRestDoneChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.25);
    });
    window.setTimeout(() => { ctx.close().catch(() => null); }, 700);
  } catch { /* ignore */ }
}

export function GymPrototype() {
  const library = useGymLibrary();
  const [showLibrary, setShowLibrary] = useState(false);
  const [removed, setRemoved] = useState<{item: LayoutItem; name: string} | null>(null);
  const [clearedBackup, setClearedBackup] = useState<GymLayout | null>(null);
  const [editMessage, setEditMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const catalogById = useMemo(() => catalogMap(library.catalog), [library.catalog]);
  const {machines, room} = useMemo(() => placeLayout(library.layout, library.catalog), [library.layout, library.catalog]);
  const ids = useMemo(() => library.layout.items.map(item => item.id), [library.layout]);
  const [view, setView] = useState<"2d" | "3d" | "list">("3d");
  const [viewHydrated, setViewHydrated] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const backToOverview = () => { setFocusId(null); setResetKey(k => k + 1); };
  const [exitingView, setExitingView] = useState<"2d" | "3d" | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>("lat");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [motion, setMotion] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [showCoach, setShowCoach] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [records, setRecords] = useState<DemoSet[]>([]);
  const viewportRef = useRef<HTMLDivElement>(null);

  // 燃记教练计划跟练 state
  const owned = useOwnedPrograms();
  const userPrograms = owned.state?.programs ?? [];
  const activeProgramId = owned.state?.active_program_id ?? null;
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [freeTraining, setFreeTraining] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "program" | "steps">("all");
  const [selectedMuscle, setSelectedMuscle] = useState<GymMuscleFilterId>("all");
  const [selectedSubMuscle, setSelectedSubMuscle] = useState<string>("all");
  const [muscleNavCollapsed, setMuscleNavCollapsed] = useState<boolean>(true);
  const [equipmentPickerOpen, setEquipmentPickerOpen] = useState(false);
  const equipmentToggleRef = useRef<HTMLButtonElement>(null);
  const [minimalMode, setMinimalMode] = useState<boolean>(true);
  const setLayoutModePersisted = useCallback((nextMinimal: boolean) => {
    setMinimalMode(nextMinimal);
    try {
      window.localStorage.setItem("fitlog_gym_layout_mode_v1", nextMinimal ? "minimal" : "full");
    } catch { /* ignore */ }
  }, []);
  const [minimalDrawerDefault, setMinimalDrawerDefault] = useState<boolean>(false);
  const [minimalWeight, setMinimalWeight] = useState<number>(20);
  const [minimalReps, setMinimalReps] = useState<number>(10);
  const [minimalStepIdx, setMinimalStepIdx] = useState<number>(0);
  /** Exercises the user picked from the muscle drawer that are not part of today's steps. */
  const [customMinimalSteps, setCustomMinimalSteps] = useState<MinimalStepItem[]>([]);
  const [workoutTimer, setWorkoutTimer] = useState<{
    date: string;
    startedAt: number | null;
    accumulatedSec: number;
    paused: boolean;
  }>(() => ({
    date: todayLocalDate(),
    startedAt: null,
    accumulatedSec: 0,
    paused: false,
  }));
  const timerOwner = useRef<number | null>(null);
  const timerClientId = useRef(newClientId());
  const endingWorkout = useRef(false);
  const timerKey = () => `fitlog_active_workout_v2:${timerOwner.current}`;
  const [workoutElapsedSec, setWorkoutElapsedSec] = useState<number>(0);
  const deepLinkTargetRef = useRef<{ machine?: string | null; action?: string | null; muscle?: string | null } | null>(null);
  const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
  const [upgradeNotice, setUpgradeNotice] = useState<string | null>(null);
  const [restTimer, setRestTimer] = useState<{
    until: number;
    total: number;
    label: string;
    finishedExerciseSets?: boolean;
    nextEx?: UserProgramExercise | null;
  } | null>(null);
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restAlertEnabled, setRestAlertEnabled] = useState<boolean>(true);
  const [autoAdvanceNext, setAutoAdvanceNext] = useState<boolean>(true);
  const [restDoneNotice, setRestDoneNotice] = useState<{
    text: string;
    nextEx?: UserProgramExercise | null;
  } | null>(null);
  const [renamingSlot, setRenamingSlot] = useState<GymSlotIndex | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>("");
  const initialProgramModeRef = useRef(false);
  const requestedProgramIdRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const requested = Number(sp.get("programId"));
      if (Number.isSafeInteger(requested) && requested > 0) requestedProgramIdRef.current = requested;
      if (sp.get("mode") === "program") {
        setFilterMode("steps");
        initialProgramModeRef.current = true;
      }
      const layoutParam = sp.get("layout");
      if (layoutParam === "minimal") {
        setMinimalMode(true);
      } else if (layoutParam === "full") {
        setMinimalMode(false);
      } else if (sp.get("machine") || sp.get("action") || sp.get("view")) {
        // Deep links from /exercises (or explicit view) target the full venue.
        setMinimalMode(false);
      } else if (window.localStorage.getItem("fitlog_gym_layout_mode_v1") === "full") {
        setMinimalMode(false);
      }
      if (sp.get("drawer") === "1") {
        setMinimalDrawerDefault(true);
      }
      const viewParam = sp.get("view");
      if (viewParam === "list" || viewParam === "2d" || viewParam === "3d") {
        setView(viewParam);
      }
      const machineParam = sp.get("machine");
      const actionParam = sp.get("action");
      const muscleParam = sp.get("muscle");
      if (machineParam || actionParam || muscleParam) {
        deepLinkTargetRef.current = { machine: machineParam, action: actionParam, muscle: muscleParam };
      }
      if (muscleParam && ["胸", "背", "肩", "臀腿", "手臂", "核心", "有氧", "拉伸"].includes(muscleParam)) {
        setSelectedMuscle(muscleParam as GymMuscleFilterId);
        setMuscleNavCollapsed(false);
      }
    } catch { /* ignore */ }
  }, []);

  const [openingLinkedPlan, setOpeningLinkedPlan] = useState(false);
  useEffect(() => {
    const id = requestedProgramIdRef.current;
    if (!owned.ready || !id) return;
    requestedProgramIdRef.current = null;
    // The deep link is a one-time choice. Refreshing this tab later must respect the account's new choice.
    const url = new URL(window.location.href);
    url.searchParams.delete("programId");
    window.history.replaceState(window.history.state, "", url);
    if (id === activeProgramId || !owned.state?.programs.some(p => p.id === id)) return;
    setOpeningLinkedPlan(true);
    void owned.selectProgram(id).finally(() => setOpeningLinkedPlan(false));
  }, [owned.ready, owned.state, owned.selectProgram, activeProgramId]);
  const programsReady = owned.ready && !openingLinkedPlan;
  useEffect(() => {
    setSelectedDayIndex(null);
    setFreeTraining(false);
    setMinimalStepIdx(0);
    setCustomMinimalSteps([]);
  }, [activeProgramId]);

  useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
      try {
        const response = await fetch(apiPath(`/training/logs?timeZone=${zone}`), { signal, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        if (signal.aborted || (accountOwner() && accountOwner() !== result.user_id)) return;
        const week: TrainingLog[] = result.week_logs ?? [];
        const ids = new Set(week.map(log => log.id));
        const next: TrainingLog[] = [...week, ...(result.logs ?? []).filter((log: TrainingLog) => !ids.has(log.id))];
        setTrainingLogs(next);
      } catch { /* keep the last available logs while offline */ }
    };
    void refresh();
    const stop = subscribeTrainingChanges(refresh);
    const clearPreviousAccount = () => {
      controller?.abort();
      setTrainingLogs([]);
      setRecords([]);
      setRestTimer(null);
    };
    window.addEventListener("ranji:account-owner", clearPreviousAccount);
    return () => {
      controller?.abort();
      stop();
      window.removeEventListener("ranji:account-owner", clearPreviousAccount);
    };
  }, []);

  const [showBeginnerGuide, setShowBeginnerGuide] = useState(false);
  const [showManageDrawer, setShowManageDrawer] = useState(false);
  const [showProgDetails, setShowProgDetails] = useState(false);

  useEffect(() => {
    try {
      const savedAlert = window.localStorage.getItem("fitlog:gym:restAlert");
      if (savedAlert !== null) setRestAlertEnabled(savedAlert === "1");
      const savedAuto = window.localStorage.getItem("fitlog:gym:autoAdvance");
      if (savedAuto !== null) setAutoAdvanceNext(savedAuto === "1");
      if (window.localStorage.getItem("fitlog_gym_guide_dismissed_v1") === "1") {
        setShowBeginnerGuide(false);
      }
      const urlView = new URLSearchParams(window.location.search).get("view");
      if (urlView !== "list" && urlView !== "2d" && urlView !== "3d") {
        const savedView = window.localStorage.getItem("fitlog_gym_view_mode_v1");
        if (savedView === "3d" || savedView === "2d" || savedView === "list") {
          setView(savedView);
        }
      }
    } catch { /* ignore */ }
    setViewHydrated(true);
  }, []);

  const dismissBeginnerGuide = useCallback(() => {
    setShowBeginnerGuide(false);
    try {
      window.localStorage.setItem("fitlog_gym_guide_dismissed_v1", "1");
    } catch { /* ignore */ }
  }, []);

  const toggleBeginnerGuide = useCallback(() => {
    setShowBeginnerGuide(prev => {
      const next = !prev;
      try {
        if (next) window.localStorage.removeItem("fitlog_gym_guide_dismissed_v1");
        else window.localStorage.setItem("fitlog_gym_guide_dismissed_v1", "1");
      } catch { /* ignore */ }
      return next;
    });
  }, []);

  const activeProgram = useMemo(
    () => userPrograms.find(p => p.id === activeProgramId) ?? null,
    [userPrograms, activeProgramId]
  );
  const scheduledDay = activeProgram ? scheduledProgramDay(activeProgram.data) : null;
  const todayScheduledDayIndex = scheduledDay?.day_index ?? null;
  const activeDay = selectedDayIndex == null ? scheduledDay
    : activeProgram?.data.days.find(day => day.day_index === selectedDayIndex) ?? null;

  // Equipment required across the entire active program and for the active day
  const programEquipmentInfo = useMemo(() => {
    if (!activeProgram || !library.catalog.length) {
      return { allEqIds: [] as string[], dayEqIds: [] as string[], placedIds: new Set<string>(), missingIds: [] as string[] };
    }
    const allSet = new Set<string>();
    for (const d of activeProgram.data.days) {
      for (const ex of d.exercises) {
        const eq = findEquipmentForProgramExercise(ex, library.catalog);
        if (eq) allSet.add(eq.id);
      }
    }
    const daySet = new Set<string>();
    for (const ex of activeDay?.exercises ?? []) {
      const eq = findEquipmentForProgramExercise(ex, library.catalog);
      if (eq) daySet.add(eq.id);
    }
    const placedIds = new Set<string>();
    for (const m of machines) {
      if (allSet.has(baseId(m.id)) || allSet.has(m.id)) placedIds.add(m.id);
    }
    const missingIds = [...allSet].filter(eqId => !machines.some(m => baseId(m.id) === eqId || m.id === eqId));
    return { allEqIds: [...allSet], dayEqIds: [...daySet], placedIds, missingIds };
  }, [activeProgram, activeDay, library.catalog, machines]);

  const todayStr = useLocalToday();
  const getTodaySetsForExercise = useCallback((ex: UserProgramExercise) => {
    return trainingLogs
      .filter(l => l.date === todayStr && (l.exercise_name === ex.exercise_name || l.exercise_name === ex.display_name))
      .reduce((sum, l) => sum + Math.max(1, l.sets || 1), 0);
  }, [trainingLogs, todayStr]);

  const getLastWeightForAction = useCallback((actionName: string, fallbackWeight?: number | null) => {
    if (fallbackWeight != null) return fallbackWeight;
    const prev = trainingLogs.find(l => l.exercise_name === actionName && l.weight_kg > 0);
    if (prev) return prev.weight_kg;
    return 20;
  }, [trainingLogs]);

  const getTodaySetsForActionName = useCallback((actionName: string) => {
    return trainingLogs
      .filter(l => l.date === todayStr && l.exercise_name === actionName)
      .reduce((sum, l) => sum + Math.max(1, l.sets || 1), 0);
  }, [trainingLogs, todayStr]);

  useEffect(() => {
    let alive = true;
    const restore = (id: number | null) => {
      if (!alive || !id) return;
      timerOwner.current = id;
      try {
        const raw = localStorage.getItem(`fitlog_active_workout_v2:${id}`);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(parsed.date) || !Number.isFinite(parsed.accumulatedSec) || parsed.accumulatedSec < 0) return;
        timerClientId.current = typeof parsed.client_id === "string" ? parsed.client_id : newClientId();
        const extra = !parsed.paused && typeof parsed.startedAt === "number" ? Math.max(0, Math.floor((Date.now()-parsed.startedAt)/1000)) : 0;
        // Retain an unfinished prior-day workout instead of silently throwing its duration away.
        const capped = parsed.accumulatedSec + extra > WORKOUT_MAX_SEC;
        setWorkoutTimer({ date: parsed.date, startedAt: capped ? null : parsed.startedAt, accumulatedSec: capped ? WORKOUT_MAX_SEC : parsed.accumulatedSec, paused: capped || Boolean(parsed.paused) });
        if (capped) setUpgradeNotice("上次计时已暂停在 4 小时，请结束保存后开始新训练。");
      } catch { /* retain malformed legacy storage for manual recovery */ }
    };
    fetch(apiPath("/auth/me")).then(r => r.json()).then(data => restore(Number(data.user?.id) || null)).catch(() => restore(accountOwner()));
    return () => { alive = false; };
  }, []);

  const ensureWorkoutSessionStarted = useCallback(() => {
    if (endingWorkout.current || !timerOwner.current || timerOwner.current !== accountOwner()) { setUpgradeNotice("请联网确认当前账号后开始训练。"); return; }
    setWorkoutTimer(prev => {
      const today = todayLocalDate();
      if (prev.startedAt !== null && !prev.paused) {
        return prev;
      }
      const next = {
        date: prev.accumulatedSec > 0 ? prev.date : today,
        startedAt: Date.now(),
        accumulatedSec: prev.accumulatedSec,
        paused: false,
      };
      try {
        window.localStorage.setItem(timerKey(), JSON.stringify({ ...next, client_id: timerClientId.current }));
      } catch { /* ignore */ }
      return next;
    });
  }, []);

  const toggleWorkoutSessionPause = useCallback(() => {
    if (endingWorkout.current || !timerOwner.current || timerOwner.current !== accountOwner()) { setUpgradeNotice("请联网确认当前账号后开始训练。"); return; }
    setWorkoutTimer(prev => {
      const today = todayLocalDate();
      if (prev.startedAt === null && prev.accumulatedSec === 0) {
        const started = { date: today, startedAt: Date.now(), accumulatedSec: 0, paused: false };
        try { window.localStorage.setItem(timerKey(), JSON.stringify({ ...started, client_id: timerClientId.current })); } catch { /* ignore */ }
        return started;
      }
      if (prev.paused) {
        const resumed = { ...prev, startedAt: Date.now(), paused: false };
        try { window.localStorage.setItem(timerKey(), JSON.stringify({ ...resumed, client_id: timerClientId.current })); } catch { /* ignore */ }
        return resumed;
      }
      const extra = prev.startedAt ? Math.max(0, Math.floor((Date.now() - prev.startedAt) / 1000)) : 0;
      const pausedState = {
        date: prev.date,
        startedAt: null,
        accumulatedSec: prev.accumulatedSec + extra,
        paused: true,
      };
      try { window.localStorage.setItem(timerKey(), JSON.stringify({ ...pausedState, client_id: timerClientId.current })); } catch { /* ignore */ }
      return pausedState;
    });
  }, []);

  const endWorkoutSession = useCallback(async () => {
    if (endingWorkout.current) return;
    if (!timerOwner.current || timerOwner.current !== accountOwner()) { setUpgradeNotice("账号已切换，请切回原账号保存训练。"); return; }
    const seconds = Math.min(WORKOUT_MAX_SEC, workoutTimer.accumulatedSec + (!workoutTimer.paused && workoutTimer.startedAt ? Math.max(0,Math.floor((Date.now()-workoutTimer.startedAt)/1000)) : 0));
    if (seconds < 1) { setUpgradeNotice("计时不足 1 秒，请稍后结束。"); return; }
    endingWorkout.current = true;
    const paused = { ...workoutTimer, startedAt: null, accumulatedSec: seconds, paused: true };
    setWorkoutTimer(paused);
    try {
      localStorage.setItem(timerKey(),JSON.stringify({ ...paused, client_id: timerClientId.current }));
      const response = await fetch(apiPath("/training/sessions"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: paused.date, duration_seconds: seconds, client_id: timerClientId.current }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "训练计时保存失败");
      localStorage.removeItem(timerKey());
      timerClientId.current = newClientId();
      setWorkoutTimer({ date: todayLocalDate(), startedAt: null, accumulatedSec: 0, paused: false });
      setWorkoutElapsedSec(0);
      setUpgradeNotice(data.queued ? "整场计时已保存在本机，联网后自动同步。" : "整场训练计时已保存，可在训练页查看。");
    } catch (error) { setUpgradeNotice(error instanceof Error ? error.message : "保存失败，计时已暂停，请重试结束训练。"); }
    finally { endingWorkout.current = false; }
  }, [workoutTimer]);

  useEffect(() => {
    const computeElapsed = () => {
      const extra =
        !workoutTimer.paused && workoutTimer.startedAt
          ? Math.max(0, Math.floor((Date.now() - workoutTimer.startedAt) / 1000))
          : 0;
      const total = workoutTimer.accumulatedSec + extra;
      if (total > WORKOUT_MAX_SEC) {
        // 超过上限自动暂停在上限，避免挂机一夜显示 600+ 分钟。
        const capped = { date: workoutTimer.date, startedAt: null, accumulatedSec: WORKOUT_MAX_SEC, paused: true };
        try { window.localStorage.setItem(timerKey(), JSON.stringify({ ...capped, client_id: timerClientId.current })); } catch { /* ignore */ }
        setWorkoutTimer(capped);
        setUpgradeNotice("训练计时已超过 4 小时，已自动暂停；可在「…」里结束训练。");
        return;
      }
      setWorkoutElapsedSec(total);
    };
    computeElapsed();
    if (workoutTimer.paused || !workoutTimer.startedAt) return;
    const id = window.setInterval(computeElapsed, 1000);
    return () => window.clearInterval(id);
  }, [workoutTimer]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync(); query.addEventListener("change", sync); return () => query.removeEventListener("change", sync);
  }, []);
  const animate = motion && !reducedMotion;
  useEffect(() => {
    if (!exitingView) return;
    const timer = window.setTimeout(() => setExitingView(null), 500);
    return () => window.clearTimeout(timer);
  }, [exitingView, view]);
  function switchView(next: "2d" | "3d" | "list") {
    if (next === view) return;
    setExitingView(animate && (view === "2d" || view === "3d") && (next === "2d" || next === "3d") ? view : null);
    setView(next);
    if (next === "3d") setUnavailable(false);
    try {
      window.localStorage.setItem("fitlog_gym_view_mode_v1", next);
    } catch { /* ignore */ }
  }
  const fallBack = useCallback(() => { setUnavailable(true); setExitingView(null); setView("2d"); }, []);
  const addRecord = useCallback((record: Omit<DemoSet, "id">) => {
    setRecords(current => [...current, { ...record, id: (current.at(-1)?.id ?? 0) + 1 }]);
  }, []);
  const selected = machines.find(machine => machine.id === selectedId) ?? machines[0];
  const activeId = selected?.id ?? null;
  const activeFocus = machines.some(m => m.id === focusId) ? focusId : null;

  // QA2 #3: remember the action picked per machine so the coach demonstrates that exercise.
  const [actionByMachine, setActionByMachine] = useState<Record<string, string>>({});
  const defaultSelectedAction = useMemo(
    () => (selected ? getDefaultActionForMachine(selected, activeDay, activeProgram) : undefined),
    [selected, activeDay, activeProgram]
  );
  const effectiveActionId = selected ? (actionByMachine[selected.id] ?? defaultSelectedAction?.id ?? selected.actions[0]?.id ?? "") : "";
  const selectedActionName = selected ? (selected.actions.find(a => a.id === effectiveActionId) ?? defaultSelectedAction ?? selected.actions[0])?.name : undefined;
  const selectedDemo: DemoName | undefined = selected ? demoForAction(selected.kind, gymAsset(selected.kind).demo, selectedActionName) : undefined;
  const pickAction = useCallback((machineId: string, actionId: string) => setActionByMachine(current => ({ ...current, [machineId]: actionId })), []);
  const selectMachine = useCallback((id: string) => {
    setSelectedId(id);
    setFocusId(id);
    if (selectedMuscle === "all") return;
    const matching = machines.find((machine) => machine.id === id)?.actions
      .filter((action) => actionMatchesMuscleFilter(action, selectedMuscle, selectedSubMuscle)) ?? [];
    if (matching.length) {
      setActionByMachine((current) => matching.some((action) => action.id === current[id])
        ? current : { ...current, [id]: matching[0].id });
    }
  }, [machines, selectedMuscle, selectedSubMuscle]);
  const [demoSheetTarget, setDemoSheetTarget] = useState<ExerciseDemoTarget | null>(null);


  // Auto-select machine & action when entering from /exercises with ?machine=...&action=...
  useEffect(() => {
    if (!deepLinkTargetRef.current || library.loading || !machines.length) return;
    const { machine: mParam, action: aParam } = deepLinkTargetRef.current;
    deepLinkTargetRef.current = null;
    if (!mParam && !aParam) return;
    let targetMachine = mParam
      ? machines.find(m => m.id === mParam || baseId(m.id) === mParam)
      : undefined;
    if (!targetMachine && aParam) {
      targetMachine = machines.find(m => m.actions.some(a => a.id === aParam || a.name === aParam));
    }
    if (targetMachine) {
      setSelectedId(targetMachine.id);
      setFocusId(targetMachine.id);
      if (aParam) {
        const act = targetMachine.actions.find(a => a.id === aParam || a.name === aParam);
        if (act) pickAction(targetMachine.id, act.id);
      }
      setMuscleNavCollapsed(true);
    }
  }, [library.loading, machines, pickAction]);

  // Auto-focus first program exercise when entering with ?mode=program
  useEffect(() => {
    if (!initialProgramModeRef.current || library.loading || !activeDay || !machines.length || !library.catalog.length) return;
    initialProgramModeRef.current = false;
    const firstUnfinished = activeDay.exercises.find(ex => getTodaySetsForExercise(ex) < ex.sets) ?? activeDay.exercises[0];
    if (!firstUnfinished) return;
    const m = findPlacedMachineForExercise(firstUnfinished, machines, library.catalog);
    if (m) {
      setSelectedId(m.id);
      setFocusId(m.id);
      const actId = findActionIdForExercise(firstUnfinished, m);
      if (actId) pickAction(m.id, actId);
    }
  }, [activeDay, library.loading, machines, library.catalog, getTodaySetsForExercise, pickAction]);

  // Coach walk: one timeline shared by the 2D map and the 3D scene.
  const [walk, setWalk] = useState<CoachWalk>(() => planWalk({ x: 0, z: 0 }, undefined, [], { width: 1, depth: 1, lengthCells: 2, depthCells: 2, aisle: { z0: 0, z1: 0 }, entrance: { x: 0, z: 0 } }, 0));
  const walkRef = useRef(walk); walkRef.current = walk;
  const plannedFor = useRef<string>("");
  const lastTargetId = useRef<string | null>(null);
  useEffect(() => {
    if (library.loading || library.error) return;
    const target = machines.find(m => m.id === activeId);
    const key = target ? `${target.id}:${target.col}:${target.row}:${target.rot}:${selectedDemo}` : `none:${room.width}`;
    if (plannedFor.current === key) return;
    const first = plannedFor.current === "";
    const sameMachine = Boolean(target && lastTargetId.current === target.id);
    plannedFor.current = key;
    lastTargetId.current = target?.id ?? null;
    const now = performance.now();
    const targetSpot = target ? coachTarget(target, selectedDemo) : null;
    const from = (first || sameMachine) && targetSpot?.use
      ? { x: targetSpot.use.x, z: targetSpot.use.z }
      : first
        ? { x: room.entrance.x - 0.5, z: room.entrance.z }
        : sampleWalk(walkRef.current, now, animate);
    setWalk(planWalk({ x: from.x, z: from.z }, target, machines, room, now, selectedDemo));
  }, [activeId, machines, room, animate, library.loading, library.error, selectedDemo]);

  function commit(items: LayoutItem[], length = library.layout.length) { library.update({ length, items }); }
  function tryPlace(item: LayoutItem): string | null {
    const layout = library.layout;
    const problem = placementProblem(item, layout, catalogById);
    if (problem) return PROBLEM_TEXT[problem];
    commit(layout.items.map(x => x.id === item.id ? item : x));
    return null;
  }
  const checkMove = useCallback((id: string, col: number, row: number) => {
    const item = library.layout.items.find(x => x.id === id); if (!item) return null;
    const problem = placementProblem({ ...item, col, row }, library.layout, catalogById);
    return problem ? `放不下：${PROBLEM_TEXT[problem]}` : null;
  }, [library.layout, catalogById]);
  const moveTo = useCallback((id: string, col: number, row: number) => {
    const item = library.layout.items.find(x => x.id === id); if (!item) return;
    const problem = tryPlace({ ...item, col, row });
    setEditMessage(problem ? `没有移动：${problem}。` : `已移动${catalogById.get(id)?.name}，吸附到 0.5 米网格。`);
    setSelectedId(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library.layout, catalogById]);
  function nudge(dc: number, dr: number) {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id); if (!item) return;
    for (let step = 1; step <= 12; step++) {
      const candidate = { ...item, col: item.col + dc * step, row: item.row + dr * step };
      if (!placementProblem(candidate, library.layout, catalogById)) { commit(library.layout.items.map(x => x.id === item.id ? candidate : x)); setEditMessage(`已移动${selected.name} ${step * 0.5} 米。`); return; }
    }
    setEditMessage(`${selected.name}这个方向放不下了（场地边界、通道或间距不足）。`);
  }
  function rotate() {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id), equipment = catalogById.get(selected.id); if (!item || !equipment) return;
    const rot = (item.rot + 1) % 4 as Rot;
    const before = footprintCells(equipment, item.rot), after = footprintCells(equipment, rot);
    const col = item.col + Math.round((before.w - after.w) / 2), row = item.row + Math.round((before.d - after.d) / 2);
    const offsets = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2], [-2, 0], [2, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]];
    for (const [dc, dr] of offsets) {
      const candidate = { ...item, rot, col: col + dc, row: row + dr };
      if (!placementProblem(candidate, library.layout, catalogById)) { commit(library.layout.items.map(x => x.id === item.id ? candidate : x)); setEditMessage(`已将${selected.name}旋转 90°。`); return; }
    }
    setEditMessage(`${selected.name}旋转后放不下，请先移到更空的位置。`);
  }
  function tidy() { library.update(tidyLayout(library.layout, catalogById)); setEditMessage("已按固定间距重新整理，并收紧场地长度。"); }
  function addMachine(equipmentId: string) {
    const equipment = catalogById.get(equipmentId); if (!equipment) return;
    const id = nextInstanceId(equipment, ids); if (!id) return;
    const next = autoPlace([id], library.layout, catalogById);
    if (!next.items.some(item => item.id === id)) { setEditMessage(`场地已满，放不下${equipment.name}。`); return; }
    library.update(next); setSelectedId(id); setFocusId(null);
    if (removed?.item.id === id) setRemoved(null);
    const grew = next.length > library.layout.length, n = instanceNumber(id);
    setEditMessage(`已添加${equipment.name}${n > 1 ? ` ${n}` : ""}，吸附到最近的空位${grew ? "，场地已加长" : ""}。`);
  }
  function locateMachine(equipmentId: string, actionName?: string) {
    const placed = machines.find(m => m.id === equipmentId || baseId(m.id) === equipmentId); if (!placed) return;
    setShowLibrary(false);
    selectMachine(placed.id);
    if (actionName) {
      const act = placed.actions.find(a => a.name === actionName);
      if (act) pickAction(placed.id, act.id);
    }
    setEditMessage(`${placed.name}已在场馆里，已为你定位并展示教练动作示范。`);
  }
  function removeMachine() {
    if (!selected) return;
    const item = library.layout.items.find(x => x.id === selected.id); if (!item) return;
    const next = library.layout.items.filter(x => x.id !== selected.id);
    setRemoved({ item, name: selected.name });
    commit(next); setSelectedId(next[0]?.id ?? null); setFocusId(null);
    setEditMessage(`已从场馆移除${selected.name}，训练库和记录保留。`);
  }
  function undoRemove() {
    if (!removed || ids.includes(removed.item.id)) return;
    const ok = !placementProblem(removed.item, library.layout, catalogById);
    library.update(ok ? { ...library.layout, items: [...library.layout.items, removed.item] } : autoPlace([removed.item.id], library.layout, catalogById));
    setSelectedId(removed.item.id); setFocusId(null); setRemoved(null); setEditMessage(ok ? "已恢复器械到原位置。" : "已恢复器械，原位置被占用，已放到最近的空位。");
  }

  // Improvement 1: 一键清空场馆器材并立即自动保存 + 撤销清空 + 恢复默认场馆
  async function clearAllMachines() {
    if (library.loading || library.error || library.saving || !library.layout.items.length) return;
    const backup = library.layout;
    setClearedBackup(backup);
    setRemoved(null);
    setEditing(false);
    setSelectedId(null);
    setFocusId(null);
    const ok = await library.saveLayout({ length: MIN_LENGTH_CELLS, items: [] }, "已清空场馆全部器材并自动保存到账号。");
    setEditMessage(ok ? `已清空全部 ${backup.items.length} 件器材并自动保存。可随时点击「撤销清空」恢复。` : "已清空当前画布，请点击保存场馆重试同步。");
  }
  async function undoClearAll() {
    if (!clearedBackup || library.saving) return;
    const backup = clearedBackup;
    setClearedBackup(null);
    const ok = await library.saveLayout(backup, "已撤销清空，恢复全部原有器材并自动保存。");
    setSelectedId(backup.items[0]?.id ?? null);
    setFocusId(null);
    setEditMessage(ok ? `已恢复清空前的 ${backup.items.length} 件器材并自动保存。` : "已恢复器材到画布，请点击保存场馆。");
  }
  async function restoreDefaultGym() {
    if (library.saving) return;
    const def = autoPlace(DEFAULT_EQUIPMENT, { length: MIN_LENGTH_CELLS, items: [] }, catalogById);
    setClearedBackup(null);
    const ok = await library.saveLayout(def, "已恢复默认场馆布局并自动保存。");
    setSelectedId(def.items[0]?.id ?? null);
    setFocusId(null);
    setEditMessage(ok ? `已恢复默认场馆（${def.items.length} 件器材）并自动保存。` : "已恢复默认场馆，请点击保存场馆。");
  }
  async function placeProgramEquipment(mode: "replace" | "merge") {
    if (!activeProgram || !programEquipmentInfo.allEqIds.length || library.saving) return;
    const base: GymLayout = mode === "replace" ? { length: MIN_LENGTH_CELLS, items: [] } : library.layout;
    const toPlace = mode === "replace" ? programEquipmentInfo.allEqIds : programEquipmentInfo.missingIds;
    const next = autoPlace(toPlace, base, catalogById);
    if (mode === "replace" && library.layout.items.length) setClearedBackup(library.layout);
    const ok = await library.saveLayout(
      next,
      mode === "replace"
        ? `已为您摆放「${activeProgram.title}」专属的 ${next.items.length} 件器材并自动保存。`
        : `已补齐「${activeProgram.title}」缺失的 ${toPlace.length} 件器材并自动保存。`
    );
    const firstId = next.items[0]?.id ?? null;
    if (firstId) { setSelectedId(firstId); setFocusId(firstId); }
    setEditMessage(ok ? (mode === "replace" ? `场馆已切换为「${activeProgram.title}」专属器材（共 ${next.items.length} 件）。` : `已补齐 ${toPlace.length} 件计划器材并自动保存。`) : "已更新场馆器材，请点击保存场馆。");
  }

  // Clicking a step pill in 燃记教练计划跟练条
  const handleSelectProgramStep = useCallback(async (ex: UserProgramExercise) => {
    let targetMachine = findPlacedMachineForExercise(ex, machines, library.catalog);
    if (!targetMachine) {
      const eq = findEquipmentForProgramExercise(ex, library.catalog);
      if (eq) {
        const next = autoPlace([eq.id], library.layout, catalogById);
        await library.saveLayout(next, `已自动将「${eq.name}」摆入场馆并保存。`);
        const placed = placeLayout(next, library.catalog).machines;
        targetMachine = placed.find(m => baseId(m.id) === eq.id || m.id === eq.id);
      }
    }
    if (targetMachine) {
      setSelectedId(targetMachine.id);
      setFocusId(targetMachine.id);
      const actId = findActionIdForExercise(ex, targetMachine);
      if (actId) pickAction(targetMachine.id, actId);
      setEditMessage(`正在跟练：${ex.display_name}（${doseLabel(ex)}）`);
    }
  }, [machines, library, catalogById, pickAction]);

  const triggerRestFinishedFeedback = useCallback((finishedTimer: NonNullable<typeof restTimer>) => {
    if (restAlertEnabled) {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate([180, 80, 220]);
        }
      } catch { /* ignore */ }
      playRestDoneChime();
    }
    if (finishedTimer.finishedExerciseSets && finishedTimer.nextEx) {
      if (autoAdvanceNext) {
        handleSelectProgramStep(finishedTimer.nextEx);
        setRestDoneNotice({
          text: `休息结束！「${finishedTimer.label}」已满组，已自动为您推进至下一动作「${finishedTimer.nextEx.display_name}」`,
          nextEx: finishedTimer.nextEx
        });
      } else {
        setRestDoneNotice({
          text: `休息结束！「${finishedTimer.label}」全部组数已完成，可前往下一动作「${finishedTimer.nextEx.display_name}」`,
          nextEx: finishedTimer.nextEx
        });
      }
    } else {
      setRestDoneNotice({
        text: `休息结束！请开始「${finishedTimer.label}」下一组训练`,
        nextEx: finishedTimer.nextEx ?? null
      });
    }
  }, [restAlertEnabled, autoAdvanceNext, handleSelectProgramStep]);

  useEffect(() => {
    if (!restTimer) { setRestRemaining(0); return; }
    let completed = false;
    const tick = () => {
      const left = Math.max(0, Math.ceil((restTimer.until - Date.now()) / 1000));
      setRestRemaining(left);
      if (left <= 0 && !completed) {
        completed = true;
        const snapshot = restTimer;
        setRestTimer(null);
        triggerRestFinishedFeedback(snapshot);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [restTimer, triggerRestFinishedFeedback]);

  const toggleRestAlert = useCallback(() => {
    setRestAlertEnabled(prev => {
      const next = !prev;
      try { window.localStorage.setItem("fitlog:gym:restAlert", next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const toggleAutoAdvance = useCallback(() => {
    setAutoAdvanceNext(prev => {
      const next = !prev;
      try { window.localStorage.setItem("fitlog:gym:autoAdvance", next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const muscleMatchedMachineIds = useMemo(() => {
    if (selectedMuscle === "all") return null;
    const set = new Set<string>();
    for (const m of machines) {
      if (m.actions.some(a => actionMatchesMuscleFilter(a, selectedMuscle, selectedSubMuscle))) {
        set.add(m.id);
      }
    }
    return set;
  }, [machines, selectedMuscle, selectedSubMuscle]);

  const highlightIds = useMemo(() => {
    if (muscleMatchedMachineIds) return muscleMatchedMachineIds;
    if (filterMode === "all" || !activeProgram) return null;
    return programEquipmentInfo.placedIds;
  }, [muscleMatchedMachineIds, filterMode, activeProgram, programEquipmentInfo.placedIds]);

  const displayedMachines = useMemo(() => {
    let list = machines;
    if (muscleMatchedMachineIds) {
      const byMuscle = list.filter(m => muscleMatchedMachineIds.has(m.id));
      if (byMuscle.length) list = byMuscle;
    } else if (filterMode !== "all" && activeProgram) {
      const byProg = list.filter(m => programEquipmentInfo.placedIds.has(m.id));
      if (byProg.length) list = byProg;
    }
    return list;
  }, [machines, muscleMatchedMachineIds, filterMode, activeProgram, programEquipmentInfo.placedIds]);

  // Match the currently selected machine & action to the active day's exercises (or another day in activeProgram)
  const activeStepContext = useMemo(() => {
    if (!activeProgram || !activeDay || !selected) return null;
    const currentAction = selected.actions.find(a => a.id === effectiveActionId) ?? defaultSelectedAction ?? selected.actions[0];
    if (!currentAction) return null;
    const stepIndex = activeDay.exercises.findIndex(ex =>
      (ex.exercise_id !== null && String(ex.exercise_id) === currentAction.id) ||
      ex.exercise_name === currentAction.name ||
      ex.display_name === currentAction.name
    );
    if (stepIndex >= 0) {
      const ex = activeDay.exercises[stepIndex];
      const nextEx = activeDay.exercises[stepIndex + 1] ?? null;
      return { ex, stepIndex, nextEx, day: activeDay, program: activeProgram, isOtherDay: false };
    }
    for (const d of activeProgram.data.days) {
      if (d.day_index === activeDay.day_index) continue;
      const otherActionIdx = d.exercises.findIndex(ex =>
        (ex.exercise_id !== null && String(ex.exercise_id) === currentAction.id) ||
        ex.exercise_name === currentAction.name ||
        ex.display_name === currentAction.name
      );
      if (otherActionIdx >= 0) {
        const ex = d.exercises[otherActionIdx];
        const nextEx = d.exercises[otherActionIdx + 1] ?? null;
        return { ex, stepIndex: otherActionIdx, nextEx, day: d, program: activeProgram, isOtherDay: true };
      }
    }
    // Only fall back to machine-level match when user hasn't explicitly chosen a non-program action on this machine
    const userPickedOtherAction = Boolean(actionByMachine[selected.id]);
    if (!userPickedOtherAction) {
      const machineStepIndex = activeDay.exercises.findIndex(ex => {
        const eq = findEquipmentForProgramExercise(ex, library.catalog);
        return eq && (eq.id === baseId(selected.id) || eq.id === selected.id);
      });
      if (machineStepIndex >= 0) {
        const ex = activeDay.exercises[machineStepIndex];
        const nextEx = activeDay.exercises[machineStepIndex + 1] ?? null;
        return { ex, stepIndex: machineStepIndex, nextEx, day: activeDay, program: activeProgram, isOtherDay: false };
      }
      for (const d of activeProgram.data.days) {
        if (d.day_index === activeDay.day_index) continue;
        const otherMachineIdx = d.exercises.findIndex(ex => {
          const eq = findEquipmentForProgramExercise(ex, library.catalog);
          return eq && (eq.id === baseId(selected.id) || eq.id === selected.id);
        });
        if (otherMachineIdx >= 0) {
          const ex = d.exercises[otherMachineIdx];
          const nextEx = d.exercises[otherMachineIdx + 1] ?? null;
          return { ex, stepIndex: otherMachineIdx, nextEx, day: d, program: activeProgram, isOtherDay: true };
        }
      }
    }
    return null;
  }, [activeProgram, activeDay, selected, effectiveActionId, defaultSelectedAction, library.catalog, actionByMachine]);

  // Optimization 1: Compute 3D glowing floor route path from current machine to next step machine
  const routePath: GymRoutePath | null = useMemo(() => {
    if (!activeProgram || !activeDay || !selected || editing) return null;
    let nextEx = activeStepContext?.nextEx ?? null;
    let nextStepIdx = activeStepContext ? activeStepContext.stepIndex + 1 : -1;
    if (!nextEx) {
      const undoneIdx = activeDay.exercises.findIndex(ex => getTodaySetsForExercise(ex) < ex.sets);
      const fallbackIdx = undoneIdx >= 0 ? undoneIdx : 0;
      const candidate = activeDay.exercises[fallbackIdx];
      if (candidate) {
        const candMachine = findPlacedMachineForExercise(candidate, machines, library.catalog);
        if (candMachine && candMachine.id !== selected.id) {
          nextEx = candidate;
          nextStepIdx = fallbackIdx;
        } else if (activeDay.exercises[fallbackIdx + 1]) {
          nextEx = activeDay.exercises[fallbackIdx + 1];
          nextStepIdx = fallbackIdx + 1;
        }
      }
    }
    if (!nextEx) return null;
    const targetMachine = findPlacedMachineForExercise(nextEx, machines, library.catalog);
    if (!targetMachine || targetMachine.id === selected.id) return null;
    const fromSpot = coachTarget(selected, selectedDemo);
    const planned = planWalk({ x: fromSpot.use.x, z: fromSpot.use.z }, targetMachine, machines, room, 0);
    return {
      fromId: selected.id,
      toId: targetMachine.id,
      points: planned.points,
      stepBadge: STEP_CIRCLES[nextStepIdx] ?? `#${nextStepIdx + 1}`,
      stepLabel: `${nextEx.display_name}（${targetMachine.name}）`
    };
  }, [activeProgram, activeDay, selected, selectedDemo, editing, activeStepContext, machines, library.catalog, room, getTodaySetsForExercise]);

  const programActionIdsByMachine = useMemo(() => {
    const map = new globalThis.Map<string, Set<string>>();
    if (!activeProgram) return map;
    const exList = activeProgram.data.days.flatMap(d => d.exercises);
    for (const m of machines) {
      const set = new Set<string>();
      for (const ex of exList) {
        for (const a of m.actions) {
          if ((ex.exercise_id !== null && String(ex.exercise_id) === a.id) || ex.exercise_name === a.name || ex.display_name === a.name) {
            set.add(a.id);
          }
        }
      }
      if (set.size > 0) map.set(m.id, set);
    }
    return map;
  }, [activeProgram, machines]);

  // Set of action IDs and names on the selected machine that belong to activeProgram
  const programActionIdsOnSelected = useMemo(() => {
    const set = new Set<string>();
    if (!activeProgram || !selected) return set;
    const exList = activeProgram.data.days.flatMap(d => d.exercises);
    for (const ex of exList) {
      for (const a of selected.actions) {
        if ((ex.exercise_id !== null && String(ex.exercise_id) === a.id) || ex.exercise_name === a.name || ex.display_name === a.name) {
          set.add(a.id);
        }
      }
    }
    return set;
  }, [activeProgram, activeDay, selected]);

  const setSaveInFlight = useRef(false);
  const logRealTrainingSet = useCallback(async (payload: {
    machine: GymEquipment;
    actionId: string;
    actionName: string;
    mode: "load" | "reps" | "timed" | "hold";
    weight: number;
    reps: number;
    minutes: number;
    seconds: number;
    progEx?: UserProgramExercise | null;
    /** Muscle group from the exercise data (e.g. 胸 for 俯卧撑); falls back to the action on the machine, then the zone. */
    muscleGroup?: string | null;
  }) => {
    if (setSaveInFlight.current) return false;
    setSaveInFlight.current = true;
    try {
    const { machine, actionId, actionName, mode, weight, reps, minutes, seconds, progEx } = payload;
    const machineAction = machine.actions.find(a => a.id === actionId && a.name === actionName)
      ?? machine.actions.find(a => a.name === actionName || (progEx && a.name === progEx.exercise_name));
    const muscleGroup = payload.muscleGroup || machineAction?.muscleGroup || ZONE_LABELS[gymAsset(machine.kind).zone] || "全身";
    ensureWorkoutSessionStarted();
    const owner = accountOwner();
    const res = await fetch(apiPath(`/training/logs?timeZone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: todayLocalDate(),
        training_type: mode === "timed" ? "有氧运动" : "力量训练",
        muscle_group: muscleGroup,
        exercise_name: progEx?.exercise_name || actionName,
        sets: 1,
        reps: mode === "load" || mode === "reps" ? reps : mode === "hold" ? seconds : 0,
        weight_kg: mode === "load" ? weight : 0,
        duration_minutes: mode === "timed" ? minutes : 0,
        note: progEx && activeProgram && activeDay
          ? `来自 3D 场馆跟练「${activeProgram.title} · ${activeDay.title}」`
          : `来自 3D 场馆「${machine.name}」`
      })
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (!data?.log || owner !== accountOwner()) return false;
      const saved = data.log as TrainingLog;
      setTrainingLogs(prev => [saved, ...prev.filter(row => row.id !== saved.id)]);
      addRecord({
        machineId: machine.id,
        machineName: machine.name,
        timed: mode === "timed",
        mode,
        actionId,
        actionName,
        weight: mode === "load" ? weight : 0,
        reps: mode === "load" || mode === "reps" ? reps : 0,
        minutes: mode === "timed" ? minutes : 0,
        seconds: mode === "hold" ? seconds : 0
      });
      // 自重进阶：今天这一级的组数达标后提示下次换下一级。
      const exName = progEx?.exercise_name || actionName;
      const today = todayLocalDate();
      const todayReps = [reps, ...trainingLogs.filter(l => l.date === today && l.exercise_name === exName).map(l => l.reps)];
      const upgrade = mode === "reps" ? progressionUpgrade(exName, todayReps) : null;
      if (upgrade) setUpgradeNotice(`「${exName}」已达标（${upgrade.target}），下次可以升级到「${upgrade.next}」。`);
      const prevSets = progEx ? getTodaySetsForExercise(progEx) : 0;
      const newSetsCount = prevSets + 1;
      const targetSets = progEx?.sets ?? 3;
      const finishedExerciseSets = Boolean(progEx && newSetsCount >= targetSets);
      const stepIdx = progEx && activeDay ? activeDay.exercises.findIndex(e => e.uid === progEx.uid) : -1;
      const nextEx = stepIdx >= 0 && activeDay ? (activeDay.exercises[stepIdx + 1] ?? null) : null;
      setRestDoneNotice(null);
      const restSec = progEx?.rest_seconds ?? 60;
      if (restSec > 0) {
        setRestTimer({
          until: Date.now() + restSec * 1000,
          total: restSec,
          label: progEx?.display_name ?? actionName,
          finishedExerciseSets,
          nextEx
        });
      }
      return true;
    }
    return false;
    } finally { setSaveInFlight.current = false; }
  }, [addRecord, activeProgram, activeDay, getTodaySetsForExercise, ensureWorkoutSessionStarted, trainingLogs]);

  const sceneState = useMemo(
    () => ({ selectedId: activeId, focusId: activeFocus, motion: animate, showCoach, walk, editing, highlightIds, routePath }),
    [activeId, activeFocus, animate, showCoach, walk, editing, highlightIds, routePath]
  );

  const dayCompletedCount = useMemo(() => {
    if (!activeDay) return 0;
    return activeDay.exercises.filter(ex => getTodaySetsForExercise(ex) > 0).length;
  }, [activeDay, getTodaySetsForExercise]);

  const activePresetInfo = library.presets.find(p => p.slot === library.activeSlot);

  const baseMinimalSteps: MinimalStepItem[] = useMemo(() => {
    if (activeDay && activeDay.exercises.length > 0) {
      return activeDay.exercises.map((ex, idx) => {
        const pm = findPlacedMachineForExercise(ex, machines, library.catalog);
        const mode = findActionModeForExercise(ex, machines, library.catalog);
        // Not placed in the venue: use the exercise's own station from the catalog, else 自重 · 徒手 — never another machine.
        const station = pm ?? findEquipmentForProgramExercise(ex, library.catalog);
        const action = findActionForExercise(ex, machines, library.catalog);
        return {
          id: ex.uid || String(idx),
          name: ex.display_name || ex.exercise_name,
          exerciseName: ex.exercise_name,
          machineId: station?.id ?? (mode === "load" ? "row" : "bodyweight"),
          machineName: station?.name ?? fallbackStationName(mode),
          muscleGroup: action?.muscleGroup || null,
          lastSetText: lastSetTextFromLogs(trainingLogs, [ex.exercise_name, ex.display_name], mode, todayStr),
          muscleBadge: activeDay.focus || pm?.name || "今日训练",
          targetSets: ex.sets || 3,
          doneSets: getTodaySetsForExercise(ex),
          targetReps: String(ex.reps || "8-12"),
          mode,
          defaultWeight: mode === "load" ? getLastWeightForAction(ex.exercise_name, ex.weight_kg) : 0,
          defaultReps: defaultAmountForMode(mode, ex.reps),
          coachNote: ex.note || "",
        };
      });
    }
    if (activeProgram) return [];
    return [
      {
        id: "step-row-single",
        name: "单臂器械划船",
        machineId: "row",
        machineName: "坐姿划船机",
        muscleBadge: "背 · 背阔肌",
        targetSets: 3,
        doneSets: getTodaySetsForActionName("单臂器械划船"),
        targetReps: "8-12",
        defaultWeight: 20,
        defaultReps: 10,
        coachNote: "沉肩肘贴体侧向后拉至下腹侧，顶峰收缩1秒",
      },
      {
        id: "step-row-wide",
        name: "开肘坐姿划船",
        machineId: "row",
        machineName: "坐姿划船机",
        muscleBadge: "背 · 上背厚度",
        targetSets: 3,
        doneSets: getTodaySetsForActionName("开肘坐姿划船"),
        targetReps: "10-12",
        defaultWeight: 25,
        defaultReps: 10,
        coachNote: "大臂外展45-60度，挤压上背中缝与斜方肌中下束",
      },
      {
        id: "step-lat-pull",
        name: "高位下拉",
        machineId: "lat",
        machineName: "高位下拉机",
        muscleBadge: "背 · 背阔肌宽度",
        targetSets: 4,
        doneSets: getTodaySetsForActionName("高位下拉"),
        targetReps: "8-12",
        defaultWeight: 35,
        defaultReps: 10,
        coachNote: "挺胸微后仰，意念用手肘往裤兜方向下拉",
      },
    ];
  }, [activeProgram, activeDay, machines, library.catalog, getTodaySetsForActionName, getTodaySetsForExercise, getLastWeightForAction, trainingLogs, todayStr]);

  const minimalSteps: MinimalStepItem[] = useMemo(() => {
    const baseNames = new Set(baseMinimalSteps.map(s => s.name));
    const extras = customMinimalSteps
      .filter(s => !baseNames.has(s.name))
      .map(s => ({
        ...s,
        doneSets: getTodaySetsForActionName(s.name),
        lastSetText: lastSetTextFromLogs(trainingLogs, [s.name], s.mode ?? "load", todayStr),
      }));
    return [...baseMinimalSteps, ...extras];
  }, [baseMinimalSteps, customMinimalSteps, getTodaySetsForActionName, trainingLogs, todayStr]);

  // Sync the dose dials to the current step's plan target whenever the step itself changes
  // (initial load, program/day switch, auto-advance). Before this, the dials kept their
  // useState(10) initial value until the user tapped a step, so a 30 秒 hold showed 10 秒.
  const currentMinimalStep = minimalSteps[minimalStepIdx] ?? null;
  const prescription = activeDay?.exercises[minimalStepIdx];
  const minimalStepKey = currentMinimalStep ? JSON.stringify([activeProgramId, activeDay?.day_index,
    currentMinimalStep.id, currentMinimalStep.name, currentMinimalStep.mode, prescription?.reps, prescription?.weight_kg]) : "";
  useEffect(() => {
    if (!currentMinimalStep) return;
    setMinimalWeight(currentMinimalStep.defaultWeight);
    setMinimalReps(currentMinimalStep.defaultReps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimalStepKey]);

  // 「今日已完成组数」由数据库中今天的训练记录推导（刷新不清零）。
  const todayCompletedSetsLog = useMemo(() => {
    const modeByName = new globalThis.Map<string, GymLogMode>();
    for (const st of minimalSteps) if (st.mode) modeByName.set(st.name, st.mode);
    const today = trainingLogs
      .filter(l => l.date === todayStr)
      .slice()
      .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || "") || a.id - b.id);
    const out: Array<{ setNum: number; mode: GymLogMode; weight: number; reps: number; timeLabel: string; exerciseName: string }> = [];
    for (const l of today) {
      const mode: GymLogMode = modeByName.get(l.exercise_name)
        ?? (l.training_type === "有氧运动" || (l.duration_minutes > 0 && !l.reps) ? "timed" : l.weight_kg > 0 ? "load" : "reps");
      const n = Math.max(1, l.sets || 1);
      for (let k = 0; k < n; k++) {
        out.push({
          setNum: out.length + 1,
          mode,
          weight: l.weight_kg,
          reps: mode === "timed" ? l.duration_minutes : l.reps,
          timeLabel: (l.created_at || "").slice(11, 16),
          exerciseName: l.exercise_name,
        });
      }
    }
    return out;
  }, [trainingLogs, todayStr, minimalSteps]);

  function selectTrainingDay(index: number | null) {
    setSelectedDayIndex(index);
    setMinimalStepIdx(0); setCustomMinimalSteps([]);
    setFreeTraining(false);
  }

  const programPicker = activeProgram && (userPrograms.length > 1 ? (
    <select className="gym-prog-select" aria-label="切换燃记教练计划" value={activeProgram.id}
      onChange={event => {
        const next = Number(event.target.value);
        void owned.selectProgram(next);
      }}>
      {userPrograms.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
    </select>
  ) : <strong className="gym-prog-title">{activeProgram.title}</strong>);
  const restCard = activeProgram && !activeDay ? (
    <section className="gym-program-bar gym-rest-card" data-testid="gym-rest-day">
      <h2>今日休息</h2>
      {programPicker}
      <button type="button" className="gym-rest-free" onClick={() => {
        setFreeTraining(true); setLayoutModePersisted(true);
      }}>自由训练</button>
    </section>
  ) : null;
  if (owned.error && !owned.state) return <div className="page-stack gym-page"><p role="alert">{owned.error}</p><button type="button" onClick={owned.retry}>重试</button></div>;
  if (minimalMode && (!programsReady || (restCard && !freeTraining))) {
    return <div className="page-stack gym-page is-minimal-mode">
      <GymHeaderNav minimal onSetMinimal={setLayoutModePersisted} todaySets={todayCompletedSetsLog.length} />
      {programsReady ? restCard : <p className="gym-notice" role="status">正在读取训练安排…</p>}
    </div>;
  }

  if (minimalMode) {
    const curStep = minimalSteps[minimalStepIdx] ?? minimalSteps[0];
    // The step's own station: placed instance, else the catalog entry, else a bodyweight pseudo-station.
    // (Falling back to machines[0] made 俯卧撑 log as 坐姿划船机 / 固定器械.)
    const targetMachine: GymEquipment | undefined =
      machines.find(m => m.id === curStep?.machineId)
      ?? machines.find(m => baseId(m.id) === curStep?.machineId)
      ?? (curStep ? catalogById.get(curStep.machineId) : undefined)
      ?? (curStep && (curStep.mode ?? "load") !== "load" ? bodyweightStation(curStep.machineName) : undefined)
      ?? machines[0];
    const minimalReady = !library.loading && !library.error && Boolean(targetMachine);
    return (
      <div className="page-stack gym-page is-minimal-mode" data-motion={animate}>
        <MinimalGymView
          dayTitle={activeDay ? activeDay.title.replace(/^Day\s*\d+\s*[·•]?\s*/i, "") : "自由训练"}
          programTitle={activeDay ? activeProgram?.title : undefined}
          notice={upgradeNotice}
          onDismissNotice={() => setUpgradeNotice(null)}
          workoutElapsedSec={workoutElapsedSec}
          workoutRunning={Boolean(workoutTimer.startedAt && !workoutTimer.paused)}
          workoutPaused={workoutTimer.paused}
          onToggleWorkoutTimer={toggleWorkoutSessionPause}
          onStartWorkoutTimer={ensureWorkoutSessionStarted}
          onEndWorkout={endWorkoutSession}
          onSwitchToFullVenue={(targetView) => {
            setLayoutModePersisted(false);
            setMuscleNavCollapsed(true);
            if (targetView) switchView(targetView);
          }}
          steps={minimalSteps}
          activeStepIndex={minimalStepIdx}
          onSelectStep={(idx) => {
            setMinimalStepIdx(idx);
            const st = minimalSteps[idx];
            if (st) {
              setMinimalWeight(st.defaultWeight);
              setMinimalReps(st.defaultReps);
            }
          }}
          weight={minimalWeight}
          reps={minimalReps}
          onChangeWeight={setMinimalWeight}
          onChangeReps={setMinimalReps}
          ready={minimalReady}
          fallbackMachines={library.catalog}
          onCompleteSet={() => {
            if (targetMachine) {
              const progEx = activeDay?.exercises[minimalStepIdx] ?? null;
              const mode = curStep.mode ?? "load";
              logRealTrainingSet({
                machine: targetMachine,
                actionId: effectiveActionId || "1",
                actionName: curStep.name,
                mode,
                // Bodyweight / hold / timed sets are stored with weight 0.
                weight: mode === "load" ? minimalWeight : 0,
                reps: minimalReps,
                minutes: mode === "timed" ? minimalReps : 0,
                seconds: mode === "hold" ? minimalReps : 0,
                progEx,
                muscleGroup: curStep.muscleGroup,
              });
            }
          }}
          restTimer={restTimer}
          restRemaining={restRemaining}
          onAdjustRest={(deltaSec) => {
            setRestTimer(prev => prev ? {
              ...prev,
              until: prev.until + deltaSec * 1000,
              total: Math.max(15, prev.total + deltaSec),
            } : null);
          }}
          onSkipRest={() => setRestTimer(null)}
          completedSetsLog={todayCompletedSetsLog}
          machines={machines.length > 0 ? machines : library.catalog}
          selectedMuscle={selectedMuscle}
          selectedSubMuscle={selectedSubMuscle}
          activeMachineId={activeId}
          activeActionId={effectiveActionId}
          onSelectMuscle={(m, sub = "all") => {
            setSelectedMuscle(m);
            setSelectedSubMuscle(sub);
          }}
          onSelectSubMuscle={setSelectedSubMuscle}
          onPickMachineAction={(machineId, actionId, actionName) => {
            const placed = machines.find(m => m.id === machineId) ?? machines.find(m => baseId(m.id) === machineId);
            const source: GymEquipment | undefined = placed ?? catalogById.get(machineId);
            const action = source?.actions.find(a => a.id === actionId);
            const name = actionName || action?.name || "";
            if (placed) {
              setSelectedId(placed.id);
              setFocusId(placed.id);
            } else {
              // Not in the venue yet: add it (addMachine selects the new instance).
              addMachine(machineId);
            }
            pickAction(placed?.id ?? machineId, actionId);
            if (!name) return;
            const foundIdx = minimalSteps.findIndex(st => st.name === name);
            if (foundIdx >= 0) {
              setMinimalStepIdx(foundIdx);
              setMinimalWeight(minimalSteps[foundIdx].defaultWeight);
              setMinimalReps(minimalSteps[foundIdx].defaultReps);
              return;
            }
            const sub = action ? resolveSubMuscle(action.name, action.muscleGroup, action.trainingType ?? (action.timed ? "有氧运动" : undefined)) : null;
            const newMode: GymLogMode = action ? (action.mode ?? (action.timed ? "timed" : "load")) : "load";
            const newStep: MinimalStepItem = {
              id: `custom-${placed?.id ?? machineId}-${actionId}`,
              name,
              machineId: placed?.id ?? machineId,
              machineName: source?.name ?? fallbackStationName(newMode),
              muscleGroup: action?.muscleGroup || null,
              muscleBadge: sub ? `${sub.category} · ${sub.subMuscleLabel}` : (action?.muscleGroup || "自选动作"),
              targetSets: 3,
              doneSets: getTodaySetsForActionName(name),
              targetReps: "8-12",
              mode: newMode,
              defaultWeight: newMode === "load" ? 20 : 0,
              defaultReps: defaultAmountForMode(newMode),
              coachNote: action?.steps || "",
            };
            setCustomMinimalSteps(prev => prev.some(st => st.name === name) ? prev : [...prev, newStep]);
            setMinimalStepIdx(minimalSteps.length);
            setMinimalWeight(newStep.defaultWeight);
            setMinimalReps(newStep.defaultReps);
          }}
          defaultDrawerOpen={minimalDrawerDefault}
        />
      </div>
    );
  }

  return <div className="page-stack gym-page" data-motion={animate}>
    <header className="gym-compact-header" data-testid="gym-compact-header">
      <div className="gym-compact-nav-wrap">
        <GymHeaderNav minimal={minimalMode} onSetMinimal={setLayoutModePersisted} todaySets={todayCompletedSetsLog.length} />
      </div>
      <div className="gym-compact-actions">
        <button
          type="button"
          className={`gym-compact-pill${showManageDrawer ? " is-active" : ""}`}
          data-testid="gym-quick-slot-trigger"
          aria-expanded={showManageDrawer || editing || showLibrary}
          aria-controls="gym-venue-settings"
          onClick={() => {
            if (showManageDrawer || editing || showLibrary) {
              setShowManageDrawer(false); setEditing(false); setShowLibrary(false);
            } else { setShowManageDrawer(true); }
          }}
          title="切换场馆和布置器材"
        >
          <Icon as={LuMapPin} /><span className="gym-slot-label">{activePresetInfo?.name ?? `场馆 ${library.activeSlot}`} · 布置{library.dirty ? "·未保存" : ""}</span> ▾
        </button>
        <div className="gym-compact-actions-end">
        <button
          type="button"
          className={`gym-workout-timer-pill${workoutTimer.startedAt && !workoutTimer.paused ? " is-running" : workoutTimer.paused ? " is-paused" : ""}`}
          data-testid="gym-workout-session-timer"
          onClick={toggleWorkoutSessionPause}
          title={workoutTimer.startedAt || workoutElapsedSec > 0 ? "点击暂停/继续今日训练总计时" : "点击开始记录今日训练总时长（打卡第1组也会自动开表）"}
        >
          {workoutTimer.startedAt || workoutElapsedSec > 0 ? <Timer size={14} /> : <span className="play-glyph" aria-hidden="true">{"\u25B6\uFE0E"}</span>}
          {workoutTimer.startedAt || workoutElapsedSec > 0
            ? `${workoutTimer.paused ? "已暂停" : "训练中"} ${formatWorkoutClock(workoutElapsedSec)}`
            : "开始训练"}
        </button>
        <TrainingMoreMenu
          guideActive={showBeginnerGuide}
          onToggleGuide={toggleBeginnerGuide}
          guideTestId="gym-guide-reopen"
          reminderProps={{ programTitle: activeProgram?.title }}
          extras={workoutTimer.startedAt || workoutElapsedSec > 0 ? <button type="button" className="ds-more-item" role="menuitem" data-testid="gym-end-workout" onClick={endWorkoutSession}><Icon as={LuSquare} /> 结束并保存训练</button> : null}
        />
        </div>
      </div>
    </header>


    {showBeginnerGuide ? (
      <section className="gym-beginner-guide" data-testid="gym-beginner-guide" aria-label="3D 训练馆新手快速上手引导">
        <div className="gym-beginner-guide-head">
          <strong><Icon as={LuHand} /> 初次使用 3D 训练馆？3 步快速上手</strong>
          <span className="gym-beginner-guide-badge">新手引导</span>
        </div>
        <div className="gym-beginner-guide-steps">
          <div className="gym-beginner-step">
            <span className="gym-beginner-step-num">① 选器械/跟练</span>
            <p>点 3D 场馆器械或下方今日计划胶囊，教练自动走位演示标准动作</p>
          </div>
          <div className="gym-beginner-step">
            <span className="gym-beginner-step-num">② 看示范记组数</span>
            <p>下方直接看标准肌群示范视频（内测解锁教练实拍），一键记录每组重量×次数</p>
          </div>
          <div className="gym-beginner-step">
            <span className="gym-beginner-step-num">③ 布置常去场馆</span>
            <p>点场馆名称旁的「布置」可摆放器材、切换常去场馆</p>
          </div>
        </div>
        <div className="gym-beginner-guide-foot">
          <span className="gym-beginner-guide-remind">
            <Icon as={LuLightbulb} /> 熟悉后可关闭此引导，下次打开首屏直达 3D 场馆（随时可点右上角 <Icon as={LuCircleHelp} /> 重看）
          </span>
          <button
            type="button"
            className="gym-beginner-guide-dismiss"
            data-testid="gym-guide-dismiss"
            onClick={dismissBeginnerGuide}
          >
            ✕ 我熟悉了，收起引导
          </button>
        </div>
      </section>
    ) : null}

    {restCard}
    {/* 燃记教练计划场馆跟练条 */}
    {activeProgram && activeDay ? (
      <section className="gym-program-bar" data-testid="gym-program-bar" aria-label="燃记教练计划场馆跟练">
        <div className="gym-prog-top">
          <div className="gym-prog-title-wrap">
            <span className="gym-prog-eyebrow"><Sparkles size={14} /> 计划跟练</span>
            {programPicker}
            <span className="gym-prog-progress" data-testid="gym-prog-progress">
              今日已练 <b>{dayCompletedCount}/{activeDay.exercises.length}</b>
            </span>
            <button
              type="button"
              className="gym-prog-expand-btn"
              data-testid="gym-prog-expand-toggle"
              aria-expanded={showProgDetails}
              onClick={() => setShowProgDetails(v => !v)}
            >
              {showProgDetails ? "收起设置 ▴" : `${dayShortLabel(activeDay.title, activeDay.day_index)} · 展开设置 ▾`}
            </button>
          </div>
          <div className={`gym-prog-quick-actions${showProgDetails ? " is-open" : ""}`}>
            {programEquipmentInfo.missingIds.length > 0 ? (
              <button
                type="button"
                className="gym-prog-action-btn is-accent"
                data-testid="gym-prog-place-missing"
                disabled={library.saving}
                onClick={() => placeProgramEquipment("merge")}
              >
                <Plus size={14} /> 补齐本计划缺失器材 ({programEquipmentInfo.missingIds.length}件)
              </button>
            ) : null}
            {machines.length !== programEquipmentInfo.placedIds.size || programEquipmentInfo.missingIds.length > 0 ? (
              <button
                type="button"
                className="gym-prog-action-btn"
                data-testid="gym-prog-replace-only"
                disabled={library.saving}
                onClick={() => placeProgramEquipment("replace")}
              >
                <LayoutGrid size={14} /> 仅摆放本计划器材 ({programEquipmentInfo.allEqIds.length}件)
              </button>
            ) : null}
            <button
              type="button"
              className={`gym-prog-pref-pill${restAlertEnabled ? " is-on" : ""}`}
              data-testid="gym-toggle-alert"
              aria-pressed={restAlertEnabled}
              onClick={toggleRestAlert}
              title="组间休息倒计时归零时触发手机震动与轻提示音"
            >
              {restAlertEnabled ? <Bell size={14} /> : <BellOff size={14} />}
              到点震动响铃
            </button>
            <button
              type="button"
              className={`gym-prog-pref-pill${autoAdvanceNext ? " is-on" : ""}`}
              data-testid="gym-toggle-autonext"
              aria-pressed={autoAdvanceNext}
              onClick={toggleAutoAdvance}
              title="当前动作练满目标组数且休息结束时，自动推进到下一动作并引导教练走位"
            >
              <FastForward size={14} />
              满组自动下一项
            </button>
          </div>
        </div>

        <div className={`gym-prog-controls${showProgDetails ? " is-open" : ""}`}>
          <div className="gym-prog-days" role="tablist" aria-label="切换训练日">
            {activeProgram.data.days.map(d => {
              const short = dayShortLabel(d.title, d.day_index);
              const isToday = d.day_index === todayScheduledDayIndex;
              return (
                <button
                  key={d.day_index}
                  type="button"
                  role="tab"
                  aria-selected={activeDay.day_index === d.day_index}
                  className={`gym-prog-day-tab${activeDay.day_index === d.day_index ? " is-active" : ""}`}
                  onClick={() => selectTrainingDay(d.day_index)}
                >
                  <span>{short}</span>
                  <small>{d.title.replace(/^[^·]*·\s*/, "") || d.title}</small>
                  {isToday ? <em className="gym-prog-today-tag">今日</em> : null}
                </button>
              );
            })}
          </div>

          <div className="gym-prog-filters" role="group" aria-label="场馆器材与跟练筛选">
            <button
              type="button"
              data-testid="gym-filter-all"
              aria-pressed={filterMode === "all"}
              onClick={() => setFilterMode("all")}
            >
              全部器材 ({machines.length})
            </button>
            <button
              type="button"
              data-testid="gym-filter-program"
              aria-pressed={filterMode === "program"}
              onClick={() => setFilterMode("program")}
            >
              仅看本计划器材 ({programEquipmentInfo.placedIds.size})
            </button>
            <button
              type="button"
              data-testid="gym-filter-steps"
              aria-pressed={filterMode === "steps"}
              onClick={() => setFilterMode("steps")}
            >
              今日动作跟练 ①~{STEP_CIRCLES[activeDay.exercises.length - 1] ?? activeDay.exercises.length}
            </button>
          </div>
        </div>

        <div className="gym-prog-steps" role="list" aria-label="今日训练动作顺序">
          {activeDay.exercises.map((ex, idx) => {
            const doneSets = getTodaySetsForExercise(ex);
            const isDone = doneSets >= ex.sets;
            const placedMachine = findPlacedMachineForExercise(ex, machines, library.catalog);
            const isCurrent = Boolean(
              placedMachine &&
              activeId === placedMachine.id &&
              (selectedActionName === ex.exercise_name || selectedActionName === ex.display_name || activeStepContext?.ex.uid === ex.uid)
            );
            return (
              <button
                key={ex.uid}
                type="button"
                role="listitem"
                data-testid="gym-step-pill"
                className={`gym-step-pill${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`}
                onClick={() => handleSelectProgramStep(ex)}
              >
                <span className="gym-step-num">{isDone ? <Check size={14} /> : (STEP_CIRCLES[idx] ?? `${idx + 1}.`)}</span>
                <span className="gym-step-name">{ex.display_name}</span>
                <small className="gym-step-meta">{doneSets}/{ex.sets}组</small>
              </button>
            );
          })}
        </div>

        {routePath && view === "3d" ? (
          <div className="gym-route-strip" data-testid="gym-route-strip">
            <Navigation size={14} />
            <span>
              3D 地面发光路线已开启：从 <b>{selected?.name}</b> 前往下一站 <b>{routePath.stepBadge} {routePath.stepLabel}</b>
            </span>
            {activeStepContext?.nextEx ? (
              <button
                type="button"
                data-testid="gym-route-go-next"
                onClick={() => handleSelectProgramStep(activeStepContext.nextEx!)}
              >
                立即前往 {routePath.stepBadge} <ChevronRight size={14} />
              </button>
            ) : null}
          </div>
        ) : null}



        {restDoneNotice ? (
          <div className="gym-rest-done-banner" role="status" data-testid="gym-rest-done-banner">
            <Bell size={14} />
            <span>{restDoneNotice.text}</span>
            {restDoneNotice.nextEx ? (
              <button
                type="button"
                data-testid="gym-rest-done-go-next"
                onClick={() => {
                  handleSelectProgramStep(restDoneNotice.nextEx!);
                  setRestDoneNotice(null);
                }}
              >
                前往 {restDoneNotice.nextEx.display_name} <ChevronRight size={14} />
              </button>
            ) : null}
            <button type="button" aria-label="关闭提醒" onClick={() => setRestDoneNotice(null)}><X size={14} /></button>
          </div>
        ) : null}
      </section>
    ) : null}

    {!library.loading && !library.error && (machines.length > 0 || library.catalog.length > 0) ? (
      <MuscleNavigator
        machines={machines.length > 0 ? machines : library.catalog}
        selectedMuscle={selectedMuscle}
        selectedSubMuscle={selectedSubMuscle}
        activeMachineId={activeId}
        activeActionId={effectiveActionId}
        programActionIdsByMachine={programActionIdsByMachine}
        hasVideoForAction={(name) => resolveCoachVideo(name) !== null}
        fallbackMachines={machines.length > 0 ? library.catalog : undefined}
        onSelectMuscle={(m, sub = "all") => {
          setSelectedMuscle(m);
          setSelectedSubMuscle(sub);
          if (m !== "all") {
            const firstMatch = machines.find(mac =>
              mac.actions.some(a => actionMatchesMuscleFilter(a, m, sub))
            );
            if (firstMatch) {
              setSelectedId(firstMatch.id);
              setFocusId(firstMatch.id);
              const act = firstMatch.actions.find(a => actionMatchesMuscleFilter(a, m, sub));
              if (act) pickAction(firstMatch.id, act.id);
            }
          }
        }}
        onSelectSubMuscle={(sub) => {
          setSelectedSubMuscle(sub);
          if (selectedMuscle !== "all") {
            const firstMatch = machines.find(mac =>
              mac.actions.some(a => actionMatchesMuscleFilter(a, selectedMuscle, sub))
            );
            if (firstMatch) {
              setSelectedId(firstMatch.id);
              setFocusId(firstMatch.id);
              const act = firstMatch.actions.find(a => actionMatchesMuscleFilter(a, selectedMuscle, sub));
              if (act) pickAction(firstMatch.id, act.id);
            }
          }
        }}
        onPickMachineAction={(machineId, actionId) => {
          const placed = machines.find(m => m.id === machineId);
          if (!placed) {
            addMachine(machineId);
          } else {
            setSelectedId(machineId);
            setFocusId(machineId);
          }
          pickAction(machineId, actionId);
        }}
        collapsed={muscleNavCollapsed}
        onToggleCollapsed={setMuscleNavCollapsed}
        autoCollapseOnPick={true}
      />
    ) : null}

    <section className="gym-workspace" aria-label="训练馆体验样机">
      <div id="gym-venue-settings" className={`gym-manage-drawer${showManageDrawer || editing || showLibrary ? " is-open" : ""}`} data-testid="gym-manage-drawer">
      {/* Optimization 2: 多套常去场馆存档（预设槽位 1~3 一键切换与重命名） */}
      <div className="gym-preset-bar" data-testid="gym-preset-bar" role="region" aria-label="常去场馆存档切换">
        <div className="gym-preset-label">
          <Bookmark size={14} />
          <span>常去场馆存档</span>
        </div>
        <div className="gym-preset-slots" role="tablist" aria-label="场馆存档槽位">
          {library.presets.map(preset => {
            const isActive = library.activeSlot === preset.slot;
            return (
              <div key={preset.slot} className={`gym-preset-slot-wrap${isActive ? " is-active" : ""}`}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`gym-preset-slot-${preset.slot}`}
                  className={`gym-preset-slot${isActive ? " is-active" : ""}`}
                  disabled={library.loading || library.saving}
                  onClick={async () => {
                    if (isActive) return;
                    let customFallback: GymLayout | undefined;
                    if (preset.itemCount === 0 && preset.slot === 3 && activeProgram && programEquipmentInfo.allEqIds.length) {
                      const placed = autoPlace(programEquipmentInfo.allEqIds, { length: MIN_LENGTH_CELLS, items: [] }, catalogById);
                      customFallback = tidyLayout(placed, catalogById);
                    }
                    const switched = await library.switchSlot(preset.slot, customFallback);
                    if (switched) {
                      const nextMachines = placeLayout(switched, library.catalog).machines;
                      setSelectedId(nextMachines[0]?.id ?? null);
                      setFocusId(null);
                      setResetKey(k => k + 1);
                      setEditMessage(`已切换到「场馆 ${preset.slot} · ${preset.name}」（${switched.items.length} 件器材）`);
                    }
                  }}
                >
                  <span className="gym-preset-slot-num">场馆 {preset.slot}</span>
                  <strong>{preset.name}</strong>
                  <small>{isActive ? `${machines.length}件` : preset.itemCount > 0 ? `${preset.itemCount}件` : "预设"}</small>
                </button>
              </div>
            );
          })}
        </div>
        {renamingSlot === library.activeSlot ? (
          <form
            className="gym-preset-rename-form"
            onSubmit={async e => {
              e.preventDefault();
              await library.renameSlot(library.activeSlot, renameDraft);
              setRenamingSlot(null);
            }}
          >
            <input
              type="text"
              maxLength={20}
              aria-label="场馆存档名称"
              data-testid="gym-preset-rename-input"
              value={renameDraft}
              onChange={e => setRenameDraft(e.target.value)}
              placeholder="输入场馆名称"
            />
            <button type="submit" data-testid="gym-preset-rename-save">保存名称</button>
            <button type="button" onClick={() => setRenamingSlot(null)}>取消</button>
          </form>
        ) : (
          <button
            type="button"
            className="gym-preset-rename-btn"
            data-testid="gym-preset-rename-btn"
            onClick={() => {
              const current = library.presets.find(p => p.slot === library.activeSlot);
              setRenameDraft(current?.name ?? "");
              setRenamingSlot(library.activeSlot);
            }}
          >
            <Edit3 size={14} /> 重命名当前场馆
          </button>
        )}
      </div>

      <div className="gym-toolbar">
        <strong className="gym-room-title"><Box size={20} />我的场馆 <small>{library.loading ? "读取中…" : `${machines.length} 件器材 · ${room.width} × ${room.depth} 米`}</small></strong>
        <div className="gym-view-switch" role="group" aria-label="地图视图">
          <button type="button" data-testid="gym-view-3d" aria-pressed={view === "3d"} onClick={() => switchView("3d")}><Box size={16} />3D 场馆</button>
          <button type="button" data-testid="gym-view-2d" aria-pressed={view === "2d"} onClick={() => switchView("2d")}><Map size={16} />2D 地图</button>
          <button type="button" data-testid="gym-view-list" aria-pressed={view === "list"} onClick={() => switchView("list")}><LayoutGrid size={16} />精简列表</button>
        </div>
        <button type="button" className="gym-overview" onClick={backToOverview}><Home size={16} />回到全馆</button>
        <label className="gym-toggle"><input type="checkbox" checked={motion && !reducedMotion} disabled={reducedMotion} onChange={event => setMotion(event.target.checked)} />动效</label>
        <label className="gym-toggle"><input type="checkbox" checked={showCoach} onChange={event => setShowCoach(event.target.checked)} />教练</label>
      </div>
      <div className="gym-manage">
        <button type="button" className="gym-add-button" disabled={library.loading || Boolean(library.error)} aria-expanded={showLibrary} onClick={() => setShowLibrary(v => !v)}><Plus size={16}/>器材库</button>
        <button type="button" className={`gym-edit-button${editing ? " is-active" : ""}`} aria-pressed={editing} disabled={library.loading || Boolean(library.error)} onClick={() => setEditing(v => !v)}><Move size={16}/>{editing ? "完成摆放" : "调整摆放"}</button>
        {editing ? <button type="button" className="gym-tidy-button" onClick={tidy}><LayoutGrid size={16}/>自动整理</button> : null}
        <button type="button" className="gym-clear-button" data-testid="gym-clear-all" disabled={library.loading || Boolean(library.error) || library.saving || !machines.length} onClick={clearAllMachines}><Trash2 size={16}/>一键清空</button>
        <button type="button" className="gym-save-button" disabled={library.loading || Boolean(library.error) || library.saving} onClick={async () => { if (await library.save()) setShowLibrary(false); }}><Save size={16}/>{library.saving ? "保存中…" : "保存场馆"}</button>
        <div className="gym-manage-status">
          <span className={`gym-save-badge ${library.dirty ? "is-dirty" : ""}`} data-testid="gym-save-badge">{library.loading ? "读取中" : library.error ? "未加载" : library.saving ? "保存中" : library.dirty ? "未保存" : "已保存"}</span>
          <p role="status">{library.saveMessage}</p>
        </div>
      </div>
      </div>
      {library.loading ? <p className="gym-notice" role="status">正在读取训练库和场馆布局…</p> : null}
      {library.error ? <div className="gym-notice" role="alert">{library.error}<button type="button" onClick={library.retry}>重新加载</button></div> : null}
      {showLibrary && !library.loading && !library.error ? <GymLibraryPicker catalog={library.catalog} ids={ids} onAdd={addMachine} onLocate={locateMachine} onClose={() => setShowLibrary(false)}/> : null}
      <div className="gym-edit-status" role="status">
        {editMessage}
        {removed ? <button type="button" onClick={undoRemove}><Undo2 size={14}/>撤销移除</button> : null}
        {clearedBackup ? <button type="button" data-testid="gym-undo-clear" onClick={undoClearAll}><Undo2 size={14}/>撤销清空（恢复 {clearedBackup.items.length} 件器材）</button> : null}
      </div>
      {unavailable ? <p className="gym-notice" role="status">三维视图暂不可用，已切换到 2D 地图，仍可点选器械和试记。</p> : null}
      {reducedMotion ? <p className="gym-notice">已跟随系统减少动态效果。</p> : null}
      {upgradeNotice ? <div className="gym-notice gym-upgrade-notice" role="status" data-testid="progression-upgrade">{upgradeNotice}<button type="button" onClick={() => setUpgradeNotice(null)}>知道了</button></div> : null}
      {!library.loading && !library.error ? <div className="gym-columns">
        <section className="gym-stage" aria-label="场馆地图">
          <div className="gym-float-view" role="group" aria-label="地图视图">
            <span className="gym-float-title"><Box size={16} aria-hidden />场馆地图</span>
            <button type="button" data-testid="gym-view-3d" aria-pressed={view === "3d"} onClick={() => switchView("3d")}>3D</button>
            <button type="button" data-testid="gym-view-2d" aria-pressed={view === "2d"} onClick={() => switchView("2d")}>2D</button>
            <button type="button" data-testid="gym-view-list" aria-pressed={false} onClick={() => switchView("list")} title="切换为紧凑器材列表模式">列表</button>
            <button type="button" aria-label="回到全馆" onClick={backToOverview}><Home size={16} /></button>
          </div>
          {view !== "list" ? <div ref={viewportRef} className={`gym-viewport${view === "2d" && machines.length ? " is-map" : ""}`}>
            {(["3d", "2d"] as const).map(layer => view === layer || (animate && exitingView === layer) ? <div key={layer} className={`gym-view-layer ${view === layer ? "is-active" : "is-exiting"}`} aria-hidden={view !== layer} inert={view !== layer}>
              {layer === "3d" ? (viewHydrated ? <GymScene machines={machines} room={room} state={sceneState} onSelect={selectMachine} onUnavailable={fallBack} resetKey={resetKey} /> : null) : <GymMap machines={machines} room={room} selectedId={activeId} onSelect={selectMachine} showCoach={showCoach && !editing} motion={animate} walk={walk} editing={editing} checkMove={checkMove} onMove={moveTo} highlightIds={highlightIds} routePath={routePath} />}
            </div> : null)}
            {editing && selected ? <div className="gym-float-edit" role="toolbar" aria-label="摆放微调">
              <button type="button" aria-label="向左移动 0.5 米" onClick={() => nudge(-1, 0)}><ArrowLeft size={20}/></button>
              <button type="button" aria-label="向上移动 0.5 米" onClick={() => nudge(0, -1)}><ArrowUp size={20}/></button>
              <button type="button" aria-label="向下移动 0.5 米" onClick={() => nudge(0, 1)}><ArrowDown size={20}/></button>
              <button type="button" aria-label="向右移动 0.5 米" onClick={() => nudge(1, 0)}><ArrowRight size={20}/></button>
              <button type="button" aria-label="旋转 90°" onClick={rotate}><RotateCw size={20}/></button>
              <button type="button" className="gym-float-done" onClick={() => setEditing(false)}><Check size={16}/>完成</button>
            </div> : null}
            {!machines.length ? <div className="gym-empty-overlay" data-testid="gym-empty-overlay">
              <Box size={30}/>
              <h2>空场地 {room.width} × {room.depth} 米</h2>
              <p>场馆已清空并保存。你可以从器材库挑选常用器材、一键摆放燃记教练计划器材，或恢复默认场馆。</p>
              <div className="gym-empty-actions">
                <button type="button" onClick={() => setShowLibrary(true)}>打开器材库</button>
                {activeProgram && programEquipmentInfo.allEqIds.length ? (
                  <button type="button" className="is-accent" data-testid="gym-empty-place-program" onClick={() => placeProgramEquipment("replace")}>
                    摆放「{activeProgram.title}」器材 ({programEquipmentInfo.allEqIds.length}件)
                  </button>
                ) : null}
                <button type="button" className="is-ghost" data-testid="gym-restore-default" onClick={restoreDefaultGym}>恢复默认场馆</button>
                {clearedBackup ? <button type="button" className="is-ghost" onClick={undoClearAll}>撤销清空</button> : null}
              </div>
            </div> : null}
          </div> : null}
          <div className={`gym-picker-wrap${view === "list" ? " is-list-mode" : ""}`} data-testid={view === "list" ? "gym-compact-list-view" : "gym-picker-wrap"}>
            <div className="gym-picker-head">
              <button ref={equipmentToggleRef} type="button" className="gym-equipment-toggle" aria-expanded={equipmentPickerOpen}
                aria-controls="gym-equipment-choices" onClick={() => setEquipmentPickerOpen((open) => !open)}>
                <Dumbbell size={16} /><span>{selected?.name ?? "选择器械"}</span>
                <span>{equipmentPickerOpen ? "收起" : "换器械"}</span><ChevronDown size={16} />
              </button>
            </div>
            {equipmentPickerOpen ? <>
            <div className="gym-picker-head">
              <div>
                <strong>
                  <Dumbbell size={16}/>
                  {view === "list"
                    ? `已选器材列表 (${displayedMachines.length})`
                    : filterMode !== "all" && activeProgram
                      ? `本计划器械 (${displayedMachines.length})`
                      : "器械选择"}
                </strong>
                <span>
                  {view === "list"
                    ? "精简列表模式 · 点器材直达下方视频与记组"
                    : filterMode !== "all" && activeProgram
                      ? "已为您高亮当前计划器械"
                      : "点击器械，快速定位"}
                </span>
              </div>
              <div className="gym-picker-head-right">
                {filterMode !== "all" ? (
                  <button type="button" className="gym-picker-reset" onClick={() => setFilterMode("all")}>全部 ({machines.length})</button>
                ) : null}
                {view === "list" ? (
                  <button
                    type="button"
                    className="gym-list-expand-map-btn"
                    data-testid="gym-list-expand-3d"
                    onClick={() => switchView("3d")}
                  >
                    <Box size={14} /> 展开 3D 地图
                  </button>
                ) : (
                  <button
                    type="button"
                    className="gym-list-expand-map-btn"
                    data-testid="gym-collapse-to-list"
                    onClick={() => switchView("list")}
                  >
                    <LayoutGrid size={14} /> 切换列表模式
                  </button>
                )}
              </div>
            </div>
            <div className={`gym-picker${view === "list" ? " is-icon-grid" : ""}`} id="gym-equipment-choices" role="group" aria-label="选择器械">
              {displayedMachines.map((machine) => {
                const fullIndex = machines.findIndex(m => m.id === machine.id);
                const isProg = programEquipmentInfo.placedIds.has(machine.id);
                const isNextRouteTarget = routePath?.toId === machine.id;
                const hasCoachVid = machine.actions.some(a => resolveCoachVideo(a.name) !== null);
                return <button
                  type="button"
                  key={machine.id}
                  data-testid={`gym-machine-chip-${machine.id}`}
                  aria-pressed={activeId === machine.id}
                  aria-label={`选择${machine.name}`}
                  onClick={() => { selectMachine(machine.id); setEquipmentPickerOpen(false); equipmentToggleRef.current?.focus(); }}
                >
                  <span className="gym-picker-number">{String((fullIndex >= 0 ? fullIndex : 0) + 1).padStart(2, "0")}</span>
                  <EquipmentArtwork id={machine.id} kind={machine.kind} name={machine.name}/>
                  <strong title={machine.name}>
                    {machine.name}
                    {isNextRouteTarget ? (
                      <em className="gym-picker-next-badge">下一站 {routePath.stepBadge}</em>
                    ) : isProg ? (
                      <em className="gym-picker-prog-badge">计划</em>
                    ) : hasCoachVid && view !== "list" ? (
                      <em className="gym-picker-prog-badge">视频</em>
                    ) : null}
                  </strong>
                  <ChevronRight className="gym-picker-arrow" size={16}/>
                </button>;
              })}
              {view === "list" ? (
                <button
                  type="button"
                  className="gym-picker-add-chip"
                  data-testid="gym-list-add-equipment"
                  onClick={() => setShowLibrary(true)}
                >
                  <Plus size={14} />
                  <strong>+ 增删器材</strong>
                </button>
              ) : null}
            </div>
            </> : null}
          </div>
          {view !== "list" ? <p className="gym-map-caption">{editing ? (view === "2d" ? "拖动器材吸附到 0.5 米网格；红色表示放不下。也可用摆放按钮移动、旋转。" : "网格已显示。用摆放按钮移动、旋转选中的器材，或切到 2D 拖动。") : view === "2d" ? "网格地图：教练沿通道绕开器材走到所选器械。可左右滑动查看。" : "点选编号或下方器械，教练会走过去演示，镜头同时靠近。"}</p> : null}
        </section>
        {selected ? <MachinePanel
          key={selected.id}
          viewMode={view}
          actionId={effectiveActionId}
          onPickAction={pickAction}
          demoName={selectedDemo ?? gymAsset(selected.kind).demo}
          onRemove={removeMachine}
          machine={selected}
          showCoach={showCoach}
          records={records}
          onAdd={addRecord}
          editing={editing}
          onNudge={nudge}
          onRotate={rotate}
          programActionIds={programActionIdsOnSelected}
          stepContext={activeStepContext}
          getTodaySets={getTodaySetsForExercise}
          getLastWeight={getLastWeightForAction}
          onLogRealSet={logRealTrainingSet}
          onSelectStep={handleSelectProgramStep}
          onSwitchDay={selectTrainingDay}
          onOpenDemoSheet={setDemoSheetTarget}
          selectedMuscle={selectedMuscle}
          selectedSubMuscle={selectedSubMuscle}
          getTodaySetsByName={getTodaySetsForActionName}
          restTimer={restTimer}
          restRemaining={restRemaining}
          onAdjustRest={(deltaSec) =>
            setRestTimer(prev => {
              if (!prev) return null;
              const nextUntil = Math.max(Date.now() + 1000, prev.until + deltaSec * 1000);
              const nextTotal = Math.max(prev.total, Math.ceil((nextUntil - Date.now()) / 1000));
              return { ...prev, until: nextUntil, total: nextTotal };
            })
          }
          onSkipRest={() => setRestTimer(null)}
          onFinishRestNow={() => {
            const snap = restTimer;
            setRestTimer(null);
            if (snap) triggerRestFinishedFeedback(snap);
          }}
        /> : null}
      </div> : null}
    </section>
    <section className={`gym-session${records.length === 0 ? " is-empty" : ""}`} aria-label="本页演示记录">
      <div><strong>本页训练与演示记录 <span data-testid="demo-total">{records.length} 组</span></strong>{records.length > 0 ? <p>通过燃记教练计划跟练卡记录的组数已同步写入「训练记录」与「今日计划」。</p> : null}</div>
      {records.length > 0 ? <button type="button" onClick={() => setRecords([])}><RotateCcw size={14} />清空本页列表</button> : null}
      {records.length ? <ul>{records.slice(-6).reverse().map(record => <li key={record.id}><Check size={14} /><span>{record.machineName} · {record.actionName}</span><b>{formatDemoSet(record)}</b></li>)}</ul> : null}
    </section>
    {demoSheetTarget ? <ExerciseDemoSheet target={demoSheetTarget} onClose={() => setDemoSheetTarget(null)} /> : null}
  </div>;
}

function formatDemoSet(record: DemoSet) {
  switch (record.mode) {
    case "timed": return `${record.minutes} 分钟`;
    case "hold": return `${record.seconds} 秒`;
    case "reps": return formatSetLoad(record.weight, record.reps, "reps");
    default: return record.timed ? `${record.minutes} 分钟` : formatSetLoad(record.weight, record.reps, "load");
  }
}

type StepContext = {
  ex: UserProgramExercise;
  stepIndex: number;
  nextEx: UserProgramExercise | null;
  day: UserProgramDay;
  program: UserProgram;
  isOtherDay?: boolean;
};

function MachinePanel({
  viewMode, actionId, onPickAction, demoName, machine, showCoach, records, onAdd, onRemove, editing, onNudge, onRotate,
  programActionIds, stepContext, getTodaySets, getLastWeight, onLogRealSet, onSelectStep, onSwitchDay, onOpenDemoSheet,
  selectedMuscle, selectedSubMuscle, getTodaySetsByName, restTimer, restRemaining, onAdjustRest, onSkipRest, onFinishRestNow
}: {
  viewMode: "2d" | "3d" | "list";
  actionId: string;
  onPickAction: (machineId: string, actionId: string) => void;
  demoName: DemoName;
  editing: boolean;
  onNudge: (dc: number, dr: number) => void;
  onRotate: () => void;
  onRemove: () => void;
  machine: GymMachine;
  showCoach: boolean;
  records: DemoSet[];
  onAdd: (record: Omit<DemoSet, "id">) => void;
  programActionIds: ReadonlySet<string>;
  stepContext: StepContext | null;
  getTodaySets: (ex: UserProgramExercise) => number;
  getLastWeight: (actionName: string, fallbackWeight?: number | null) => number;
  onLogRealSet: (payload: {
    machine: GymMachine;
    actionId: string;
    actionName: string;
    mode: "load" | "reps" | "timed" | "hold";
    weight: number;
    reps: number;
    minutes: number;
    seconds: number;
    progEx?: UserProgramExercise | null;
  }) => Promise<boolean>;
  onSelectStep: (ex: UserProgramExercise) => void;
  onSwitchDay: (dayIndex: number) => void;
  onOpenDemoSheet: (target: ExerciseDemoTarget) => void;
  selectedMuscle: GymMuscleFilterId;
  selectedSubMuscle: string;
  getTodaySetsByName: (actionName: string) => number;
  restTimer: { until: number; total: number; label: string; nextEx?: UserProgramExercise | null; finishedExerciseSets?: boolean } | null;
  restRemaining: number;
  onAdjustRest: (deltaSec: number) => void;
  onSkipRest: () => void;
  onFinishRestNow: () => void;
}) {
  const setActionId = (id: string) => onPickAction(machine.id, id);
  const sortedActions = useMemo(() => {
    return [...machine.actions].sort((a, b) => {
      if (selectedMuscle !== "all") {
        const ma = Number(actionMatchesMuscleFilter(a, selectedMuscle, selectedSubMuscle));
        const mb = Number(actionMatchesMuscleFilter(b, selectedMuscle, selectedSubMuscle));
        if (ma !== mb) return mb - ma;
      }
      const pa = Number(programActionIds.has(a.id));
      const pb = Number(programActionIds.has(b.id));
      if (pa !== pb) return pb - pa;
      const ca = Number(resolveCoachVideo(a.name) !== null);
      const cb = Number(resolveCoachVideo(b.name) !== null);
      return cb - ca;
    });
  }, [machine.actions, programActionIds, selectedMuscle, selectedSubMuscle]);

  const action = machine.actions.find(item => item.id === actionId) ?? sortedActions[0] ?? machine.actions[0];
  const progEx = stepContext?.ex ?? null;
  const doseMode = action?.mode ?? (action?.timed ? "timed" : "load");
  const [weight, setWeight] = useState(() => String(getLastWeight(action?.name ?? "", progEx?.weight_kg)));
  const [reps, setReps] = useState(() => String(progEx?.reps || 10));
  const [minutes, setMinutes] = useState("5");
  const [seconds, setSeconds] = useState("30");
  const [showTeaching, setShowTeaching] = useState(false);
  const [message, setMessage] = useState("");
  const [loggingSet, setLoggingSet] = useState(false);
  const [manualVideo, setManualVideo] = useState<CoachVideoMeta | null>(null);

  useEffect(() => {
    setManualVideo(null);
  }, [action?.id, progEx?.uid, machine.id]);

  useEffect(() => {
    if (!action) return;
    setWeight(String(getLastWeight(action.name, progEx?.weight_kg)));
    const amount = String(defaultAmountForMode(doseMode, progEx?.reps));
    if (doseMode === "timed") setMinutes(amount);
    else if (doseMode === "hold") setSeconds(amount);
    else setReps(amount);
    // Preserve the lifter's input when a focus refresh returns the same prescription.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action?.id, stepContext?.program.id, progEx?.uid, doseMode, progEx?.weight_kg, progEx?.reps]);

  const availableCoachVideos = useMemo(() => {
    const names: string[] = [];
    if (progEx) {
      names.push(progEx.display_name, progEx.exercise_name);
    }
    for (const a of sortedActions) names.push(a.name);
    return resolveCoachVideosForActions(names);
  }, [progEx, sortedActions]);

  const activeCoachVideo = useMemo(() => {
    if (manualVideo) return manualVideo;
    return resolveCoachVideo(progEx?.display_name, action?.name, progEx?.exercise_name, progEx?.demo_media_url);
  }, [manualVideo, action?.name, progEx]);

  const regressionCoachVideo = useMemo(() => {
    if (progEx?.display_name === "颈前深蹲" || action?.name === "颈前深蹲" || activeCoachVideo?.slug === "front-squat") {
      return resolveCoachVideo("高脚杯深蹲");
    }
    return null;
  }, [progEx?.display_name, action?.name, activeCoachVideo?.slug]);

  function handleSelectCoachVideo(v: CoachVideoMeta) {
    setManualVideo(v);
    const matchingAction = machine.actions.find(a => resolveCoachVideo(a.name)?.slug === v.slug);
    if (matchingAction && matchingAction.id !== action?.id) {
      setActionId(matchingAction.id);
    }
  }

  function openFullSheet() {
    if (!activeCoachVideo && !action?.image) return;
    onOpenDemoSheet({
      display_name: progEx?.display_name ?? activeCoachVideo?.title ?? action?.name ?? machine.name,
      exercise_name: progEx?.exercise_name ?? action?.name,
      demo_media_url: activeCoachVideo?.gifUrl ?? progEx?.demo_media_url,
      card_media_url: action?.image ?? progEx?.card_media_url,
      dose: progEx ? doseLabel(progEx) : undefined,
      note: progEx?.note || activeCoachVideo?.summary,
      key_points: action?.steps ? action.steps.split(/[；。]/).map(s => s.trim()).filter(Boolean) : undefined,
      regression: regressionCoachVideo ? "高脚杯深蹲" : undefined
    });
  }

  const mode = action.mode ?? (action.timed ? "timed" : "load");
  const demo = demoSpec(demoName);
  const doneSetsToday = progEx ? getTodaySets(progEx) : getTodaySetsByName(action.name);
  const nextSetNum = progEx ? Math.min(doneSetsToday + 1, progEx.sets) : doneSetsToday + 1;
  // All planned sets logged → CTA stops offering "完成第 N 组" (see completeCta.ts).
  const actionDone = !!progEx && completeCtaState([{ doneSets: doneSetsToday, targetSets: progEx.sets }], 0).kind === "done";

  const doseSummaryText = useMemo(() => {
    if (mode === "load") return `${weight}kg × ${reps}次`;
    if (mode === "timed") return `${minutes}分钟`;
    if (mode === "hold") return `${seconds}秒`;
    return formatSetLoad(0, Number(reps) || 0, "reps");
  }, [mode, weight, reps, minutes, seconds]);

  async function handleQuickLogProgramSet() {
    if (loggingSet) return;
    const w = mode === "load" ? Math.max(0, Number(weight) || 0) : 0;
    const r = Math.max(1, Math.round(Number(reps) || (progEx?.reps ?? 10)));
    const m = Math.max(0.5, Number(minutes) || 5);
    const sec = Math.max(1, Math.round(Number(seconds) || 30));
    setLoggingSet(true);
    try {
      const ok = await onLogRealSet({
        machine,
        actionId: action.id,
        actionName: action.name,
        mode,
        weight: w,
        reps: r,
        minutes: m,
        seconds: sec,
        progEx
      });
      if (ok) {
        const loggedNo = doneSetsToday + 1;
        const targetSets = progEx?.sets ?? 0;
        setMessage(
          targetSets > 0 && loggedNo >= targetSets && stepContext?.nextEx
            ? `已完成「${progEx?.display_name ?? action.name}」全部 ${targetSets} 组并记入训练日志！可切下一动作。`
            : targetSets > 0
              ? `已记入第 ${loggedNo}/${targetSets} 组（${doseSummaryText}）· 组间休息已开启`
              : `已记入第 ${loggedNo} 组（${doseSummaryText}）· 组间休息已开启`
        );
      } else {
        setMessage("记入训练日志失败，请稍后重试。");
      }
    } finally {
      setLoggingSet(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleQuickLogProgramSet();
  }

  const recordFieldsNode = (
    <div className="gym-fields gym-fields-compact">
      {mode === "timed" ? (
        <label><span>时长(分)</span><input aria-label="演示时长（分钟）" type="number" inputMode="decimal" enterKeyHint="done" min="0.5" max="600" step="0.5" required value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
      ) : mode === "hold" ? (
        <label><span>保持(秒)</span><input aria-label="演示保持时间（秒）" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="3600" step="1" required value={seconds} onChange={e => setSeconds(e.target.value)} /></label>
      ) : mode === "reps" ? (
        <label><span>次数(徒手)</span><input aria-label="演示次数" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
      ) : (
        <>
          <label><span>重量(kg)</span><input aria-label="演示重量（kg）" type="number" inputMode="decimal" enterKeyHint="next" min="0" max="1000" step="0.5" required value={weight} onChange={e => setWeight(e.target.value)} /></label>
          <label><span>次数(次)</span><input aria-label="演示次数" type="number" inputMode="numeric" enterKeyHint="done" min="1" max="500" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
        </>
      )}
    </div>
  );

  // Unified primary check-in + inline rest timer block
  const restProgressPct = restTimer && restRemaining > 0
    ? Math.max(4, Math.min(100, Math.round((restRemaining / Math.max(1, restTimer.total)) * 100)))
    : 0;

  const checkInAndRestNode = (
    <div className="gym-checkin-fusion-wrap">
      {restTimer && restRemaining > 0 ? (
        <div className="gym-inline-rest-bar" role="status" data-testid="gym-rest-timer">
          <div className="gym-inline-rest-top">
            <span className="gym-inline-rest-time">
              <Timer size={14} />
              <Icon as={LuHourglass} /> 组间休息 <b>{String(Math.floor(restRemaining / 60)).padStart(2, "0")}:{String(restRemaining % 60).padStart(2, "0")}</b>
            </span>
            <div className="gym-inline-rest-btns">
              <button
                type="button"
                data-testid="gym-rest-minus-15"
                onClick={() => onAdjustRest(-15)}
              >
                -15s
              </button>
              <button
                type="button"
                data-testid="gym-rest-plus-30"
                onClick={() => onAdjustRest(30)}
              >
                +30s
              </button>
              <button
                type="button"
                className="is-skip"
                data-testid="gym-rest-finish-now"
                onClick={onFinishRestNow}
              >
                跳过休息
              </button>
            </div>
          </div>
          <div className="gym-inline-rest-progress" aria-hidden="true">
            <span style={{ width: `${restProgressPct}%` }} />
          </div>
          <button
            type="button"
            className="gym-prog-log-btn is-during-rest"
            data-testid="gym-prog-log-set"
            disabled={loggingSet || actionDone}
            onClick={handleQuickLogProgramSet}
          >
            <Check size={14} />
            {loggingSet
              ? "记入中…"
              : (actionDone ? "已完成" : `提前完成第 ${nextSetNum} 组`)}
          </button>
        </div>
      ) : (
        <div className="gym-prog-btn-row">
          <button
            type="button"
            className="gym-prog-log-btn"
            data-testid="gym-prog-log-set"
            disabled={loggingSet || actionDone}
            onClick={handleQuickLogProgramSet}
          >
            <Check size={16} />
            {loggingSet
              ? "记入中…"
              : (actionDone ? "已完成" : `完成第 ${nextSetNum} 组`)}
          </button>
        </div>
      )}
    </div>
  );

  return <aside className={`gym-detail${viewMode === "list" ? " is-list-mode" : ""}`} aria-label="器械动作面板">
    <div className="gym-detail-heading">
      <div className="gym-detail-title-group">
        <h2>{machine.name}</h2>
        <span>{machine.note}</span>
      </div>
      <button type="button" className="gym-remove-button is-compact" onClick={onRemove} title="从场馆移除该器材">
        <Trash2 size={14}/>移除器械
      </button>
    </div>

    {editing ? <div className="gym-place-tools" aria-label="摆放工具"><p>占地 {machine.footprint.w} × {machine.footprint.d} 米 · 朝{["下", "左", "上", "右"][machine.rot]}</p>
      <div><button type="button" aria-label="向左移动 0.5 米" onClick={() => onNudge(-1, 0)}><ArrowLeft size={16}/></button><button type="button" aria-label="向上移动 0.5 米" onClick={() => onNudge(0, -1)}><ArrowUp size={16}/></button><button type="button" aria-label="向下移动 0.5 米" onClick={() => onNudge(0, 1)}><ArrowDown size={16}/></button><button type="button" aria-label="向右移动 0.5 米" onClick={() => onNudge(1, 0)}><ArrowRight size={16}/></button><button type="button" className="gym-rotate" onClick={onRotate}><RotateCw size={16}/>旋转 90°</button></div></div> : null}

    <div className="gym-coach" data-testid="coach-guidance" data-hidden={!showCoach || viewMode === "list" || Boolean(activeCoachVideo) || undefined}>
      <span className="gym-coach-face" aria-hidden="true"><PersonStanding size={24} strokeWidth={2} /></span>
      <div className="gym-coach-content" data-testid="coach-demo">
        <p className="gym-coach-caption"><strong>燃记教练{showCoach ? "" : "（已隐藏）"}</strong>{demo.specific ? `演示：${demo.label}` : demoName === "neutral" ? `动作示意：${action.name}` : "通用讲解示范"}</p>
        <small>{demo.specific ? `教练已在工位循环示范。` : "已匹配下方标准动作视频与步骤图解。"}</small>
      </div>
      <span className={`gym-coach-tag${demo.specific ? " is-specific" : ""}`} data-demo={demoName}>{demo.specific ? "专属动作" : demoName === "neutral" ? "动作示意" : "通用姿势"}</span>
    </div>

    {/* 动作选择胶囊条置顶：带部位/子肌群标签，一点即切 */}
    <fieldset className="gym-actions is-top-pills">
      <legend>训练动作 ({machine.actions.length})</legend>
      <div className="gym-actions-pill-row">
        {sortedActions.map(item => {
          const subMeta = resolveSubMuscle(
            item.name,
            item.muscleGroup,
            item.trainingType ?? (item.timed ? "有氧运动" : undefined),
          );
          const matchesMuscle =
            selectedMuscle !== "all" &&
            actionMatchesMuscleFilter(item, selectedMuscle, selectedSubMuscle);
          return (
            <label
              key={item.id}
              className={`${action.id === item.id ? "is-selected" : ""}${matchesMuscle ? " is-muscle-match" : ""}`}
            >
              <input
                type="radio"
                name={`gym-action-${machine.id}`}
                value={item.id}
                checked={action.id === item.id}
                onChange={() => {
                  setActionId(item.id);
                  setShowTeaching(false);
                  setMessage("");
                }}
              />
              <span>
                <i className="gym-action-muscle-tag">{subMeta.subMuscleLabel}</i>
                {item.name}
                {programActionIds.has(item.id) ? <em className="gym-action-prog-tag">计划</em> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>

    {/* 记组与计划跟练顶置区：重量/次数 + 完成第X组（原地变身休息倒计时）置顶在视频上方 */}
    <form className="gym-record-form is-top-priority" onSubmit={submit}>
      {stepContext && progEx ? (
        <div className="gym-prog-card" data-testid="gym-prog-card">
          <div className="gym-prog-card-head">
            <span className="gym-prog-card-badge">
              {STEP_CIRCLES[stepContext.stepIndex] ?? `#${stepContext.stepIndex + 1}`} {stepContext.isOtherDay ? `分化 · ${dayShortLabel(stepContext.day.title, stepContext.day.day_index)}` : `今日 · ${dayShortLabel(stepContext.day.title, stepContext.day.day_index)}`}
            </span>
            {stepContext.isOtherDay ? (
              <button
                type="button"
                className="gym-prog-switch-day-btn"
                data-testid="gym-prog-switch-day"
                onClick={() => onSwitchDay(stepContext.day.day_index)}
              >
                切到「{dayShortLabel(stepContext.day.title, stepContext.day.day_index)}」日
              </button>
            ) : null}
            <strong className="gym-prog-card-sets" data-testid="gym-prog-card-sets">已练 {doneSetsToday} / {progEx.sets} 组</strong>
          </div>

          <div className="gym-prog-card-body">
            <h4>{progEx.display_name}</h4>
            <p className="gym-prog-card-dose">
              目标 {progEx.sets}组 × {progEx.reps}次 · 休 {progEx.rest_seconds}s
            </p>
          </div>

          {/* 紧凑参数与一键记组栏（置顶在视频前） */}
          <div className="gym-quick-log-strip">
            {recordFieldsNode}
            <div className="gym-prog-card-actions">
              {checkInAndRestNode}
              {stepContext.nextEx ? (
                <button
                  type="button"
                  className={`gym-prog-next-btn${doneSetsToday >= progEx.sets ? " is-ready" : ""}`}
                  data-testid="gym-prog-next-step"
                  onClick={() => onSelectStep(stepContext.nextEx!)}
                >
                  下一动作：{STEP_CIRCLES[stepContext.stepIndex + 1] ?? ""} {stepContext.nextEx.display_name} <ChevronRight size={14} />
                </button>
              ) : null}
            </div>
          </div>

          {message ? <p className="gym-feedback is-compact" role="status">{message}</p> : null}

          {activeCoachVideo ? (
            <div className="gym-prog-video-wrap" data-testid="gym-prog-video-wrap">
              <CoachVideoPlayer
                video={activeCoachVideo}
                availableVideos={availableCoachVideos}
                onSelectVideo={handleSelectCoachVideo}
                cardUrl={action?.image || progEx.card_media_url || undefined}
                regressionVideo={regressionCoachVideo}
                compact
                onExpandModal={openFullSheet}
              />
            </div>
          ) : null}

          {(progEx.note || action.steps || doseLabel(progEx)) ? (
            <details className="gym-prog-note-fold" data-testid="gym-prog-note-fold">
              <summary><Icon as={LuLightbulb} /> 训练法则与动作要领（点击展开）▾</summary>
              <div className="gym-prog-card-note">
                <p><strong>建议法则：</strong>{doseLabel(progEx)}（组间休息 {progEx.rest_seconds} 秒）</p>
                {progEx.note ? <p><strong>计划提示：</strong>{progEx.note}</p> : null}
                {action.steps ? <p><strong>标准要领：</strong>{action.steps}</p> : null}
              </div>
            </details>
          ) : null}
        </div>
      ) : (
        <>
          <div className="gym-standalone-log-bar">
            <div className="gym-standalone-head">
              <strong>{action.name}</strong>
              <span className="gym-standalone-sets">今日已练 {doneSetsToday} 组</span>
            </div>
            {recordFieldsNode}
            {checkInAndRestNode}
          </div>
          {message ? <p className="gym-feedback is-compact" role="status">{message}</p> : null}
          {activeCoachVideo ? (
            <div className="gym-standalone-video-wrap" data-testid="gym-standalone-video-wrap">
              <CoachVideoPlayer
                video={activeCoachVideo}
                availableVideos={availableCoachVideos}
                onSelectVideo={handleSelectCoachVideo}
                cardUrl={action?.image || undefined}
                regressionVideo={regressionCoachVideo}
                compact
                onExpandModal={openFullSheet}
              />
            </div>
          ) : availableCoachVideos.length > 0 ? (
            <div
              className="cvp-switch-row"
              role="group"
              aria-label="动作视频示范切换"
              data-testid="gym-coach-video-QuickSwitch"
            >
              <span className="cvp-switch-label">视频切换：</span>
              {availableCoachVideos.map((v) => (
                <button
                  key={v.slug}
                  type="button"
                  data-testid={`cvp-switch-${v.slug}`}
                  className="cvp-switch-pill"
                  onClick={() => handleSelectCoachVideo(v)}
                >
                  <Icon as={LuClapperboard} /> {v.title} ({v.durationSec}s)
                </button>
              ))}
            </div>
          ) : null}
          {action.steps ? (
            <details className="gym-prog-note-fold" data-testid="gym-standalone-note-fold">
              <summary><Icon as={LuLightbulb} /> 动作要领与防伤步骤分解（点击展开）▾</summary>
              <div className="gym-prog-card-note">
                <p>{action.steps}</p>
              </div>
            </details>
          ) : null}
        </>
      )}
    </form>
  </aside>;
}
