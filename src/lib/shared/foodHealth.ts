import type { FoodHealthLevel } from "@/lib/shared/types";

export type FoodHealthInput = {
  name: string;
  category?: string;
  estimated_weight_g?: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  calories_per_100g?: number;
  protein_per_100g?: number;
  carbs_per_100g?: number;
  fat_per_100g?: number;
};

export type FoodHealthInfo = {
  health_level: FoodHealthLevel;
  health_label: string;
  health_reason: string;
};

const RED_KEYWORDS = [
  "奶茶",
  "珍珠奶茶",
  "可乐",
  "含糖",
  "糖水",
  "果汁",
  "啤酒",
  "红酒",
  "油条",
  "手抓饼",
  "葱油饼",
  "薯片",
  "饼干",
  "蛋糕",
  "甜甜圈",
  "巧克力",
  "冰淇淋",
  "五花肉",
  "培根",
  "午餐肉",
  "火腿肠",
  "肥牛",
  "红烧肉",
  "回锅肉",
  "糖醋",
  "沙拉酱",
  "蛋黄酱",
  "辣椒油",
  "花生酱",
  "芝麻酱",
  "黄油",
  "奶油",
  "白砂糖",
  "炼乳",
  "油炸",
  "炸",
  "薯条",
  "披萨",
  "汉堡",
  "卤肉饭",
  "麻辣香锅",
  "麻辣锅",
  "螺蛳粉",
  "拌面",
  "肉夹馍"
];

const GREEN_KEYWORDS = [
  "鸡胸",
  "鸡蛋白",
  "蛋白",
  "虾",
  "鳕鱼",
  "鲈鱼",
  "金枪鱼",
  "瘦牛肉",
  "牛腱",
  "猪里脊",
  "瘦猪肉",
  "豆腐",
  "豆浆",
  "脱脂牛奶",
  "低脂牛奶",
  "希腊酸奶",
  "西兰花",
  "菠菜",
  "生菜",
  "黄瓜",
  "番茄",
  "芹菜",
  "蘑菇",
  "海带",
  "紫菜",
  "无糖",
  "美式咖啡"
];

const SLOW_CARB_KEYWORDS = ["燕麦", "红薯", "玉米", "糙米", "全麦", "藜麦", "杂粮"];
const YELLOW_FRUIT_KEYWORDS = ["香蕉", "芒果", "葡萄", "榴莲", "荔枝", "龙眼"];
const GREEN_FRUIT_KEYWORDS = ["苹果", "橙", "蓝莓", "草莓", "猕猴桃", "柚子", "梨"];

export function classifyFoodHealth(input: FoodHealthInput): FoodHealthInfo {
  const normalizedName = input.name.trim().toLowerCase();
  const category = input.category?.trim() ?? "";
  const caloriesPer100g = resolvePer100g(input.calories_per_100g, input.calories, input.estimated_weight_g);
  const proteinPer100g = resolvePer100g(input.protein_per_100g, input.protein, input.estimated_weight_g);
  const carbsPer100g = resolvePer100g(input.carbs_per_100g, input.carbs, input.estimated_weight_g);
  const fatPer100g = resolvePer100g(input.fat_per_100g, input.fat, input.estimated_weight_g);

  if (!normalizedName) {
    return healthInfo("yellow", "待判断", "补全食物名称和份量后再判断。");
  }

  if (includesAny(normalizedName, RED_KEYWORDS)) {
    return healthInfo("red", "减脂期少吃", "通常糖、油或热量较高，建议控制频率和份量。");
  }

  if (fatPer100g >= 18 || caloriesPer100g >= 360) {
    return healthInfo("red", "减脂期少吃", "单位热量或脂肪偏高，减脂期建议少量吃。");
  }

  if (category === "油脂调味") {
    if (fatPer100g >= 10 || carbsPer100g >= 30 || caloriesPer100g >= 250) {
      return healthInfo("red", "少量使用", "油脂、糖或酱料热量集中，建议按克重或勺数记录。");
    }
    return healthInfo("yellow", "适量调味", "热量不算高，但钠、糖或酱料用量仍建议控制。");
  }

  if (category === "饮品零食" && (carbsPer100g >= 10 || caloriesPer100g >= 80) && !normalizedName.includes("无糖")) {
    return healthInfo("red", "减脂期少吃", "饮品零食容易额外增加糖和热量，建议谨慎。");
  }

  if (includesAny(normalizedName, YELLOW_FRUIT_KEYWORDS)) {
    return healthInfo("yellow", "适量吃", "可以吃，但糖分和热量相对更集中，注意份量。");
  }

  if (category === "蔬菜" && caloriesPer100g <= 80 && fatPer100g <= 3) {
    return healthInfo("green", "减脂友好", "热量低、体积感强，适合减脂期优先选择。");
  }

  if (includesAny(normalizedName, GREEN_KEYWORDS)) {
    return healthInfo("green", "减脂友好", "蛋白质、纤维或低糖特征更明显，适合优先选择。");
  }

  if (category === "水果" && includesAny(normalizedName, GREEN_FRUIT_KEYWORDS)) {
    return healthInfo("green", "减脂友好", "水果整体热量不高，按份量吃更适合减脂期。");
  }

  if (proteinPer100g >= 15 && fatPer100g <= 10 && caloriesPer100g <= 220) {
    return healthInfo("green", "减脂友好", "蛋白质占比高，脂肪和热量相对可控。");
  }

  if (includesAny(normalizedName, SLOW_CARB_KEYWORDS)) {
    return healthInfo("yellow", "适量吃", "属于更稳妥的主食选择，仍要按目标热量控制份量。");
  }

  if (category === "主食" || carbsPer100g >= 18) {
    return healthInfo("yellow", "适量吃", "主要提供碳水，建议按训练量和当天目标控制份量。");
  }

  if (category === "蛋奶豆肉") {
    return healthInfo("yellow", "适量吃", "可以作为蛋白来源，注意烹调油脂和总热量。");
  }

  return healthInfo("yellow", "适量吃", "可以纳入饮食，关键是控制份量和当天总热量。");
}

function healthInfo(health_level: FoodHealthLevel, health_label: string, health_reason: string): FoodHealthInfo {
  return { health_level, health_label, health_reason };
}

function includesAny(value: string, keywords: string[]) {
  return keywords.some((keyword) => value.includes(keyword.toLowerCase()));
}

function resolvePer100g(per100g: number | undefined, total: number | undefined, weight: number | undefined) {
  if (typeof per100g === "number" && Number.isFinite(per100g)) {
    return Math.max(0, per100g);
  }

  if (typeof total === "number" && Number.isFinite(total) && typeof weight === "number" && Number.isFinite(weight) && weight > 0) {
    return Math.max(0, (total / weight) * 100);
  }

  return 0;
}
