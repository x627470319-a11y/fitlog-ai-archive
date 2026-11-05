"use client";
import { useEffect, useId, useMemo, useRef, useState, type TouchEvent } from "react";
import { ChevronUp } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { ArrowDown as LuArrowDown, Clapperboard as LuClapperboard, PersonStanding as LuPersonStanding, Target as LuTarget } from "lucide-react";
import { ChevronDown, Dumbbell } from "lucide-react";
import {
  GYM_MUSCLE_FILTERS,
  GYM_SUB_MUSCLES,
  actionMatchesMuscleFilter,
  normalizeEquipmentCategory,
  resolveSubMuscle,
} from "./catalog";
import type { GymAction, GymEquipment, GymMachine, GymMuscleFilterId } from "./demo";
import { BODY_BACK, BODY_BACK_EXTRA, BODY_FRONT, BODY_FRONT_EXTRA, type BodyPart } from "./bodyMapData";
import "./muscle-picker.css";

type Major = Exclude<GymMuscleFilterId, "all">;
/** Body-map polygon group -> app muscle taxonomy. `sub` = what a tap selects; `lights` = sub ids that light this region. */
type Region = { major: Major; sub: string; lights: string[]; bands?: { sub: string; y0: number; y1: number }[] };
const REGION: Record<string, Region> = {
  CHEST: { major: "胸", sub: "all", lights: ["chest-upper", "chest-mid", "chest-inner-lower"], bands: [
    { sub: "chest-upper", y0: 0, y1: 46.8 }, { sub: "chest-mid", y0: 47.9, y1: 52.6 }, { sub: "chest-inner-lower", y0: 53.7, y1: 200 }] },
  ABS: { major: "核心", sub: "all", lights: ["core-upper", "core-lower"], bands: [
    { sub: "core-upper", y0: 0, y1: 80 }, { sub: "core-lower", y0: 81.1, y1: 200 }] },
  OBLIQUES: { major: "核心", sub: "core-oblique-stability", lights: ["core-oblique-stability"] },
  FRONT_DELTOIDS: { major: "肩", sub: "shoulder-front", lights: ["shoulder-front", "shoulder-side"] },
  BACK_DELTOIDS: { major: "肩", sub: "shoulder-rear", lights: ["shoulder-rear", "shoulder-side"] },
  BICEPS: { major: "手臂", sub: "arm-biceps", lights: ["arm-biceps"] },
  TRICEPS: { major: "手臂", sub: "arm-triceps", lights: ["arm-triceps"] },
  FOREARM: { major: "手臂", sub: "arm-forearm", lights: ["arm-forearm"] },
  QUADRICEPS: { major: "臀腿", sub: "leg-quads", lights: ["leg-quads"] },
  ABDUCTORS: { major: "臀腿", sub: "leg-calves-adductors", lights: ["leg-calves-adductors"] },
  CALVES: { major: "臀腿", sub: "leg-calves-adductors", lights: ["leg-calves-adductors"] },
  LEFT_SOLEUS: { major: "臀腿", sub: "leg-calves-adductors", lights: ["leg-calves-adductors"] },
  RIGHT_SOLEUS: { major: "臀腿", sub: "leg-calves-adductors", lights: ["leg-calves-adductors"] },
  GLUTEAL: { major: "臀腿", sub: "leg-glutes", lights: ["leg-glutes"] },
  ABDUCTOR: { major: "臀腿", sub: "leg-glutes", lights: ["leg-glutes"] },
  HAMSTRING: { major: "臀腿", sub: "leg-hamstrings", lights: ["leg-hamstrings"] },
  TRAPEZIUS: { major: "背", sub: "back-upper", lights: ["back-upper"] },
  UPPER_BACK: { major: "背", sub: "back-lats", lights: ["back-lats"] },
  LOWER_BACK: { major: "背", sub: "back-lower", lights: ["back-lower"] },
};
const TIP_KEY = "fitlog.musclePicker.tipSeen";

