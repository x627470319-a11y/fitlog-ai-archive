"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import Link from "next/link";
import controls from "../food/mealControls.module.css";
import { ArrowUp, ChevronLeft, Plus, Search, X } from "lucide-react";
import { FoodRow } from "@/components/FoodRow";
import { useBackToClose } from "@/lib/client/sheetHistory";
import { FoodExtraNutrients } from "@/components/FoodExtraNutrients";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { buildFoodFallbackImageUrl } from "@/lib/shared/foodImage";
import { getFoodSourceInfo } from "@/lib/shared/foodSource";
import { round1 } from "@/lib/shared/number";
import type { FoodDataQualityLevel, FoodHealthLevel, FoodLibraryItem, MealAnalysisItem } from "@/lib/shared/types";
import { foodLibraryCategories } from "@/lib/shared/types";
import { isMealType, mealHref, readMealContext, readPendingFoods, resolveAccountId, writePendingFoods, type MealContext } from "@/lib/client/foodDraft";
import { recordDateError } from "@/lib/shared/limits";
import { useDialogFocus } from "@/lib/client/useDialogFocus";

const PAGE_SIZE = 30;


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
  const [accountId, setAccountId] = useState<number | null>(null);
  const [context, setContext] = useState<MealContext | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let alive = true;
    resolveAccountId().then(owner => {
      if (!alive) return;
      const previous = readMealContext(owner); const params = new URLSearchParams(location.search);
      const date = params.get("date"); const meal = params.get("meal");
      const next = { date: date && !recordDateError(date) ? date : previous.date, mealType: isMealType(meal) ? meal : previous.mealType };
      setContext(next); setAccountId(owner); setPendingCount(readPendingFoods(owner, next).length);
    }).catch(e => { if (alive) setError(e instanceof Error ? e.message : "账号读取失败"); });
    return () => { alive = false; };
  }, []);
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
  // Mobile #6: floating "back to top" once the list is two screens down.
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
    if (!accountId || !context) { setError("正在确认当前账号，请稍后再添加。"); return; }
    const currentFoods = readPendingFoods(accountId, context);
    writePendingFoods(accountId, context, [...currentFoods, pendingFood]);
    setPendingCount(currentFoods.length + 1);
    setNotice(`已加入「${sourceName}」${Math.round(pendingFood.estimated_weight_g)}g，可继续选择其他食物。`);
    setSelectedFood(null);
  }

  function undoLastAddition() {
    if (!accountId || !context) return;
    const remaining = readPendingFoods(accountId, context).slice(0, -1);
    writePendingFoods(accountId, context, remaining);
    setPendingCount(remaining.length);
    setNotice("已撤销上次添加。");
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="page-stack">
      {/* Mobile #6: in-app back (WeChat has no browser back button), compact header. */}
      <Link className="theme-back page-back-link" href={context ? mealHref("/food", context) : "/food"}>
        <ChevronLeft size={16} />
        饮食记录
      </Link>
      <PageHeader title="食物库" description="查看常见食物热量、营养和减脂期建议" />

      <section className="food-library-tools food-search-sticky">
        <div className="search-box">
          <Search size={16} />
          <input type="search" enterKeyHint="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索米饭、鸡胸…" aria-label="搜索食物" />
        </div>
        <div className="chip-scroller" role="group" aria-label="分类">
          {foodLibraryCategories.map((item) => (
            <button key={item} type="button" className="filter-chip" aria-pressed={category === item} onClick={() => setCategory(item)}>
              {item}
            </button>
          ))}
        </div>
      </section>
      <div className="filter-select-row">
        <select value={health} onChange={(event) => setHealth(event.target.value as FoodHealthLevel | "全部")} aria-label="健康标识">
          {healthFilters.map((item) => (
            <option key={item.value} value={item.value}>
              {item.value === "全部" ? "全部健康标识" : item.label}
            </option>
          ))}
        </select>
        <select value={quality} onChange={(event) => setQuality(event.target.value as FoodDataQualityLevel | "全部")} aria-label="数据可靠性">
          {qualityFilters.map((item) => (
            <option key={item.value} value={item.value}>
              {item.value === "全部" ? "全部可靠性" : item.label}
            </option>
          ))}
        </select>
      </div>
      <p className="food-count-line">共 {totalFoods} 项 · 已显示 {foods.length} 项{hasMore ? " · 下滑加载更多" : ""}</p>

      {error ? <ErrorBlock message={error} /> : null}
      {loading ? <LoadingBlock label="正在读取食物库..." /> : null}

      <section className="food-row-list food-library-rows">
        {!loading && visibleFoods.length ? (
          visibleFoods.map((food) => <FoodRow food={food} key={food.id} onAdd={addFoodToMeal} onOpen={setSelectedFood} />)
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

      <details className="panel food-data-note-fold">
        <summary>数据来源与颜色说明</summary>
        <div className="health-legend">
          <span><i className="health-dot green" />减脂友好</span>
          <span><i className="health-dot yellow" />适量吃</span>
          <span><i className="health-dot red" />减脂期少吃</span>
          <span><i className="quality-dot high" />数据较稳</span>
          <span><i className="quality-dot medium" />需称重/看包装</span>
          <span><i className="quality-dot low" />优先校准</span>
        </div>
        <p>基础食材按公开营养数据库和常见食物成分表整理，标注「USDA 数据库」的条目数据来源：USDA FoodData Central；家常菜、外卖和包装食品为估算均值。热量、蛋白、碳水、脂肪会受品牌、油量、熟重/生重影响，记录时仍建议手动修正。</p>
      </details>

      {pendingCount > 0 && context ? (
        <section className={controls.librarySelection} aria-label="食物库已选清单">
          <div className={controls.selectionCount}>
            <strong>已选 {pendingCount} 项</strong>
            <small>{context.date} · {context.mealType}</small>
          </div>
          <span className="sr-only" role="status">{notice}</span>
          {showTop ? (
            <button className="icon-button ghost" type="button" onClick={scrollToTop} aria-label="回到顶部">
              <ArrowUp size={16} />
            </button>
          ) : null}
          <button className="mini-action" type="button" onClick={undoLastAddition} aria-label="撤销上次添加">撤销</button>
          <Link className="button primary" href={mealHref("/food", context)}>完成并返回</Link>
        </section>
      ) : showTop ? (
        <button className="back-to-top" type="button" onClick={scrollToTop}>
          <ArrowUp size={16} /> 回到顶部
        </button>
      ) : null}

      {selectedFood ? (
        <FoodDetailModal food={selectedFood} onAdd={addFoodItemToMeal} onClose={() => setSelectedFood(null)} />
      ) : null}
    </div>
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
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, true);
  const [portionG, setPortionG] = useState(food.estimated_weight_g || food.default_weight_g || 100);
  const portionItem = buildMealItemFromFood(food, portionG);
  const sourceInfo = getFoodSourceInfo(food.source, food.category);
  useBackToClose(true, onClose);

  return (
    <div ref={dialogRef} className="detail-modal-overlay" role="dialog" aria-modal="true" aria-label={`${food.name} 详情`}>
      <button className="detail-modal-backdrop" type="button" onClick={onClose} aria-label="关闭食物详情" />
      <article className="food-detail-modal">
        <div className="food-detail-image">
          <img src={assetPath(food.image_url)} alt={`${food.name} 图示`} onError={(event) => useFallbackFoodImage(event, food)} />
          <button className="icon-button ghost" type="button" onClick={onClose} aria-label="关闭">
            <X size={16} />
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
              <Plus size={16} />
              加入本餐
            </button>
          </div>
        </div>
      </article>
    </div>
  );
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
