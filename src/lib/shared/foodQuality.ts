import type { FoodDataQualityLevel, FoodNutritionSource } from "@/lib/shared/types";

export type FoodQualityInput = {
  category: string;
  source: FoodNutritionSource | string;
  admin_locked?: boolean;
  is_custom?: boolean;
  default_weight_g?: number;
  calories_per_100g?: number;
  fat_per_100g?: number;
};

export type FoodQualityInfo = {
  data_quality_level: FoodDataQualityLevel;
  data_quality_label: string;
  calibration_hint: string;
  should_prioritize_calibration: boolean;
};

export function evaluateFoodDataQuality(input: FoodQualityInput): FoodQualityInfo {
  const category = input.category.trim();
  const source = input.source.trim();
  const defaultWeight = cleanNumber(input.default_weight_g);
  const caloriesPer100g = cleanNumber(input.calories_per_100g);
  const fatPer100g = cleanNumber(input.fat_per_100g);
  const highImpactServing = defaultWeight >= 350 || caloriesPer100g >= 250 || fatPer100g >= 18;

  if (input.is_custom) {
    return qualityInfo("high", "自定义已校准", "这是后台新增的自定义条目，后续可按实际品牌或做法继续校准。", false);
  }

  if (input.admin_locked) {
    return qualityInfo("high", "管理员已校准", "管理员已手动修正过，重启或部署不会被内置数据覆盖。", false);
  }

  if (source === "usda_fdc" && category !== "家常外卖" && category !== "油脂调味") {
    if (highImpactServing) {
      return qualityInfo("medium", "高热量需称量", "USDA 实验室分析值较稳，但单位热量或脂肪较高，建议按实际克重记录。", false);
    }

    return qualityInfo("high", "基础数据较稳", "来自 USDA FoodData Central 实验室分析值，注意区分生重 / 熟重，主要修正实际重量。", false);
  }

  if (source === "reference_food_database") {
    if (highImpactServing) {
      return qualityInfo("medium", "高热量需称量", "基础营养值较稳，但单位热量或脂肪较高，建议按实际克重记录。", false);
    }

    return qualityInfo("high", "基础数据较稳", "基础食材参考常见营养数据库，记录时主要修正实际重量。", false);
  }

  if (source === "condiment_estimate" || category === "油脂调味") {
    return qualityInfo("medium", "小份量需称重", "油、糖、酱料热量集中，建议按克重或勺数校准。", highImpactServing);
  }

  if (source === "packaged_average") {
    return qualityInfo("medium", "包装优先", "不同品牌差异明显，建议按包装营养成分表校准。", highImpactServing);
  }

  if (source === "prepared_food_estimate" || category === "家常外卖") {
    return qualityInfo("low", "优先校准", "家常菜和外卖受油量、汤汁和份量影响大，建议优先按实际记录校准。", true);
  }

  return qualityInfo("low", "需要校准", "这是内置估算值，建议按实际称重或包装信息修正。", true);
}

function qualityInfo(data_quality_level: FoodDataQualityLevel, data_quality_label: string, calibration_hint: string, should_prioritize_calibration: boolean): FoodQualityInfo {
  return { data_quality_level, data_quality_label, calibration_hint, should_prioritize_calibration };
}

function cleanNumber(value: number | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}
