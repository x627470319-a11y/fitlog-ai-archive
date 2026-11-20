"use client";
import { HOME_MOVE_MEDIA_DIR, aliasesFor, getProgression } from "@/lib/shared/homeMoves";
import { Icon } from "@/components/ui/Icon";
import { Target as LuTarget } from "lucide-react";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { resolveCoachVideo } from "@/lib/shared/coachVideo";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, ChevronDown, ChevronLeft, Dumbbell, Search, SlidersHorizontal, X } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { hasRealExerciseMedia, reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import type { Exercise } from "@/lib/shared/types";
import { trainingTypes } from "@/lib/shared/types";
import {
  EXERCISE_EQUIPMENT_CATEGORIES,
  GYM_MUSCLE_FILTERS,
  GYM_SUB_MUSCLES,
  normalizeEquipmentCategory,
  resolveExerciseGymMachine,
  resolveSubMuscle,
  type EquipmentCategoryId,
} from "@/features/gym/catalog";
import type { GymMuscleFilterId } from "@/features/gym/demo";
import "./exercises.css";

const PAGE_SIZE = 12;

const trainingMethods = [
  {
    title: "新手固定器械全身循环",
    tag: "入门",
    copy: "胸推机、坐姿划船机、腿举机、腿弯举机、腹肌卷腹机，每个动作 2-3 组，先掌握轨迹和发力。"
  },
  {
    title: "器械推拉腿",
    tag: "增肌",
    copy: "推：胸推机/肩推机/三头机；拉：高位下拉/胸托划船/反向蝴蝶机；腿：哈克深蹲/腿屈伸/腿弯举/臀推机。"
  },
  {
    title: "腿臀器械日",
    tag: "塑形",
    copy: "哈克深蹲、腿举机、器械臀推、髋外展机、坐姿小腿提踵，适合腿臀容量训练。"
  },
  {
    title: "低冲击心肺间歇",
    tag: "减脂",
    copy: "椭圆机或风阻单车热身后做 20-30 秒高强度、60-90 秒恢复，重复 6-10 轮。"
  }
];

export default function ExercisesPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [muscleCat, setMuscleCat] = useState<GymMuscleFilterId>("all");
  const [subMuscleId, setSubMuscleId] = useState<string>("all");
  const [equipCat, setEquipCat] = useState<EquipmentCategoryId>("all");
  const [trainingType, setTrainingType] = useState("");
  const [equipment, setEquipment] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showTop, setShowTop] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [equipmentQuery, setEquipmentQuery] = useState("");
  const [retry, setRetry] = useState(0);
  const filterToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > window.innerHeight * 2);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const params = useMemo(() => {
    const nextParams = new URLSearchParams();
    if (debouncedQuery) nextParams.set("q", debouncedQuery);
    return nextParams.toString();
  }, [debouncedQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setVisible(PAGE_SIZE);
    fetch(apiPath(`/exercises${params ? `?${params}` : ""}`))
      .then((response) => {
        if (!response.ok) throw new Error("动作库加载失败");
        return response.json();
      })
      .then((data) => {
        if (active) setExercises(data.exercises ?? []);
      })
      .catch((fetchError: Error) => {
        if (active) setError(fetchError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params, retry]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const sub = resolveSubMuscle(ex.name, ex.muscle_group, ex.training_type);
      if (muscleCat !== "all" && sub.category !== muscleCat) return false;
      if (muscleCat !== "all" && subMuscleId !== "all" && sub.subMuscleId !== subMuscleId) {
        return false;
      }
      if (equipCat !== "all" && normalizeEquipmentCategory(ex.equipment) !== equipCat) {
        return false;
      }
      if (equipment && ex.equipment !== equipment) return false;
      if (trainingType && ex.training_type !== trainingType) return false;
      return true;
    });
  }, [exercises, muscleCat, subMuscleId, equipCat, equipment, trainingType]);

  useEffect(() => setVisible(PAGE_SIZE), [muscleCat, subMuscleId, equipCat, equipment, trainingType]);

  const subMuscleDefs = useMemo(() => {
    if (muscleCat === "all") return [];
    return GYM_SUB_MUSCLES[muscleCat] ?? [];
  }, [muscleCat]);

  const availableEquipment = useMemo(() => [...new Set(exercises.map((ex) => ex.equipment).filter(Boolean))]
    .filter((item) => equipCat === "all" || normalizeEquipmentCategory(item) === equipCat)
    .sort((a, b) => a.localeCompare(b, "zh-CN")), [exercises, equipCat]);
  const equipmentOptions = availableEquipment.filter((item) => item.includes(equipmentQuery.trim()));
  const activeFilters = [
    ...(muscleCat !== "all" ? [{ id: "muscle", label: subMuscleId !== "all" ? `${muscleCat} · ${subMuscleDefs.find((s) => s.id === subMuscleId)?.label ?? "全部"}` : muscleCat, clear: () => { setMuscleCat("all"); setSubMuscleId("all"); } }] : []),
    ...(equipment ? [{ id: "equipment", label: equipment, clear: () => { setEquipment(""); setEquipCat("all"); } }] : equipCat !== "all" ? [{ id: "equipment", label: EXERCISE_EQUIPMENT_CATEGORIES.find((c) => c.id === equipCat)!.shortLabel, clear: () => setEquipCat("all") }] : []),
    ...(trainingType ? [{ id: "type", label: trainingType, clear: () => setTrainingType("") }] : []),
  ];
  const resetFilters = () => {
    setMuscleCat("all"); setSubMuscleId("all"); setEquipCat("all");
    setEquipment(""); setTrainingType(""); setEquipmentQuery("");
  };

  return (
    <div className="page-stack">
      <Link className="theme-back page-back-link" href="/training">
        <ChevronLeft size={16} />
        训练记录
      </Link>
      <PageHeader title="动作库" description="搜动作或选部位，器械与细分筛选按需展开" />

      <section className="food-library-tools food-search-sticky exercise-search-tools">
        <div className="search-box">
          <Search size={16} />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索动作、肌群或器械"
            aria-label="搜索动作"
          />
        </div>

        {/* 第一维：目标肌群分类 Tab */}
        <div
          className="chip-scroller"
          role="group"
          aria-label="目标肌群分类"
          data-testid="exercises-muscle-tabs"
        >
          {GYM_MUSCLE_FILTERS.map((group) => (
            <button
              key={group.id}
              type="button"
              data-testid={`exercises-muscle-tab-${group.id}`}
              className="filter-chip"
              aria-pressed={muscleCat === group.id}
              onClick={() => {
                setMuscleCat(group.id);
                setSubMuscleId("all");
                setVisible(PAGE_SIZE);
              }}
            >
              {group.label}
            </button>
          ))}
        </div>

        <div className="exercise-filter-toolbar">
          <button ref={filterToggleRef} type="button" className="exercise-filter-toggle" aria-expanded={filtersOpen}
            aria-controls="exercise-extra-filters" onClick={() => setFiltersOpen((open) => !open)}>
            <SlidersHorizontal size={16} />
            {filtersOpen ? "收起筛选" : "更多筛选"}
            {activeFilters.length > 0 ? <span>{activeFilters.length}</span> : null}
            <ChevronDown size={16} className={filtersOpen ? "is-open" : ""} />
          </button>
          {activeFilters.length > 0 ? <button type="button" className="exercise-filter-clear" onClick={resetFilters}>清空筛选</button> : null}
        </div>
        {activeFilters.length > 0 ? (
          <div className="exercise-active-filters" role="group" aria-label="已选筛选条件">
            {activeFilters.map((filter) => <button key={filter.id} type="button" onClick={filter.clear} aria-label={`取消${filter.label}筛选`}>
              {filter.label}<X size={13} />
            </button>)}
          </div>
        ) : null}
      </section>

      {filtersOpen ? <section id="exercise-extra-filters" className="panel exercise-extra-filters" aria-label="更多动作筛选">
        {muscleCat !== "all" && subMuscleDefs.length > 0 ? <div className="exercise-filter-group">
          <strong>细分部位（可选）</strong>
          <div className="exercise-filter-options" role="group" aria-label="精细小肌群" data-testid="exercises-submuscle-tabs">
            {subMuscleDefs.map((sub) => <button key={sub.id} type="button" className="filter-chip"
              aria-pressed={subMuscleId === sub.id} onClick={() => setSubMuscleId(sub.id)}>{sub.label}</button>)}
          </div>
        </div> : null}
        <div className="exercise-filter-group">
          <strong>器械</strong>
          <div className="exercise-filter-options" role="group" aria-label="器械大类筛选" data-testid="exercises-equipment-tabs">
            {EXERCISE_EQUIPMENT_CATEGORIES.map((cat) => <button key={cat.id} type="button" className="filter-chip"
              aria-pressed={equipCat === cat.id} onClick={() => {
                setEquipCat(cat.id); setEquipment(""); setEquipmentQuery("");
              }}>{cat.shortLabel}</button>)}
          </div>
          <details className="exercise-specific-equipment">
            <summary>指定器械{equipment ? `：${equipment}` : "（可选）"}</summary>
            <div className="search-box">
              <Search size={16} />
              <input type="search" aria-label="查找具体器械" placeholder="输入器械名称" value={equipmentQuery}
                onChange={(event) => setEquipmentQuery(event.target.value)} />
            </div>
            <div className="exercise-filter-options exercise-equipment-options" role="group" aria-label="具体器械">
              <button type="button" className="filter-chip" aria-pressed={!equipment} onClick={() => setEquipment("")}>不限具体器械</button>
              {equipmentOptions.map((item) => <button key={item} type="button" className="filter-chip" aria-pressed={equipment === item}
                onClick={() => setEquipment(item)}>{item}</button>)}
            </div>
            {!equipmentOptions.length ? <p className="empty-text">没有匹配的器械，可清空器械搜索或更换器械大类。</p> : null}
          </details>
        </div>
        <div className="exercise-filter-group">
          <strong>训练类型（可选）</strong>
          <div className="exercise-filter-options" role="group" aria-label="训练类型">
            {["", ...trainingTypes].map((type) => <button key={type} type="button" className="filter-chip"
              aria-pressed={trainingType === type} onClick={() => setTrainingType(type)}>{type || "全部类型"}</button>)}
          </div>
        </div>
        <button className="button primary" type="button" onClick={() => { setFiltersOpen(false); filterToggleRef.current?.focus(); }}>
          查看 {filteredExercises.length} 个动作
        </button>
      </section> : null}

      {!query.trim() && muscleCat === "all" && equipCat === "all" && !trainingType && !equipment ? (
        <details className="panel training-method-fold">
          <summary>训练方式建议（{trainingMethods.length}）</summary>
          <section className="training-method-grid" aria-label="训练方式建议">
            {trainingMethods.map((method) => (
              <article className="training-method-card" key={method.title}>
                <span>{method.tag}</span>
                <strong>{method.title}</strong>
                <p>{method.copy}</p>
              </article>
            ))}
          </section>
        </details>
      ) : !loading && !error ? (
        <p className="exercise-result-count" aria-live="polite" data-testid="exercises-result-count">
          找到 {filteredExercises.length} 个匹配动作
        </p>
      ) : null}

      {error ? <div className="panel"><ErrorBlock message={error} />
        <button className="button secondary" type="button" onClick={() => setRetry((value) => value + 1)}>重新加载</button>
      </div> : null}
      {loading ? <LoadingBlock label="正在读取动作库..." /> : null}

      <section className="exercise-grid">
        {!loading && !error && filteredExercises.length
          ? filteredExercises.slice(0, visible).map((exercise) => <ExerciseCard key={exercise.id} exercise={exercise} />)
          : !loading && !error && <div className="panel exercise-filter-empty"><p>没有匹配的动作</p>
            <button type="button" className="button secondary" onClick={() => { resetFilters(); setQuery(""); }}>清空条件，查看全部动作</button>
          </div>}
      </section>
      {!loading && !error && filteredExercises.length > visible ? (
        <div className="food-library-more">
          <button className="button secondary" type="button" onClick={() => setVisible((value) => value + PAGE_SIZE)}>
            显示更多（还有 {filteredExercises.length - visible} 个动作）
          </button>
        </div>
      ) : null}
      {showTop ? (
        <button className="back-to-top" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <ArrowUp size={16} />
          回到顶部
        </button>
      ) : null}
    </div>
  );
}

