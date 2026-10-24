"use client";

import { ExerciseMedia } from "@/components/ExerciseMedia";
import { CoachVideoPlayer } from "@/components/CoachVideoPlayer";
import { resolveCoachVideo } from "@/lib/shared/coachVideo";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUp, ChevronLeft, Search } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import { hasRealExerciseMedia } from "@/lib/shared/exerciseDemo";
import type { Exercise } from "@/lib/shared/types";
import { equipmentTypes, muscleGroups, trainingTypes } from "@/lib/shared/types";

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
  const [muscle, setMuscle] = useState("");
  const [trainingType, setTrainingType] = useState("");
  const [equipment, setEquipment] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // QA #28: show 12 at a time (page was 33k px tall on phones); details are folded per card.
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  // Mobile #7: "回到顶部" once the list is two screens down.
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
    if (muscle) nextParams.set("muscle_group", muscle);
    if (trainingType) nextParams.set("training_type", trainingType);
    if (equipment) nextParams.set("equipment", equipment);
    if (debouncedQuery) nextParams.set("q", debouncedQuery);
    return nextParams.toString();
  }, [equipment, muscle, debouncedQuery, trainingType]);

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

  return (
    <div className="page-stack">
      {/* Mobile #7: back link, sticky search + muscle chips, other filters scroll away, tips folded. */}
      <Link className="theme-back page-back-link" href="/training">
        <ChevronLeft size={18} />
        训练记录
      </Link>
      <PageHeader title="动作库" description="按部位、类型和器械筛选常用动作" />

      <section className="food-library-tools food-search-sticky">
        <div className="search-box">
          <Search size={18} />
          <input type="search" enterKeyHint="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索动作、肌群或提示" aria-label="搜索动作" />
        </div>
        <div className="chip-scroller" role="group" aria-label="肌肉群">
          {["", ...muscleGroups].map((group) => (
            <button key={group || "all"} type="button" className="filter-chip" aria-pressed={muscle === group} onClick={() => setMuscle(group)}>
              {group || "全部"}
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
        <select value={equipment} onChange={(event) => setEquipment(event.target.value)} aria-label="器械">
          <option value="">全部器械</option>
          {equipmentTypes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {/* QA2 #14: the method cards are browsing tips, not results — hide them while searching or filtering. */}
      {!query.trim() && !muscle && !trainingType && !equipment ? (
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
        <p className="exercise-result-count" aria-live="polite">找到 {exercises.length} 个动作</p>
      ) : null}

      {error ? <ErrorBlock message={error} /> : null}
      {loading ? <LoadingBlock label="正在读取动作库..." /> : null}

      <section className="exercise-grid">
        {!loading && exercises.length
          ? exercises.slice(0, visible).map((exercise) => <ExerciseCard key={exercise.id} exercise={exercise} />)
          : !loading && <p className="empty-text panel">没有匹配的动作</p>}
      </section>
      {!loading && exercises.length > visible ? (
        <div className="food-library-more">
          <button className="button secondary" type="button" onClick={() => setVisible((value) => value + PAGE_SIZE)}>
            显示更多（还有 {exercises.length - visible} 个动作）
          </button>
        </div>
      ) : null}
      {showTop ? (
        <button className="back-to-top" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <ArrowUp size={18} />
          回到顶部
        </button>
      ) : null}
    </div>
  );
}

function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const coachVideo = resolveCoachVideo(exercise.name, exercise.demo_media_url);
  return (
    <article className="exercise-card">
      <div className="exercise-head">
        <div>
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
