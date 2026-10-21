import type { FoodLibraryItem } from "@/lib/shared/types";

type ExtraNutrientSource = Pick<FoodLibraryItem, "fiber_per_100g" | "sugar_per_100g" | "sodium_mg_per_100g">;

export function hasExtraNutrients(food: Partial<ExtraNutrientSource>) {
  return [food.fiber_per_100g, food.sugar_per_100g, food.sodium_mg_per_100g].some((value) => typeof value === "number" && Number.isFinite(value));
}

function formatValue(value: number | null | undefined, factor: number, unit: string, digits = 1) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "暂无";
  const scaled = value * factor;
  const rounded = digits === 0 ? Math.round(scaled) : Math.round(scaled * 10) / 10;
  return `${rounded}${unit}`;
}

/** 膳食纤维 / 糖 / 钠：只在有数据的条目（目前是 USDA 扩展条目）显示 */
export function FoodExtraNutrients({ food, portionG, compact = false }: { food: Partial<ExtraNutrientSource>; portionG?: number; compact?: boolean }) {
  if (!hasExtraNutrients(food)) return null;
  const factor = portionG && portionG > 0 ? portionG / 100 : 1;
  const scopeLabel = portionG && portionG > 0 ? `本份 ${Math.round(portionG)}g` : "每 100g";

  if (compact) {
    return (
      <p className="food-extra-nutrients compact">
        每 100g：膳食纤维 {formatValue(food.fiber_per_100g, 1, "g")} · 糖 {formatValue(food.sugar_per_100g, 1, "g")} · 钠 {formatValue(food.sodium_mg_per_100g, 1, "mg", 0)}
      </p>
    );
  }

  return (
    <div className="food-extra-nutrients">
      <span className="food-extra-scope">{scopeLabel}</span>
      <div>
        <span>膳食纤维</span>
        <strong>{formatValue(food.fiber_per_100g, factor, "g")}</strong>
      </div>
      <div>
        <span>糖</span>
        <strong>{formatValue(food.sugar_per_100g, factor, "g")}</strong>
      </div>
      <div>
        <span>钠</span>
        <strong>{formatValue(food.sodium_mg_per_100g, factor, "mg", 0)}</strong>
      </div>
    </div>
  );
}
