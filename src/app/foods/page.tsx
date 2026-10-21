"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { Apple, Info, Plus, Search, X } from "lucide-react";
import { FoodExtraNutrients } from "@/components/FoodExtraNutrients";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { buildFoodFallbackImageUrl } from "@/lib/shared/foodImage";
import { getFoodSourceInfo } from "@/lib/shared/foodSource";
import { round1 } from "@/lib/shared/number";
import type { FoodDataQualityLevel, FoodHealthLevel, FoodLibraryItem, MealAnalysisItem } from "@/lib/shared/types";
import { foodLibraryCategories } from "@/lib/shared/types";

const PAGE_SIZE = 30;
const pendingFoodsStorageKey = "fitlog_pending_foods";
const pendingFoodsNoticeStorageKey = "fitlog_pending_foods_notice";

const healthFilters: Array<{ value: FoodHealthLevel | "全部"; label: string }> = [
  { value: "全部", label: "全部" },
  { value: "green", label: "减脂友好" },
  { value: "yellow", label: "适量吃" },
  { value: "red", label: "减脂期少吃" }
];

const qualityFilters: Array<{ value: FoodDataQualityLevel | "全部"; label: string }> = [
  { value: "全部", label: "全部" },
  { value: "high", label: "数据较稳" },
  { value: "medium", label: "需按份量校准" },
  { value: "low", label: "优先校准" }
];