function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const coachVideo = resolveCoachVideo(exercise.name, exercise.demo_media_url);
  const reviewedCard = reviewedDemoCard(exercise.name);
  const cardUrl = reviewedCard ?? exercise.demo_media_url;
  const subMeta = resolveSubMuscle(exercise.name, exercise.muscle_group, exercise.training_type);
  const gymMachine = resolveExerciseGymMachine(exercise);
  const progression = getProgression(exercise.name);
  const aliases = aliasesFor(exercise.name);
  const gymHref = `/training/gym?machine=${encodeURIComponent(gymMachine.machineId)}&action=${encodeURIComponent(String(exercise.id))}`;

  return (
    <article className="exercise-card" data-testid={`exercise-card-${exercise.id}`}>
      <div className="exercise-head">
        <div>
          <div className="exercise-dual-badges">
            <span className="exercise-muscle-badge" data-testid="exercise-muscle-badge">
              <Icon as={LuTarget} /> {subMeta.category} · {subMeta.subMuscleLabel}
            </span>
            <span className="exercise-machine-badge" data-testid="exercise-machine-badge">
              <Dumbbell size={14} /> {gymMachine.machineName}
            </span>
          </div>
          <h2>{exercise.name}</h2>
          <p>{exercise.muscle_group} · {exercise.equipment} · {exercise.training_type}</p>
        </div>
        <span>{exercise.difficulty}</span>
      </div>

      <div className="exercise-meta">
        <span>{exercise.suggested_sets}</span>
        <span>{exercise.suggested_reps}</span>
        <span>{exercise.secondary_muscles}</span>
      </div>

      {aliases.length ? <p className="exercise-aliases" data-testid="exercise-aliases">也叫：{aliases.join(" / ")}</p> : null}

      {progression ? (
        <section className="exercise-progression" data-testid="exercise-progression" aria-label={progression.trackTitle}>
          <strong>{progression.trackTitle} · 第 {progression.level}/{progression.total} 级</strong>
          <p>达标标准：{progression.target}，达标后换下一级。</p>
          <p>
            <span>上一级：{progression.prev ?? "已是第一级"}</span>
            <span>下一级：{progression.next ?? "已是最高级"}</span>
          </p>
        </section>
      ) : null}

      <Link
        href={gymHref}
        className="exercise-goto-gym-link"
        data-testid={`exercise-goto-gym-${exercise.id}`}
      >
        <span>去训练馆「{gymMachine.machineName}」开练</span>
        <ArrowRight size={14} />
      </Link>

      {coachVideo ? (
        <div className="exercise-media">
          <CoachVideoPlayer
            video={coachVideo}
            cardUrl={hasRealExerciseMedia(cardUrl) ? cardUrl! : undefined}
            compact
          />
        </div>
      ) : hasRealExerciseMedia(cardUrl) ? (
        <div className="exercise-media">
          <ExerciseMedia url={cardUrl!} alt={`${exercise.name} 动作教学图`} />
          {reviewedCard !== undefined ? <span className="exercise-no-demo" data-testid="exercise-no-demo">本动作图解 · 暂无视频</span> : cardUrl!.startsWith(HOME_MOVE_MEDIA_DIR) ? <span className="exercise-no-demo" data-testid="exercise-no-demo">暂无演示</span> : null}
        </div>
      ) : (
        reviewedCard === "" ? <p data-testid="exercise-no-demo">暂无同器械示范视频，可查看下方动作步骤。</p> : <ExerciseGuide exercise={exercise} />
      )}

      <details className="exercise-detail-toggle" open={reviewedCard === "" || undefined}>
        <summary>动作步骤、常见错误与注意事项</summary>
        <div className="exercise-detail">
          <Detail label="动作步骤" value={exercise.steps} />
          <Detail label="常见错误" value={exercise.common_mistakes} />
          <Detail label="建议" value={exercise.tips} />
          <Detail label="适合人群" value={exercise.suitable_for} />
          <Detail label="注意事项" value={exercise.precautions} />
        </div>
      </details>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <strong>{label}</strong>
      <p>{value}</p>
    </div>
  );
}