export type MatchedGymActionItem = {
  machineId: string;
  machineName: string;
  action: GymAction;
  subMuscleId: string;
  subMuscleLabel: string;
  category: Exclude<GymMuscleFilterId, "all">;
  isProgram?: boolean;
  hasVideo?: boolean;
};

export function MuscleNavigator({
  machines,
  selectedMuscle,
  selectedSubMuscle,
  activeMachineId,
  activeActionId,
  programActionIdsByMachine,
  hasVideoForAction,
  onSelectMuscle,
  onSelectSubMuscle,
  onPickMachineAction,
  defaultInputMode = "map",
  collapsed = false,
  onToggleCollapsed,
  autoCollapseOnPick = true,
  fallbackMachines,
}: {
  machines: readonly (GymMachine | GymEquipment)[];
  selectedMuscle: GymMuscleFilterId;
  selectedSubMuscle: string;
  activeMachineId: string | null;
  activeActionId: string;
  programActionIdsByMachine?: ReadonlyMap<string, ReadonlySet<string>>;
  hasVideoForAction?: (actionName: string) => boolean;
  onSelectMuscle: (muscle: GymMuscleFilterId) => void;
  onSelectSubMuscle: (subMuscle: string) => void;
  onPickMachineAction: (machineId: string, actionId: string) => void;
  defaultInputMode?: "map" | "text";
  collapsed?: boolean;
  onToggleCollapsed?: (next: boolean) => void;
  autoCollapseOnPick?: boolean;
  /** Full equipment catalog: used to suggest exercises when the venue has nothing for this muscle. */
  fallbackMachines?: readonly (GymMachine | GymEquipment)[];
}) {
  const [inputMode, setInputMode] = useState<"map" | "text">(defaultInputMode);
  const [bodySide, setBodySide] = useState<"front" | "back">(() =>
    selectedMuscle === "背" ? "back" : "front",
  );
  // unique clip ids: page + drawer can both mount this SVG
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [showTip, setShowTip] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(TIP_KEY)) return;
      window.localStorage.setItem(TIP_KEY, "1");
    } catch {
      return;
    }
    setShowTip(true);
    const t = window.setTimeout(() => setShowTip(false), 3000);
    return () => window.clearTimeout(t);
  }, []);
  const swipeX = useRef<number | null>(null);
  const onSwipeStart = (e: TouchEvent) => {
    swipeX.current = e.touches[0]?.clientX ?? null;
  };
  const onSwipeEnd = (e: TouchEvent) => {
    const x0 = swipeX.current;
    swipeX.current = null;
    const x1 = e.changedTouches[0]?.clientX;
    if (x0 == null || x1 == null || Math.abs(x1 - x0) < 48) return;
    setBodySide((s) => (s === "front" ? "back" : "front"));
  };

  // Compute all actions across placed machines with their muscle & sub-muscle metadata
  const allMachineActions = useMemo(() => {
    const list: MatchedGymActionItem[] = [];
    const seen = new Set<string>();
    for (const m of machines) {
      const progSet = programActionIdsByMachine?.get(m.id);
      for (const a of m.actions) {
        const sub = resolveSubMuscle(
          a.name,
          a.muscleGroup,
          a.trainingType ?? (a.timed ? "有氧运动" : undefined),
        );
        const key = `${m.id}:${a.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({
          machineId: m.id,
          machineName: m.name,
          action: a,
          subMuscleId: sub.subMuscleId,
          subMuscleLabel: sub.subMuscleLabel,
          category: sub.category,
          isProgram: Boolean(progSet?.has(a.id)),
          hasVideo: Boolean(hasVideoForAction?.(a.name)),
        });
      }
    }
    return list;
  }, [machines, programActionIdsByMachine, hasVideoForAction]);

  // Counts per major muscle
  const muscleCounts = useMemo(() => {
    const counts: Record<GymMuscleFilterId, { actions: number; machines: number }> = {
      all: { actions: allMachineActions.length, machines: machines.length },
      胸: { actions: 0, machines: 0 },
      背: { actions: 0, machines: 0 },
      肩: { actions: 0, machines: 0 },
      臀腿: { actions: 0, machines: 0 },
      手臂: { actions: 0, machines: 0 },
      核心: { actions: 0, machines: 0 },
      有氧: { actions: 0, machines: 0 },
      拉伸: { actions: 0, machines: 0 },
    };
    for (const filter of GYM_MUSCLE_FILTERS) {
      if (filter.id === "all") continue;
      const matchingActions = allMachineActions.filter((item) => item.category === filter.id);
      const macSet = new Set(matchingActions.map((item) => item.machineId));
      counts[filter.id] = { actions: matchingActions.length, machines: macSet.size };
    }
    return counts;
  }, [allMachineActions, machines.length]);

  // Sub-muscle definitions & counts for currently selected major muscle
  const subMuscleOptions = useMemo(() => {
    if (selectedMuscle === "all") return [];
    const defs = GYM_SUB_MUSCLES[selectedMuscle] ?? [];
    return defs.map((def) => {
      const count = allMachineActions.filter(
        (item) =>
          item.category === selectedMuscle &&
          (def.id === "all" || item.subMuscleId === def.id),
      ).length;
      return { ...def, count };
    });
  }, [selectedMuscle, allMachineActions]);

  // Matched actions for current (selectedMuscle, selectedSubMuscle)
  const matchedActions = useMemo(() => {
    return allMachineActions
      .filter((item) =>
        actionMatchesMuscleFilter(item.action, selectedMuscle, selectedSubMuscle),
      )
      .sort((a, b) => {
        if (Boolean(a.isProgram) !== Boolean(b.isProgram)) {
          return Number(b.isProgram) - Number(a.isProgram);
        }
        if (Boolean(a.hasVideo) !== Boolean(b.hasVideo)) {
          return Number(b.hasVideo) - Number(a.hasVideo);
        }
        return 0;
      });
  }, [allMachineActions, selectedMuscle, selectedSubMuscle]);

  // Suggestions from the catalog when the venue has no equipment for this muscle.
  // Bodyweight / free-weight moves first since they need little or no extra equipment.
  const fallbackActions = useMemo(() => {
    if (matchedActions.length > 0 || !fallbackMachines?.length || selectedMuscle === "all") return [];
    const placedIds = new Set(machines.map((m) => m.id));
    const rank = (eq?: string) => {
      const cat = normalizeEquipmentCategory(eq);
      return cat === "bodyweight" ? 0 : cat === "free" ? 1 : cat === "cable" ? 2 : 3;
    };
    const list: MatchedGymActionItem[] = [];
    const seenNames = new Set<string>();
    for (const m of fallbackMachines) {
      if (placedIds.has(m.id)) continue;
      for (const a of m.actions) {
        if (!actionMatchesMuscleFilter(a, selectedMuscle, selectedSubMuscle)) continue;
        if (seenNames.has(a.name)) continue;
        seenNames.add(a.name);
        const sub = resolveSubMuscle(a.name, a.muscleGroup, a.trainingType ?? (a.timed ? "有氧运动" : undefined));
        list.push({
          machineId: m.id,
          machineName: m.name,
          action: a,
          subMuscleId: sub.subMuscleId,
          subMuscleLabel: sub.subMuscleLabel,
          category: sub.category,
          hasVideo: Boolean(hasVideoForAction?.(a.name)),
        });
      }
    }
    return list
      .sort((x, y) => rank(x.action.equipment) - rank(y.action.equipment) || Number(Boolean(y.hasVideo)) - Number(Boolean(x.hasVideo)))
      .slice(0, 6);
  }, [matchedActions.length, fallbackMachines, machines, selectedMuscle, selectedSubMuscle, hasVideoForAction]);

  // Unique matched machines
  const matchedMachines = useMemo(() => {
    const map = new Map<
      string,
      { machine: GymMachine | GymEquipment; actions: MatchedGymActionItem[] }
    >();
    for (const item of matchedActions) {
      const m = machines.find((x) => x.id === item.machineId);
      if (!m) continue;
      let entry = map.get(m.id);
      if (!entry) {
        entry = { machine: m, actions: [] };
        map.set(m.id, entry);
      }
      entry.actions.push(item);
    }
    return [...map.values()];
  }, [matchedActions, machines]);

  const handleChooseMuscle = (
    muscle: GymMuscleFilterId,
    subMuscle: string = "all",
    preferredSide?: "front" | "back",
  ) => {
    onSelectMuscle(muscle);
    onSelectSubMuscle(subMuscle);
    if (preferredSide) {
      setBodySide(preferredSide);
    } else if (muscle === "背") {
      setBodySide("back");
    } else if (muscle === "胸" || muscle === "核心") {
      setBodySide("front");
    }
    if (collapsed && onToggleCollapsed) {
      onToggleCollapsed(false);
    }
  };

  const handleChooseSubMuscle = (subId: string, side?: "front" | "back" | "both") => {
    onSelectSubMuscle(subId);
    if (side === "front" || side === "back") {
      setBodySide(side);
    }
  };

  const handlePickActionCard = (item: MatchedGymActionItem) => {
    onPickMachineAction(item.machineId, item.action.id);
    if (autoCollapseOnPick && onToggleCollapsed) {
      onToggleCollapsed(true);
    }
  };

  const activeMuscleMeta =
    GYM_MUSCLE_FILTERS.find((f) => f.id === selectedMuscle) ?? GYM_MUSCLE_FILTERS[0];
  const activeSubMuscleMeta = subMuscleOptions.find((s) => s.id === selectedSubMuscle);

  const bodyParts: BodyPart[] = bodySide === "front" ? BODY_FRONT : BODY_BACK;
  /** " is-on" = selected (glow), " is-dim" = same major but another sub is picked (secondary tint). */
  const litState = (major: Major, lights: string[]) => {
    if (selectedMuscle !== major) return "";
    if (selectedSubMuscle === "all" || lights.includes(selectedSubMuscle)) return " is-on";
    return " is-dim";
  };
  const regionState = (reg: Region) => (reg.bands ? "" : litState(reg.major, reg.lights));
  const clipBase = `mpclip-${gid}-${bodySide}`;
  const renderParts = (part: BodyPart, reg: Region) => {
    if (!reg.bands) return part.p.map((pts, i) => <polygon key={i} points={pts} />);
    return reg.bands.map((band, bi) => (
      <g key={band.sub} className={`mp-band${litState(reg.major, [band.sub])}`} clipPath={`url(#${clipBase}-${part.m}-${bi})`}>
        <defs>
          <clipPath id={`${clipBase}-${part.m}-${bi}`}>
            <rect x="0" y={band.y0} width="100" height={band.y1 - band.y0} />
          </clipPath>
        </defs>
        {part.p.map((pts, i) => <polygon key={i} points={pts} />)}
      </g>
    ));
  };

  if (collapsed) {
    return (
      <section
        className="mnav-collapsed-bar"
        data-testid="muscle-nav-collapsed-bar"
        aria-label="已选目标肌群快捷条"
      >
        <div className="mnav-collapsed-left">
          <span className="mnav-collapsed-badge">
            <Icon as={LuTarget} /> 部位筛选：
            <b>
              {activeMuscleMeta.fullLabel}
              {selectedSubMuscle !== "all" && activeSubMuscleMeta
                ? ` · ${activeSubMuscleMeta.shortLabel}`
                : ""}
            </b>
          </span>
          <span className="mnav-collapsed-meta">
            匹配 {matchedMachines.length} 台器械 · {matchedActions.length} 个动作
          </span>
        </div>

        <div className="mnav-collapsed-quick-pills" role="group" aria-label="快速切换部位">
          {GYM_MUSCLE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`muscle-quick-pill-${f.id}`}
              className={`mnav-quick-pill${selectedMuscle === f.id ? " is-active" : ""}`}
              onClick={() => handleChooseMuscle(f.id, "all")}
            >
              {f.id === "all" ? "全部" : f.label}
            </button>
          ))}
        </div>

        <div className="mnav-collapsed-right">
          {selectedMuscle !== "all" ? (
            <button
              type="button"
              className="mnav-collapsed-reset"
              data-testid="muscle-nav-clear-btn"
              onClick={() => {
                onSelectMuscle("all");
                onSelectSubMuscle("all");
              }}
            >
              重置
            </button>
          ) : null}
          <button
            type="button"
            className="mnav-collapsed-expand-btn"
            data-testid="muscle-nav-expand-btn"
            onClick={() => onToggleCollapsed?.(false)}
          >
            <Icon as={LuPersonStanding} /> 展开肌肉图/细分部位 <ChevronDown size={16} />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mp-section" data-testid="muscle-picker-section" aria-label="目标肌群与器械动作导航器">
      <div className="mp-card" data-testid="muscle-navigator">
        <div className="mp-head">
          <div className="mp-title">
            <span className="mp-step">STEP 1</span>
            <strong>选肌群</strong>
          </div>
          <div className="mp-head-right">
            <div className="mp-seg" role="tablist" aria-label="部位选择方式" data-testid="muscle-nav-mode-switch">
              <button type="button" role="tab" aria-selected={inputMode === "map"} data-testid="muscle-nav-mode-map"
                className={`mp-seg-btn${inputMode === "map" ? " is-on" : ""}`} onClick={() => setInputMode("map")}>2D</button>
              <button type="button" role="tab" aria-selected={inputMode === "text"} data-testid="muscle-nav-mode-text"
                className={`mp-seg-btn${inputMode === "text" ? " is-on" : ""}`} onClick={() => setInputMode("text")}>文字</button>
            </div>
            {onToggleCollapsed ? (
              <button type="button" className="mp-icon-btn" data-testid="muscle-nav-collapse-btn" aria-label="收起选肌群"
                onClick={() => onToggleCollapsed(true)}>
                <ChevronUp size={20} strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        </div>

        {inputMode === "map" ? (
          <div className="mp-stage" data-testid="muscle-map-stage" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}>
            <div className="mp-side" role="tablist" aria-label="正面背面切换">
              <button type="button" role="tab" aria-selected={bodySide === "front"} data-testid="muscle-map-side-front"
                className={`mp-side-btn${bodySide === "front" ? " is-on" : ""}`} onClick={() => setBodySide("front")}>正</button>
              <button type="button" role="tab" aria-selected={bodySide === "back"} data-testid="muscle-map-side-back"
                className={`mp-side-btn${bodySide === "back" ? " is-on" : ""}`} onClick={() => setBodySide("back")}>背</button>
            </div>
            <svg key={bodySide} viewBox="-4 0 108 224" className="mp-body" data-testid="muscle-map-svg" role="img"
              aria-label={bodySide === "front" ? "人体正面肌肉图" : "人体背面肌肉图"}>
              <g className="mp-outline" aria-hidden="true" data-testid="muscle-map-outline">
                {(bodySide === "front" ? BODY_FRONT_EXTRA : BODY_BACK_EXTRA).map((pts, i) => <polygon key={`o-${i}`} points={pts} />)}
              </g>
              <g className="mp-hits" aria-hidden="true">
                {bodyParts.map((part) => {
                  const reg = REGION[part.m];
                  if (!reg) return null;
                  return part.p.map((pts, i) => (
                    <polygon key={`h-${part.m}-${i}`} points={pts} className="mp-hit"
                      onClick={() => handleChooseMuscle(reg.major, reg.sub, bodySide)} />
                  ));
                })}
              </g>
              {bodyParts.map((part) => {
                const reg = REGION[part.m];
                if (!reg) {
                  return part.p.map((pts, i) => <polygon key={`i-${part.m}-${i}`} points={pts} className="mp-inert" />);
                }
                return (
                  <g key={part.m} className={`mp-muscle${regionState(reg)}`} data-testid={`svg-region-${bodySide}-${part.m.toLowerCase()}`}
                    onClick={() => handleChooseMuscle(reg.major, reg.sub, bodySide)}>
                    {renderParts(part, reg)}
                  </g>
                );
              })}
            </svg>
            {showTip ? <div className="mp-tip" role="status">点肌肉选部位 · 左右滑动翻面</div> : null}
          </div>
        ) : (
          <div className="mp-text" data-testid="muscle-text-grid">
            <div className="mp-scroll" role="tablist" aria-label="大肌群选择" data-testid="gym-muscle-filter-bar">
              {GYM_MUSCLE_FILTERS.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={selectedMuscle === f.id} data-testid={`gym-muscle-tab-${f.id}`}
                  className={`mp-chip${selectedMuscle === f.id ? " is-on" : ""}`} onClick={() => handleChooseMuscle(f.id, "all")}>
                  {f.id === "all" ? "全部部位" : f.label}
                </button>
              ))}
            </div>
            <div className="mp-groups">
              {GYM_MUSCLE_FILTERS.filter((f) => f.id !== "all").map((f) => (
                <div key={f.id} className="mp-group">
                  <span className="mp-group-name">{f.label}<em>{muscleCounts[f.id].actions}</em></span>
                  <div className="mp-group-chips">
                    {(GYM_SUB_MUSCLES[f.id as Major] ?? []).filter((s) => s.id !== "all").map((s) => (
                      <button key={s.id} type="button" data-testid={`muscle-text-sub-${s.id}`}
                        className={`mp-chip${selectedMuscle === f.id && selectedSubMuscle === s.id ? " is-on" : ""}`}
                        onClick={() => handleChooseMuscle(f.id, s.id)}>{s.shortLabel}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mp-subrow" data-testid="muscle-nav-submuscles">
          {selectedMuscle !== "all" ? (
            <>
              <span className="mp-subrow-name">{activeMuscleMeta.label}<em>{muscleCounts[selectedMuscle].actions}</em></span>
              <div className="mp-scroll" role="tablist" aria-label="细分肌群">
                {subMuscleOptions.map((sub) => (
                  <button key={sub.id} type="button" role="tab" aria-selected={selectedSubMuscle === sub.id}
                    data-testid={`gym-submuscle-tab-${sub.id}`}
                    className={`mp-chip${selectedSubMuscle === sub.id ? " is-on" : ""}`}
                    onClick={() => handleChooseSubMuscle(sub.id, sub.anatomicalSide)}>
                    {sub.id === "all" ? "全部" : sub.shortLabel}
                  </button>
                ))}
                {selectedMuscle !== "有氧" && selectedMuscle !== "拉伸" ? <span className="mp-sep" aria-hidden="true" /> : null}
                {(["有氧", "拉伸"] as const).map((id) => (
                  <button key={id} type="button" data-testid={`muscle-map-extra-${id}`}
                    className={`mp-chip${selectedMuscle === id ? " is-on" : ""}`}
                    onClick={() => handleChooseMuscle(id, "all")}>{id}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <span className="mp-muted">点肌肉选部位，或</span>
              <div className="mp-scroll" role="group" aria-label="不在人体图上的类别">
                {(["有氧", "拉伸"] as const).map((id) => (
                  <button key={id} type="button" data-testid={`muscle-map-extra-${id}`}
                    className="mp-chip"
                    onClick={() => handleChooseMuscle(id, "all")}>{id}</button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="mp-summary" data-testid="muscle-nav-summary">
          <span className="mp-summary-text">
            {selectedMuscle === "all" ? "未选部位" : `已选 ${activeMuscleMeta.label}${selectedSubMuscle !== "all" && activeSubMuscleMeta ? ` · ${activeSubMuscleMeta.shortLabel}` : ""}`}
            <em>{matchedActions.length} 个动作 · {matchedMachines.length} 台器械</em>
          </span>
          {selectedMuscle !== "all" ? (
            <button type="button" className="mp-clear" data-testid="muscle-nav-clear-btn"
              onClick={() => { onSelectMuscle("all"); onSelectSubMuscle("all"); }}>清除</button>
          ) : null}
        </div>
      </div>

      {/* STEP 3: Matched Actions & Equipment Cards (click to jump into MachinePanel) */}
      {selectedMuscle !== "all" ? (
        <div
          className="mnav-results-box"
          data-testid="gym-muscle-actions-strip"
          role="region"
          aria-label="匹配的训练动作与器械"
        >
          <div className="mnav-results-head">
            <div>
              <span className="mnav-step-tag is-action">STEP 2</span>
              <strong>
                匹配「{activeMuscleMeta.fullLabel}
                {selectedSubMuscle !== "all" && activeSubMuscleMeta
                  ? ` · ${activeSubMuscleMeta.shortLabel}`
                  : ""}
                」的推荐动作与器械
              </strong>
            </div>
            <span className="mnav-results-hint ds-balance">点击任意动作，下方直接开练记组 <Icon as={LuArrowDown} /> </span>
          </div>

          {matchedActions.length > 0 ? (
            <div className="mnav-action-cards-grid">
              {matchedActions.map((item) => {
                const isCurrent =
                  activeMachineId === item.machineId && activeActionId === item.action.id;
                return (
                  <button
                    key={`${item.machineId}:${item.action.id}`}
                    type="button"
                    data-testid={`gym-muscle-action-pill-${item.action.id}`}
                    className={`mnav-action-card${isCurrent ? " is-current" : ""}${item.isProgram ? " is-program" : ""}`}
                    onClick={() => handlePickActionCard(item)}
                  >
                    <div className="mnav-action-card-top">
                      <span className="mnav-action-sub-badge">{item.subMuscleLabel}</span>
                      {item.isProgram ? (
                        <span className="mnav-action-prog-badge">计划跟练</span>
                      ) : item.hasVideo ? (
                        <span className="mnav-action-vid-badge"><Icon as={LuClapperboard} /> 实拍</span>
                      ) : null}
                    </div>
                    <strong className="mnav-action-card-name">{item.action.name}</strong>
                    <span className="mnav-action-card-machine">
                      <Dumbbell size={14} /> {item.machineName}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : fallbackActions.length > 0 ? (
            <div className="mnav-fallback" data-testid="gym-muscle-fallback">
              <p className="mnav-empty-hint">
                你的场馆里还没有练这个部位的器械。可以先用下面的自重 / 哑铃动作，点选后会自动把对应器械加进场馆。
              </p>
              <div className="mnav-action-cards-grid">
                {fallbackActions.map((item) => (
                  <button
                    key={`fb:${item.machineId}:${item.action.id}`}
                    type="button"
                    data-testid={`gym-muscle-fallback-pill-${item.action.id}`}
                    className="mnav-action-card is-fallback"
                    onClick={() => handlePickActionCard(item)}
                  >
                    <div className="mnav-action-card-top">
                      <span className="mnav-action-sub-badge">{item.subMuscleLabel}</span>
                      <span className="mnav-action-add-badge">+ 自动添加</span>
                    </div>
                    <strong className="mnav-action-card-name">{item.action.name}</strong>
                    <span className="mnav-action-card-machine">
                      <Dumbbell size={14} /> {item.machineName}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="mnav-empty-hint" data-testid="gym-muscle-empty">
              当前场馆和器材库都没有练这个细分部位的动作，可以换一个细分部位，或进入 3D 场馆点「布置 → 器材库」添加器械。
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