export default function FoodsPage() {
  const router = useRouter();
  const [foods, setFoods] = useState<FoodLibraryItem[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const [health, setHealth] = useState<FoodHealthLevel | "全部">("全部");
  const [quality, setQuality] = useState<FoodDataQualityLevel | "全部">("全部");
  const [selectedFood, setSelectedFood] = useState<FoodLibraryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalFoods, setTotalFoods] = useState(0);
  const [error, setError] = useState("");

  // QA #2: page the library (30 per page, infinite scroll) instead of rendering ~575 cards at once.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const params = useMemo(() => {
    const nextParams = new URLSearchParams({
      q: debouncedQuery,
      category,
      quality,
      health,
      limit: String(PAGE_SIZE)
    });
    return nextParams.toString();
  }, [category, quality, health, debouncedQuery]);

  const visibleFoods = foods;
  const hasMore = foods.length < totalFoods;

  const loadPage = useCallback(async (offset: number) => {
    const requestId = ++requestRef.current;
    if (offset === 0) {
      setLoading(true);
      setError("");
    } else {
      setLoadingMore(true);
    }
    try {
      const response = await fetch(apiPath(`/foods/library?${params}&offset=${offset}`));
      if (!response.ok) throw new Error("食物库加载失败");
      const data = await response.json();
      if (requestId !== requestRef.current) return;
      const nextFoods: FoodLibraryItem[] = data.foods ?? [];
      setFoods((current) => (offset === 0 ? nextFoods : [...current, ...nextFoods.filter((food) => !current.some((item) => item.id === food.id))]));
      setTotalFoods(Number.isFinite(data.total) ? data.total : offset + nextFoods.length);
    } catch (fetchError) {
      if (requestId === requestRef.current) setError(fetchError instanceof Error ? fetchError.message : "食物库加载失败");
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [params]);

  useEffect(() => {
    void loadPage(0);
  }, [loadPage]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || loading || loadingMore || !hasMore || error) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadPage(foods.length);
    }, { rootMargin: "600px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [foods.length, hasMore, loading, loadingMore, error, loadPage]);

  useEffect(() => {
    if (!selectedFood) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedFood]);

  function addFoodToMeal(food: FoodLibraryItem) {
    addFoodItemToMeal(buildMealItemFromFood(food), food.name);
  }

  function addFoodItemToMeal(pendingFood: MealAnalysisItem, sourceName = pendingFood.name) {
    const currentFoods = readPendingFoods();
    window.localStorage.setItem(pendingFoodsStorageKey, JSON.stringify([...currentFoods, pendingFood]));
    window.localStorage.setItem(pendingFoodsNoticeStorageKey, `已从食物库加入「${sourceName}」${Math.round(pendingFood.estimated_weight_g)}g，请确认后保存。`);
    router.push("/food?from=library");
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="食物库"
        description="查看常见食物热量、营养和减脂期建议"
        action={
          <div className="icon-button primary" aria-hidden="true">
            <Apple size={18} />
          </div>
        }
      />

      <section className="panel food-library-tools">
        <div className="search-box">
          <Search size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索米饭、鸡胸、奶茶..." />
        </div>

        <div className="form-grid three">
          <label>
            <span>分类</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {foodLibraryCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>健康标识</span>
            <select value={health} onChange={(event) => setHealth(event.target.value as FoodHealthLevel | "全部")}>
              {healthFilters.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>数据可靠性</span>
            <select value={quality} onChange={(event) => setQuality(event.target.value as FoodDataQualityLevel | "全部")}>
              {qualityFilters.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="health-legend">
          <span><i className="health-dot green" />减脂友好</span>
          <span><i className="health-dot yellow" />适量吃</span>
          <span><i className="health-dot red" />减脂期少吃</span>
          <span><i className="quality-dot high" />数据较稳</span>
          <span><i className="quality-dot medium" />需称重/看包装</span>
          <span><i className="quality-dot low" />优先校准</span>
        </div>

        <div className="food-data-note">
          <strong>共 {totalFoods} 项，已显示 {foods.length} 项{hasMore ? "，下滑加载更多" : ""}</strong>
          <p>基础食材按公开营养数据库和常见食物成分表整理，标注「USDA 数据库」的条目数据来源：USDA FoodData Central；家常菜、外卖和包装食品为估算均值。热量、蛋白、碳水、脂肪会受品牌、油量、熟重/生重影响，记录时仍建议手动修正。</p>
        </div>
      </section>

      {error ? <ErrorBlock message={error} /> : null}
      {loading ? <LoadingBlock label="正在读取食物库..." /> : null}

      <section className="food-library-grid">
        {!loading && visibleFoods.length ? (
          visibleFoods.map((food) => (
            <FoodLibraryCard food={food} key={food.id} onAdd={addFoodToMeal} onOpen={setSelectedFood} />
          ))
        ) : !loading ? (
          <p className="empty-text panel">没有匹配的食物</p>
        ) : null}
      </section>
      {!loading && hasMore ? (
        <div className="food-library-more" ref={sentinelRef}>
          <button className="button secondary" type="button" disabled={loadingMore} onClick={() => void loadPage(foods.length)}>
            {loadingMore ? "正在加载…" : `加载更多（还有 ${totalFoods - foods.length} 项）`}
          </button>
        </div>
      ) : null}

      {selectedFood ? (
        <FoodDetailModal food={selectedFood} onAdd={addFoodItemToMeal} onClose={() => setSelectedFood(null)} />
      ) : null}
    </div>
  );
}

function FoodLibraryCard({
  food,
  onAdd,
  onOpen
}: {
  food: FoodLibraryItem;
  onAdd: (food: FoodLibraryItem) => void;
  onOpen: (food: FoodLibraryItem) => void;
}) {
  const sourceInfo = getFoodSourceInfo(food.source, food.category);

  return (
    <article className="food-library-card">
      <div className="food-library-image">
        <img src={assetPath(food.image_url)} alt={`${food.name} 图示`} loading="lazy" onError={(event) => useFallbackFoodImage(event, food)} />
      </div>

      <div className="food-library-body">
        <div className="food-library-head">
          <div>
            <h2>{food.name}</h2>
            <p>{food.category} · 默认 {Math.round(food.default_weight_g)}g</p>
          </div>
          <HealthBadge level={food.health_level} label={food.health_label} />
        </div>

        <span className={`food-confidence-pill ${sourceInfo.confidenceTone}`}>{sourceInfo.confidenceLabel}</span>
        <span className={`food-quality-pill ${food.data_quality_level}`}>{food.data_quality_label}</span>

        <div className="food-nutrition-row">
          <span><b>{Math.round(food.calories)}</b>kcal/份</span>
          <span>P {round(food.protein)}g</span>
          <span>C {round(food.carbs)}g</span>
          <span>F {round(food.fat)}g</span>
        </div>

        <div className="food-per100-grid">
          <div>
            <span>每 100g</span>
            <strong>{Math.round(food.calories_per_100g)} kcal</strong>
          </div>
          <div>
            <span>蛋白</span>
            <strong>{round(food.protein_per_100g)}g</strong>
          </div>
          <div>
            <span>碳水</span>
            <strong>{round(food.carbs_per_100g)}g</strong>
          </div>
          <div>
            <span>脂肪</span>
            <strong>{round(food.fat_per_100g)}g</strong>
          </div>
        </div>
        <FoodExtraNutrients food={food} compact />

        <p className="food-health-copy">{food.health_reason}</p>
        <p className="food-source-note">
          <strong>{sourceInfo.label}</strong>
          {sourceInfo.note}
        </p>
        <p className={`food-quality-note ${food.data_quality_level}`}>{food.calibration_hint}</p>
        {food.aliases ? <p className="food-aliases">别名：{food.aliases}</p> : null}
        <div className="food-card-actions">
          <button className="button secondary" type="button" onClick={() => onOpen(food)}>
            <Info size={17} />
            详情
          </button>
          <button className="button primary" type="button" onClick={() => onAdd(food)}>
            <Plus size={17} />
            加入本餐
          </button>
        </div>
      </div>
    </article>
  );
}

function FoodDetailModal({
  food,
  onAdd,
  onClose
}: {
  food: FoodLibraryItem;
  onAdd: (item: MealAnalysisItem, sourceName?: string) => void;
  onClose: () => void;
}) {
  const [portionG, setPortionG] = useState(food.estimated_weight_g || food.default_weight_g || 100);
  const portionItem = buildMealItemFromFood(food, portionG);
  const sourceInfo = getFoodSourceInfo(food.source, food.category);

  return (
    <div className="detail-modal-overlay" role="dialog" aria-modal="true" aria-label={`${food.name} 详情`}>
      <button className="detail-modal-backdrop" type="button" onClick={onClose} aria-label="关闭食物详情" />
      <article className="food-detail-modal">
        <div className="food-detail-image">
          <img src={assetPath(food.image_url)} alt={`${food.name} 图示`} onError={(event) => useFallbackFoodImage(event, food)} />
          <button className="icon-button ghost" type="button" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="food-detail-body">
          <div className="food-library-head">
            <div>
              <h2>{food.name}</h2>
              <p>{food.category} · 默认份量 {Math.round(food.default_weight_g)}g，可按实际份量调整</p>
            </div>
            <HealthBadge level={food.health_level} label={food.health_label} />
          </div>

          <div className="portion-control">
            <label>
              <span>本次食用重量</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="10"
                value={portionG}
                onChange={(event) => setPortionG(cleanPositiveNumber(event.target.value, food.default_weight_g || 100))}
              />
            </label>
            <div className="portion-presets">
              {[50, 100, food.default_weight_g, 200].map((value, index) => (
                <button className="mini-action" type="button" key={`${value}-${index}`} onClick={() => setPortionG(round1(value))}>
                  {Math.round(value)}g
                </button>
              ))}
            </div>
          </div>

          <div className="detail-macro-grid">
            <div className="macro-calories">
              <span>本份热量</span>
              <strong>{Math.round(portionItem.calories)} kcal</strong>
            </div>
            <div>
              <span>蛋白质</span>
              <strong>{round(portionItem.protein)}g</strong>
            </div>
            <div>
              <span>碳水</span>
              <strong>{round(portionItem.carbs)}g</strong>
            </div>
            <div>
              <span>脂肪</span>
              <strong>{round(portionItem.fat)}g</strong>
            </div>
          </div>

          <div className="food-per100-grid">
            <div>
              <span>每 100g</span>
              <strong>{Math.round(food.calories_per_100g)} kcal</strong>
            </div>
            <div>
              <span>蛋白</span>
              <strong>{round(food.protein_per_100g)}g</strong>
            </div>
            <div>
              <span>碳水</span>
              <strong>{round(food.carbs_per_100g)}g</strong>
            </div>
            <div>
              <span>脂肪</span>
              <strong>{round(food.fat_per_100g)}g</strong>
            </div>
          </div>
          <FoodExtraNutrients food={food} portionG={portionG} />

          <div className={`food-advice-box ${food.health_level}`}>
            <strong>减脂建议</strong>
            <p>{food.health_reason}</p>
          </div>
          <div className="food-source-note detail">
            <strong>{sourceInfo.label}</strong>
            <span className={`food-confidence-pill ${sourceInfo.confidenceTone}`}>{sourceInfo.confidenceLabel}</span>
            <p>{sourceInfo.note}</p>
          </div>
          <div className={`food-quality-note detail ${food.data_quality_level}`}>
            <strong>{food.data_quality_label}</strong>
            <p>{food.calibration_hint}</p>
          </div>
          {food.aliases ? <p className="food-aliases">别名：{food.aliases}</p> : null}

          <div className="food-card-actions sticky">
            <button className="button secondary" type="button" onClick={onClose}>
              关闭
            </button>
            <button className="button primary" type="button" onClick={() => onAdd(portionItem, food.name)}>
              <Plus size={17} />
              加入本餐
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}

function readPendingFoods(): MealAnalysisItem[] {
  try {
    const raw = window.localStorage.getItem(pendingFoodsStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMealAnalysisItem);
  } catch {
    return [];
  }
}

function isMealAnalysisItem(value: unknown): value is MealAnalysisItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<MealAnalysisItem>;
  return typeof item.name === "string" && ["estimated_weight_g", "calories", "protein", "carbs", "fat"].every((key) => typeof item[key as keyof MealAnalysisItem] === "number");
}

function useFallbackFoodImage(event: SyntheticEvent<HTMLImageElement>, food: FoodLibraryItem) {
  const fallback = buildFoodFallbackImageUrl(food);
  if (!event.currentTarget.src.endsWith(fallback)) {
    event.currentTarget.src = fallback;
  }
}

function HealthBadge({ level, label }: { level: FoodHealthLevel; label: string }) {
  return <span className={`health-badge ${level}`}>{label}</span>;
}

function buildMealItemFromFood(food: FoodLibraryItem, grams = food.estimated_weight_g || food.default_weight_g || 100): MealAnalysisItem {
  const weight = Math.max(0, round1(grams));
  const factor = weight / 100;
  return {
    name: food.name,
    estimated_weight_g: weight,
    calories: round1(food.calories_per_100g * factor),
    protein: round1(food.protein_per_100g * factor),
    carbs: round1(food.carbs_per_100g * factor),
    fat: round1(food.fat_per_100g * factor)
  };
}

function cleanPositiveNumber(value: string, fallback: number) {
  const nextValue = Number(value);
  return Number.isFinite(nextValue) && nextValue >= 0 ? round1(nextValue) : fallback;
}

function round(value: number) {
  return Number.isInteger(value) ? value : value.toFixed(1);
}
