"use client";
import { HOME_MOVE_MEDIA_DIR, aliasesFor, getProgression } from "@/lib/shared/homeMoves";
import { Icon } from "@/components/ui/Icon";
import { Target as LuTarget } from "lucide-react";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { resolveCoachVideo } from "@/lib/shared/coachVideo";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, ChevronLeft, Dumbbell, Search } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { hasRealExerciseMedia } from "@/lib/shared/exerciseDemo";
import type { Exercise } from "@/lib/shared/types";
import { equipmentTypes, trainingTypes } from "@/lib/shared/types";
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
    if (trainingType) nextParams.set("training_type", trainingType);
    if (equipment) nextParams.set("equipment", equipment);
    if (debouncedQuery) nextParams.set("q", debouncedQuery);
    return nextParams.toString();
  }, [equipment, debouncedQuery, trainingType]);

  useEffect(() => {
    let active = true;
    setLoading(true);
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
  }, [params]);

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
      return true;
    });
  }, [exercises, muscleCat, subMuscleId, equipCat]);

  const subMuscleDefs = useMemo(() => {
    if (muscleCat === "all") return [];
    return GYM_SUB_MUSCLES[muscleCat] ?? [];
  }, [muscleCat]);

  return (
    <div className="page-stack">
      <Link className="theme-back page-back-link" href="/training">
        <ChevronLeft size={16} />
        训练记录
      </Link>
      <PageHeader title="动作库" description="先按目标肌群（及细分小肌群）筛选，再联动匹配器械" />

      <section className="food-library-tools food-search-sticky">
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

        {/* 细分小肌群联动条（当选中某一大肌群时自动弹出） */}
        {muscleCat !== "all" && subMuscleDefs.length > 0 ? (
          <div
            className="chip-scroller exercise-submuscle-scroller"
            role="group"
            aria-label="精细小肌群"
            data-testid="exercises-submuscle-tabs"
          >
            {subMuscleDefs.map((sub) => (
              <button
                key={sub.id}
                type="button"
                data-testid={`exercises-submuscle-tab-${sub.id}`}
                className="filter-chip is-submuscle"
                aria-pressed={subMuscleId === sub.id}
                onClick={() => {
                  setSubMuscleId(sub.id);
                  setVisible(PAGE_SIZE);
                }}
              >
                {sub.label}
              </button>
            ))}
          </div>
        ) : null}

        {/* 第二维：器械类型联动行 */}
        <div
          className="chip-scroller exercise-equip-scroller"
          role="group"
          aria-label="器械大类筛选"
          data-testid="exercises-equipment-tabs"
        >
          {EXERCISE_EQUIPMENT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              data-testid={`exercises-equip-tab-${cat.id}`}
              className="filter-chip is-equip-cat"
              aria-pressed={equipCat === cat.id}
              onClick={() => {
                setEquipCat(cat.id);
                setVisible(PAGE_SIZE);
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </section>

      <div className="filter-select-row">
        <select value={trainingType} onChange={(event) => setTrainingType(event.target.value)} aria-label="训练类型">
          <option value="">全部类型</option>
          {trainingTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
        <select value={equipment} onChange={(event) => setEquipment(event.target.value)} aria-label="具体器械">
          <option value="">全部具体器械</option>
          {equipmentTypes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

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
      ) : !loading ? (
        <p className="exercise-result-count" aria-live="polite" data-testid="exercises-result-count">
          找到 {filteredExercises.length} 个匹配动作
        </p>
      ) : null}

      {error ? <ErrorBlock message={error} /> : null}
      {loading ? <LoadingBlock label="正在读取动作库..." /> : null}

      <section className="exercise-grid">
        {!loading && filteredExercises.length
          ? filteredExercises.slice(0, visible).map((exercise) => <ExerciseCard key={exercise.id} exercise={exercise} />)
          : !loading && <p className="empty-text panel">没有匹配的动作</p>}
      </section>
      {!loading && filteredExercises.length > visible ? (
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
            cardUrl={hasRealExerciseMedia(exercise.demo_media_url) ? exercise.demo_media_url! : undefined}
            compact
          />
        </div>
      ) : hasRealExerciseMedia(exercise.demo_media_url) ? (
        <div className="exercise-media">
          <ExerciseMedia url={exercise.demo_media_url!} alt={`${exercise.name} 动作教学图`} />
          {exercise.demo_media_url!.startsWith(HOME_MOVE_MEDIA_DIR) ? <span className="exercise-no-demo" data-testid="exercise-no-demo">暂无演示</span> : null}
        </div>
      ) : (
        <ExerciseGuide exercise={exercise} />
      )}

      <details className="exercise-detail-toggle">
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
