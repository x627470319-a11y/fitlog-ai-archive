import type { FoodNutritionSource } from "@/lib/shared/types";

export type FoodSourceInfo = {
  label: string;
  confidenceLabel: string;
  confidenceTone: "high" | "medium" | "low";
  note: string;
};

export function getFoodSourceInfo(source: FoodNutritionSource | string, category?: string): FoodSourceInfo {
  if (source === "reference_food_database") {
    return {
      label: "数据库参考",
      confidenceLabel: "参考可信度较高",
      confidenceTone: "high",
      note: "按常见食物成分表和公开营养数据库的每 100g 参考值整理，仍建议按实际重量修正。"
    };
  }

  if (source === "usda_fdc") {
    return {
      label: "USDA 数据库",
      confidenceLabel: category === "家常外卖" ? "美式做法，仅供参考" : "实验室分析值",
      confidenceTone: category === "家常外卖" ? "low" : "high",
      note: "数据来源：USDA FoodData Central（美国农业部，CC0 公共领域）。每 100g 分析值，注意名称里的生 / 熟状态。"
    };
  }

  if (source === "prepared_food_estimate" || category === "家常外卖") {
    return {
      label: "菜品估算",
      confidenceLabel: "受做法影响大",
      confidenceTone: "low",
      note: "受油量、汤汁、酱料和商家份量影响较大，只适合做记录参考。"
    };
  }

  if (source === "packaged_average") {
    return {
      label: "包装均值",
      confidenceLabel: "以包装为准",
      confidenceTone: "medium",
      note: "按常见品牌或包装食品均值估算，实际应优先看包装营养成分表。"
    };
  }

  if (source === "condiment_estimate" || category === "油脂调味") {
    return {
      label: "油脂调味估算",
      confidenceLabel: "小份量更关键",
      confidenceTone: "medium",
      note: "按常见油脂、酱料和调味品的每 100g 估算，记录时建议按勺数或克重修正。"
    };
  }

  return {
    label: "内置估算",
    confidenceLabel: "需要手动校准",
    confidenceTone: "low",
    note: "用于快速记录的内置估算值，热量和营养素都建议按实际称重或包装修正。"
  };
}
