import { round1 } from "@/lib/shared/number";
import { foodLibraryCategories } from "@/lib/shared/types";
import type { FoodNutritionSource } from "@/lib/shared/types";
import type { FoodLibraryInput } from "@/lib/server/repository";

const sources: FoodNutritionSource[] = ["reference_food_database", "prepared_food_estimate", "packaged_average", "condiment_estimate", "builtin_estimate", "usda_fdc"];

export function normalizeFoodLibraryPayload(body: unknown): FoodLibraryInput {
  const row = body as Record<string, unknown>;
  const name = cleanText(row.name, 80);
  if (!name) {
    throw new Error("食物名称不能为空。");
  }

  const category = cleanText(row.category, 40);
  if (!foodLibraryCategories.filter((item) => item !== "全部").includes(category)) {
    throw new Error("食物分类无效。");
  }

  const source = cleanText(row.source, 80);
  if (!sources.includes(source as FoodNutritionSource)) {
    throw new Error("数据来源无效。");
  }

  const next = {
    name,
    category,
    aliases: cleanText(row.aliases, 240),
    image_url: cleanImageUrl(row.image_url),
    default_weight_g: cleanNumber(row.default_weight_g),
    calories_per_100g: cleanNumber(row.calories_per_100g),
    protein_per_100g: cleanNumber(row.protein_per_100g),
    carbs_per_100g: cleanNumber(row.carbs_per_100g),
    fat_per_100g: cleanNumber(row.fat_per_100g),
    source
  };

  if (next.default_weight_g <= 0) {
    throw new Error("默认份量必须大于 0。");
  }
  if (next.calories_per_100g > 930) {
    throw new Error("每 100g 热量超过合理上限。");
  }
  if (next.protein_per_100g > 90 || next.carbs_per_100g > 100 || next.fat_per_100g > 100) {
    throw new Error("每 100g 蛋白/碳水/脂肪超过合理上限。");
  }

  return next;
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanImageUrl(value: unknown) {
  const imageUrl = cleanText(value, 500);
  // 自动生成的插画 / 统一图标都不写回库里，只保存真正上传或指定的图片。
  return imageUrl.startsWith("/api/food-library/image") || imageUrl.includes("/food-media/icons/") ? "" : imageUrl;
}

function cleanNumber(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? round1(numeric) : 0;
}
