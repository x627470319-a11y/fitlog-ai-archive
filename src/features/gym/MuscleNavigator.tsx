"use client";
import { Icon } from "@/components/ui/Icon";
import { ArrowDown as LuArrowDown, Clapperboard as LuClapperboard, PersonStanding as LuPersonStanding, Pointer as LuPointer, RefreshCw as LuRefreshCw, Target as LuTarget } from "lucide-react";

import { useId, useMemo, useState, type CSSProperties } from "react";
import {
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Layers,
  RotateCcw,
  Sparkles,
  Type,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  GYM_MUSCLE_FILTERS,
  GYM_SUB_MUSCLES,
  actionMatchesMuscleFilter,
  normalizeEquipmentCategory,
  resolveSubMuscle,
} from "./catalog";
import type { GymAction, GymEquipment, GymMachine, GymMuscleFilterId } from "./demo";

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

type ZoomFocus = "full" | "upper" | "lower";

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
  // unique gradient ids: page + drawer both mount this SVG; duplicate ids made the visible copy reference a hidden <defs> → figure vanished (nov3 D13)
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inputMode, setInputMode] = useState<"map" | "text">(defaultInputMode);
  const [bodySide, setBodySide] = useState<"front" | "back">(() =>
    selectedMuscle === "背" ? "back" : "front",
  );
  const [zoom, setZoom] = useState<1 | 1.75>(1);
  const [zoomFocus, setZoomFocus] = useState<ZoomFocus>("full");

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
    if (muscle === "臀腿") {
      setZoomFocus("lower");
    } else if (muscle !== "all") {
      setZoomFocus("upper");
    } else {
      setZoomFocus("full");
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

  // Compute SVG viewBox based on zoom & zoomFocus so zooming is crisp vector scaling!
  const svgViewBox = useMemo(() => {
    if (zoom === 1) return "0 0 260 420";
    if (zoomFocus === "lower") return "25 170 210 235";
    return "25 22 210 235";
  }, [zoom, zoomFocus]);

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
    <section
      className="mnav-card"
      data-testid="muscle-navigator"
      aria-label="目标肌群与器械动作导航器"
    >
      {/* Top Header: Title + Map/Text Mode Switcher + Collapse */}
      <div className="mnav-header">
        <div className="mnav-title-group">
          <span className="mnav-step-tag">STEP 1</span>
          <strong className="mnav-title">
            选肌群 → 细分肌群与器械
          </strong>
        </div>

        <div className="mnav-header-controls">
          <div
            className="mnav-mode-switch"
            role="tablist"
            aria-label="部位选择方式切换"
            data-testid="muscle-nav-mode-switch"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "map"}
              data-testid="muscle-nav-mode-map"
              className={`mnav-mode-btn${inputMode === "map" ? " is-active" : ""}`}
              onClick={() => setInputMode("map")}
            >
              <User size={14} /> 2D 肌肉图选
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "text"}
              data-testid="muscle-nav-mode-text"
              className={`mnav-mode-btn${inputMode === "text" ? " is-active" : ""}`}
              onClick={() => setInputMode("text")}
            >
              <Type size={14} /> 文字胶囊选
            </button>
          </div>

          {onToggleCollapsed ? (
            <button
              type="button"
              className="mnav-collapse-btn"
              data-testid="muscle-nav-collapse-btn"
              onClick={() => onToggleCollapsed(true)}
              title="收起肌肉图，留出更大空间记组"
            >
              收起 <ChevronUp size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Always-accessible fast text bar (even in Map mode, acts as synchronized legend/quick-bar; in Text mode, expands with descriptions) */}
      <div
        className={`mnav-major-pills${inputMode === "text" ? " is-text-mode" : ""}`}
        role="tablist"
        aria-label="大肌群选择"
        data-testid="gym-muscle-filter-bar"
      >
        {GYM_MUSCLE_FILTERS.map((f) => {
          const isSelected = selectedMuscle === f.id;
          const stat = muscleCounts[f.id];
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`gym-muscle-tab-${f.id}`}
              className={`mnav-major-pill${isSelected ? " is-active" : ""}`}
              onClick={() => handleChooseMuscle(f.id, "all")}
            >
              <span className="mnav-major-pill-name">{f.label}</span>
              <small className="mnav-major-pill-count">
                {f.id === "all" ? `${stat.machines}台` : `${stat.actions}动作`}
              </small>
            </button>
          );
        })}
      </div>

      {/* MODE A: 2D Zoomable Front / Back Anatomical Body Map */}
      {inputMode === "map" ? (
        <div className="mnav-map-stage" data-testid="muscle-map-stage">
          <div className="mnav-map-toolbar">
            <div className="mnav-side-switch" role="group" aria-label="正面背面切换">
              <button
                type="button"
                data-testid="muscle-map-side-front"
                className={`mnav-tool-btn${bodySide === "front" ? " is-active" : ""}`}
                onClick={() => setBodySide("front")}
              >
                <Icon as={LuPersonStanding} /> 正面肌群 (胸/肩/腹/前腿/二头)
              </button>
              <button
                type="button"
                data-testid="muscle-map-side-back"
                className={`mnav-tool-btn${bodySide === "back" ? " is-active" : ""}`}
                onClick={() => setBodySide("back")}
              >
                <Icon as={LuRefreshCw} /> 背面肌群 (背阔/上背/臀/后腿/三头)
              </button>
            </div>

            <div className="mnav-zoom-controls" role="group" aria-label="肌肉图缩放">
              <button
                type="button"
                data-testid="muscle-map-zoom-toggle"
                className={`mnav-tool-btn${zoom > 1 ? " is-active" : ""}`}
                onClick={() => {
                  if (zoom === 1) {
                    setZoom(1.75);
                    if (zoomFocus === "full") {
                      setZoomFocus(selectedMuscle === "臀腿" ? "lower" : "upper");
                    }
                  } else {
                    setZoom(1);
                    setZoomFocus("full");
                  }
                }}
              >
                {zoom > 1 ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                {zoom > 1 ? "1.8x 已放大 (点此还原)" : "放大看精细肌群"}
              </button>
              {zoom > 1 ? (
                <>
                  <button
                    type="button"
                    className={`mnav-tool-btn${zoomFocus === "upper" ? " is-active" : ""}`}
                    onClick={() => setZoomFocus("upper")}
                  >
                    看上半身
                  </button>
                  <button
                    type="button"
                    className={`mnav-tool-btn${zoomFocus === "lower" ? " is-active" : ""}`}
                    onClick={() => setZoomFocus("lower")}
                  >
                    看下半身
                  </button>
                </>
              ) : null}
              {selectedMuscle !== "all" ? (
                <button
                  type="button"
                  className="mnav-tool-btn"
                  onClick={() => {
                    onSelectMuscle("all");
                    onSelectSubMuscle("all");
                    setZoom(1);
                    setZoomFocus("full");
                  }}
                >
                  <RotateCcw size={14} /> 全部部位
                </button>
              ) : null}
            </div>
          </div>

          <div className="mnav-map-canvas-wrap">
            {/* Left Floating Hotspots for current side */}
            <div className="mnav-side-hotspots is-left">
              {bodySide === "front" ? (
                <>
                  <button
                    type="button"
                    data-testid="hotspot-front-chest"
                    className={`mnav-hotspot-tag${selectedMuscle === "胸" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("胸", "all", "front")}
                  >
                    <strong>胸大肌</strong>
                    <small>上胸 / 中胸 / 下胸中缝</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-front-shoulder"
                    className={`mnav-hotspot-tag${selectedMuscle === "肩" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("肩", "shoulder-front", "front")}
                  >
                    <strong>三角肌前/中束</strong>
                    <small>推举 / 侧平举宽度</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-front-biceps"
                    className={`mnav-hotspot-tag${selectedMuscle === "手臂" && (selectedSubMuscle === "all" || selectedSubMuscle === "arm-biceps") ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("手臂", "arm-biceps", "front")}
                  >
                    <strong>肱二头肌 & 前臂</strong>
                    <small>弯举 / 锤式 / 握力</small>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="hotspot-back-upper"
                    className={`mnav-hotspot-tag${selectedMuscle === "背" && selectedSubMuscle === "back-upper" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("背", "back-upper", "back")}
                  >
                    <strong>上背 & 斜方肌</strong>
                    <small>开肘划船 / T杠 / 厚度</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-back-lats"
                    className={`mnav-hotspot-tag${selectedMuscle === "背" && (selectedSubMuscle === "all" || selectedSubMuscle === "back-lats") ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("背", "back-lats", "back")}
                  >
                    <strong>背阔肌 & 大圆肌</strong>
                    <small>高位下拉 / 单臂划船宽度</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-back-rear-delt"
                    className={`mnav-hotspot-tag${selectedMuscle === "肩" && selectedSubMuscle === "shoulder-rear" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("肩", "shoulder-rear", "back")}
                  >
                    <strong>三角肌后束</strong>
                    <small>面拉 / 反向飞鸟</small>
                  </button>
                </>
              )}
            </div>

            {/* Center Interactive 2D SVG Body */}
            <div className="mnav-svg-box">
              <svg
                viewBox={svgViewBox}
                className={`mnav-body-svg${zoom > 1 ? " is-zoomed" : ""}`}
                style={{ "--mn-idle": `url(#mnavMuscleIdle-${gid})`, "--mn-active": `url(#mnavMuscleActive-${gid})`, "--mn-sub": `url(#mnavMuscleSubActive-${gid})` } as CSSProperties}
                data-testid="muscle-map-svg"
                role="img"
                aria-label={bodySide === "front" ? "人体正面肌肉分布图" : "人体背面肌肉分布图"}
              >
                <defs>
                  <linearGradient id={`mnavSkinGrad-${gid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbe9dc" />
                    <stop offset="100%" stopColor="#f1d3bd" />
                  </linearGradient>
                  <linearGradient id={`mnavMuscleIdle-${gid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f6cfb2" />
                    <stop offset="100%" stopColor="#e9a57a" />
                  </linearGradient>
                  <linearGradient id={`mnavMuscleActive-${gid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ff7a1a" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </linearGradient>
                  <linearGradient id={`mnavMuscleSubActive-${gid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ff4d00" />
                    <stop offset="100%" stopColor="#c2410c" />
                  </linearGradient>
                </defs>

                {/* Base Head & Neck Silhouette */}
                <circle cx="130" cy="34" r="20" fill={`url(#mnavSkinGrad-${gid})`} stroke="#b8683e" strokeWidth="1.5" />
                <path
                  d="M120 52 L140 52 L144 68 L116 68 Z"
                  fill={`url(#mnavSkinGrad-${gid})`}
                  stroke="#b8683e"
                  strokeWidth="1.2"
                />
                {/* Hands & Feet neutral silhouette */}
                <circle cx="52" cy="218" r="8" fill={`url(#mnavSkinGrad-${gid})`} />
                <circle cx="208" cy="218" r="8" fill={`url(#mnavSkinGrad-${gid})`} />
                <path d="M92 388 L114 388 L116 404 L88 404 Z" fill={`url(#mnavSkinGrad-${gid})`} />
                <path d="M146 388 L168 388 L172 404 L144 404 Z" fill={`url(#mnavSkinGrad-${gid})`} />

                {bodySide === "front" ? (
                  <g className="mnav-svg-front">
                    {/* FRONT: Shoulders (三角肌前/中束) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "肩" ? " is-active" : ""}`}
                      data-testid="svg-region-front-shoulder"
                      onClick={() => handleChooseMuscle("肩", "all", "front")}
                    >
                      <path d="M88 68 C72 72 64 88 66 108 C76 106 86 96 92 80 Z" />
                      <path d="M172 68 C188 72 196 88 194 108 C184 106 174 96 168 80 Z" />
                    </g>

                    {/* FRONT: Upper Chest (上胸) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "胸" ? " is-active" : ""}${selectedMuscle === "胸" && selectedSubMuscle === "chest-upper" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-chest-upper"
                      onClick={() => handleChooseMuscle("胸", "chest-upper", "front")}
                    >
                      <path d="M94 68 L128 68 L128 84 L90 84 Z" />
                      <path d="M132 68 L166 68 L170 84 L132 84 Z" />
                    </g>

                    {/* FRONT: Mid/Lower Chest (中下胸) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "胸" ? " is-active" : ""}${selectedMuscle === "胸" && (selectedSubMuscle === "chest-mid" || selectedSubMuscle === "chest-inner-lower") ? " is-sub-active" : ""}`}
                      data-testid="svg-region-chest-mid"
                      onClick={() => handleChooseMuscle("胸", "chest-mid", "front")}
                    >
                      <path d="M90 86 L128 86 L128 116 C112 120 96 114 90 102 Z" />
                      <path d="M132 86 L170 86 L170 102 C164 114 148 120 132 116 Z" />
                    </g>

                    {/* FRONT: Biceps & Forearms (手臂：肱二头肌 + 前臂) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "手臂" ? " is-active" : ""}`}
                      data-testid="svg-region-front-arms"
                      onClick={() => handleChooseMuscle("手臂", "arm-biceps", "front")}
                    >
                      {/* Biceps */}
                      <path d="M66 110 L86 108 L82 150 L62 148 Z" />
                      <path d="M174 108 L194 110 L198 148 L178 150 Z" />
                      {/* Forearms */}
                      <path d="M60 152 L80 154 L62 208 L48 204 Z" />
                      <path d="M180 154 L200 152 L212 204 L198 208 Z" />
                    </g>

                    {/* FRONT: Core / Abs & Obliques (核心：腹直肌 + 腹外斜肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "核心" ? " is-active" : ""}`}
                      data-testid="svg-region-front-core"
                      onClick={() => handleChooseMuscle("核心", "all", "front")}
                    >
                      {/* Upper & Mid Abs */}
                      <rect x="110" y="120" width="18" height="20" rx="4" />
                      <rect x="132" y="120" width="18" height="20" rx="4" />
                      <rect x="110" y="143" width="18" height="20" rx="4" />
                      <rect x="132" y="143" width="18" height="20" rx="4" />
                      {/* Lower Abs */}
                      <path d="M111 166 L128 166 L128 194 L115 190 Z" />
                      <path d="M132 166 L149 166 L145 190 L132 194 Z" />
                      {/* Obliques */}
                      <path d="M94 118 L107 122 L107 182 L94 172 Z" />
                      <path d="M166 118 L153 122 L153 182 L166 172 Z" />
                    </g>

                    {/* FRONT: Quadriceps (股四头肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "臀腿" ? " is-active" : ""}${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-quads" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-front-quads"
                      onClick={() => handleChooseMuscle("臀腿", "leg-quads", "front")}
                    >
                      <path d="M92 196 L126 198 L122 292 L88 288 C84 252 86 220 92 196 Z" />
                      <path d="M134 198 L168 196 C174 220 176 252 172 288 L138 292 Z" />
                    </g>

                    {/* FRONT: Calves (小腿) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "臀腿" ? " is-active" : ""}${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-calves-adductors" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-front-calves"
                      onClick={() => handleChooseMuscle("臀腿", "leg-calves-adductors", "front")}
                    >
                      <path d="M90 298 L118 298 L114 384 L94 384 Z" />
                      <path d="M142 298 L170 298 L166 384 L146 384 Z" />
                    </g>
                  </g>
                ) : (
                  <g className="mnav-svg-back">
                    {/* BACK: Rear Delts (三角肌后束) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "肩" ? " is-active" : ""}${selectedMuscle === "肩" && selectedSubMuscle === "shoulder-rear" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-shoulder"
                      onClick={() => handleChooseMuscle("肩", "shoulder-rear", "back")}
                    >
                      <path d="M88 68 C72 72 64 88 66 106 L90 92 Z" />
                      <path d="M172 68 C188 72 196 88 194 106 L170 92 Z" />
                    </g>

                    {/* BACK: Upper Back & Traps (上背 & 斜方肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "背" ? " is-active" : ""}${selectedMuscle === "背" && selectedSubMuscle === "back-upper" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-upper"
                      onClick={() => handleChooseMuscle("背", "back-upper", "back")}
                    >
                      <path d="M114 58 L146 58 L168 74 L148 112 L130 120 L112 112 L92 74 Z" />
                    </g>

                    {/* BACK: Lats (背阔肌 & 大圆肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "背" ? " is-active" : ""}${selectedMuscle === "背" && selectedSubMuscle === "back-lats" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-lats"
                      onClick={() => handleChooseMuscle("背", "back-lats", "back")}
                    >
                      <path d="M90 94 L112 114 L118 164 L96 154 C88 134 86 112 90 94 Z" />
                      <path d="M170 94 C174 112 172 134 164 154 L142 164 L148 114 Z" />
                    </g>

                    {/* BACK: Lower Back / Erector Spinae (下背 / 竖脊肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "背" ? " is-active" : ""}${selectedMuscle === "背" && selectedSubMuscle === "back-lower" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-lower"
                      onClick={() => handleChooseMuscle("背", "back-lower", "back")}
                    >
                      <rect x="116" y="124" width="12" height="56" rx="5" />
                      <rect x="132" y="124" width="12" height="56" rx="5" />
                    </g>

                    {/* BACK: Triceps & Forearms (肱三头肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "手臂" ? " is-active" : ""}${selectedMuscle === "手臂" && selectedSubMuscle === "arm-triceps" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-triceps"
                      onClick={() => handleChooseMuscle("手臂", "arm-triceps", "back")}
                    >
                      <path d="M66 108 L86 104 L82 150 L62 148 Z" />
                      <path d="M174 104 L194 108 L198 148 L178 150 Z" />
                      <path d="M60 152 L80 154 L62 208 L48 204 Z" />
                      <path d="M180 154 L200 152 L212 204 L198 208 Z" />
                    </g>

                    {/* BACK: Glutes (臀大肌 / 臀中肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "臀腿" ? " is-active" : ""}${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-glutes" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-glutes"
                      onClick={() => handleChooseMuscle("臀腿", "leg-glutes", "back")}
                    >
                      <path d="M94 176 L128 180 L128 224 C106 228 90 214 94 176 Z" />
                      <path d="M132 180 L166 176 C170 214 154 228 132 224 Z" />
                    </g>

                    {/* BACK: Hamstrings (腘绳肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "臀腿" ? " is-active" : ""}${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-hamstrings" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-hamstrings"
                      onClick={() => handleChooseMuscle("臀腿", "leg-hamstrings", "back")}
                    >
                      <path d="M92 228 L124 228 L120 294 L90 292 Z" />
                      <path d="M136 228 L168 228 L170 292 L140 294 Z" />
                    </g>

                    {/* BACK: Calves (小腿三头肌) */}
                    <g
                      className={`mnav-svg-region${selectedMuscle === "臀腿" ? " is-active" : ""}${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-calves-adductors" ? " is-sub-active" : ""}`}
                      data-testid="svg-region-back-calves"
                      onClick={() => handleChooseMuscle("臀腿", "leg-calves-adductors", "back")}
                    >
                      <path d="M90 298 L118 298 L114 384 L94 384 Z" />
                      <path d="M142 298 L170 298 L166 384 L146 384 Z" />
                    </g>
                  </g>
                )}
              </svg>
              <span className="mnav-svg-caption">
                <Icon as={LuPointer} /> 直接点击图中肌肉区域或两侧标签，立即展开细分小肌群
              </span>
            </div>

            {/* Right Floating Hotspots for current side */}
            <div className="mnav-side-hotspots is-right">
              {bodySide === "front" ? (
                <>
                  <button
                    type="button"
                    data-testid="hotspot-front-core"
                    className={`mnav-hotspot-tag${selectedMuscle === "核心" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("核心", "all", "front")}
                  >
                    <strong>腹直肌 & 核心</strong>
                    <small>上腹 / 下腹 / 腹斜肌</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-front-quads"
                    className={`mnav-hotspot-tag${selectedMuscle === "臀腿" && (selectedSubMuscle === "all" || selectedSubMuscle === "leg-quads") ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("臀腿", "leg-quads", "front")}
                  >
                    <strong>股四头肌 (前腿)</strong>
                    <small>深蹲 / 腿举 / 腿屈伸</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-front-cardio"
                    className={`mnav-hotspot-tag${selectedMuscle === "有氧" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("有氧", "all", "front")}
                  >
                    <strong>全身心肺 / 有氧</strong>
                    <small>跑步 / 爬楼 / 划船燃脂</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-front-stretch"
                    className={`mnav-hotspot-tag${selectedMuscle === "拉伸" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("拉伸", "all", "front")}
                  >
                    <strong>热身 / 拉伸 / 放松</strong>
                    <small>关节活动 / 静态拉伸 / 瑜伽普拉提</small>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="hotspot-back-triceps"
                    className={`mnav-hotspot-tag${selectedMuscle === "手臂" && selectedSubMuscle === "arm-triceps" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("手臂", "arm-triceps", "back")}
                  >
                    <strong>肱三头肌</strong>
                    <small>绳索下压 / 臂屈伸</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-back-glutes"
                    className={`mnav-hotspot-tag${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-glutes" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("臀腿", "leg-glutes", "back")}
                  >
                    <strong>臀大肌 & 臀中肌</strong>
                    <small>臀推 / 髋外展 / 臀桥</small>
                  </button>
                  <button
                    type="button"
                    data-testid="hotspot-back-hamstrings"
                    className={`mnav-hotspot-tag${selectedMuscle === "臀腿" && selectedSubMuscle === "leg-hamstrings" ? " is-active" : ""}`}
                    onClick={() => handleChooseMuscle("臀腿", "leg-hamstrings", "back")}
                  >
                    <strong>腘绳肌 & 下背</strong>
                    <small>罗马尼亚硬拉 / 腿弯举</small>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* STEP 2: Sub-muscle Refinement Strip (pops out whenever a major muscle group is selected) */}
      {selectedMuscle !== "all" && subMuscleOptions.length > 0 ? (
        <div
          className="mnav-submuscle-box"
          data-testid="muscle-nav-submuscles"
          role="region"
          aria-label="精细小肌群筛选"
        >
          <div className="mnav-submuscle-head">
            <span className="mnav-step-tag is-sub">STEP 2</span>
            <strong>
              精细定位「{activeMuscleMeta.fullLabel}」子部位（点选过滤具体刺激角度）：
            </strong>
          </div>
          <div className="mnav-submuscle-pills" role="tablist">
            {subMuscleOptions.map((sub) => {
              const isSubActive = selectedSubMuscle === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={isSubActive}
                  data-testid={`gym-submuscle-tab-${sub.id}`}
                  className={`mnav-submuscle-pill${isSubActive ? " is-active" : ""}`}
                  onClick={() => handleChooseSubMuscle(sub.id, sub.anatomicalSide)}
                >
                  <span>{sub.label}</span>
                  <em>{sub.count}</em>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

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
              <span className="mnav-step-tag is-action">STEP 3</span>
              <strong>
                匹配「{activeMuscleMeta.fullLabel}
                {selectedSubMuscle !== "all" && activeSubMuscleMeta
                  ? ` · ${activeSubMuscleMeta.shortLabel}`
                  : ""}
                」的推荐动作与器械（{matchedActions.length} 个动作 / {matchedMachines.length} 台器械）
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
