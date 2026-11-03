"use client";

import type { SyntheticEvent } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { assetPath } from "@/lib/shared/basePath";
import { buildFoodFallbackImageUrl } from "@/lib/shared/foodImage";
import type { FoodLibraryItem } from "@/lib/shared/types";

/**
 * Mobile #6/#26: one compact row per food (≈64px instead of 300–770px). Tapping the row opens
 * the detail sheet (portion, per-100g values, advice, data source); the 44px「+」adds the default
 * portion directly. Health/quality/source notes live in the detail sheet.
 */
export function FoodRow({
  food,
  onAdd,
  onOpen
}: {
  food: FoodLibraryItem;
  onAdd: (food: FoodLibraryItem) => void;
  onOpen: (food: FoodLibraryItem) => void;
}) {
  return (
    <article className="food-row">
      <button className="food-row-main" type="button" onClick={() => onOpen(food)} aria-label={`${food.name} 详情`}>
        <img src={assetPath(food.image_url)} alt="" loading="lazy" width={44} height={44} onError={(event) => fallback(event, food)} />
        <span className="food-row-text">
          <span className="food-row-title">
            <strong>{food.name}</strong>
            <span className={`health-badge ${food.health_level}`}>{food.health_label}</span>
          </span>
          <small title={`P ${r(food.protein)} · C ${r(food.carbs)} · F ${r(food.fat)}`}>
            {Math.round(food.estimated_weight_g || food.default_weight_g)}g · <b>{Math.round(food.calories)}</b> <span className="ds-nowrap">kcal · 蛋白 {r(food.protein)}g</span>
          </small>
        </span>
        <ChevronRight className="food-row-chevron" size={16} aria-hidden="true" />
      </button>
      <button className="food-row-add" type="button" onClick={() => onAdd(food)} aria-label={`加入${food.name}`}>
        <Plus size={20} />
      </button>
    </article>
  );
}

function r(value: number) {
  return Math.round(value * 10) / 10;
}

function fallback(event: SyntheticEvent<HTMLImageElement>, food: FoodLibraryItem) {
  const url = buildFoodFallbackImageUrl(food);
  if (!event.currentTarget.src.endsWith(url)) event.currentTarget.src = url;
}
