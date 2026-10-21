import type { FoodHealthLevel } from "@/lib/shared/types";
import { apiPath } from "@/lib/shared/basePath";
import { buildFoodIconUrl, FOOD_ICONS_ENABLED } from "@/lib/shared/foodIcons";

type FoodImageInput = {
  id?: number;
  name: string;
  category: string;
  aliases?: string | null;
  health_level?: FoodHealthLevel | string;
};

const keywordRules: Array<[string[], string]> = [
  [["奶茶", "珍珠奶茶"], "bubbletea"],
  [["咖啡", "美式"], "coffee"],
  [["可乐", "汽水"], "soda"],
  [["啤酒"], "beer"],
  [["红酒"], "wine"],
  [["豆浆", "牛奶", "酸奶", "拿铁"], "milk"],
  [["米饭", "炒饭", "盖饭", "卤肉饭", "照烧鸡饭", "黄焖鸡米饭"], "rice"],
  [["粥"], "porridge"],
  [["面", "拉面", "乌冬", "荞麦", "米线", "米粉", "河粉", "螺蛳粉"], "noodles"],
  [["馒头", "花卷", "包", "贝果", "吐司", "法棍", "三明治"], "bread"],
  [["饺子", "馄饨", "云吞", "蒸饺"], "dumpling"],
  [["玉米"], "corn"],
  [["红薯", "紫薯", "土豆", "山药", "芋头"], "potato"],
  [["鸡蛋", "蛋白"], "omelette"],
  [["鸡胸", "鸡腿", "鸡翅", "鸡排", "鸡丁", "炸鸡"], "chicken"],
  [["牛排"], "steak"],
  [["牛", "羊"], "steak"],
  [["猪", "五花肉", "培根", "火腿", "午餐肉"], "pork"],
  [["三文鱼", "鳕鱼", "鲈鱼", "带鱼", "黄花鱼", "烤鱼", "水煮鱼", "酸菜鱼", "清蒸鱼"], "fish"],
  [["虾", "蟹", "鱿鱼", "扇贝"], "shrimp"],
  [["豆腐", "豆干", "豆皮", "腐竹"], "tofu"],
  [["西兰花"], "broccoli"],
  [["番茄", "西红柿"], "tomato"],
  [["蘑菇", "香菇", "金针菇", "杏鲍菇"], "mushroom"],
  [["生菜", "菠菜", "白菜", "黄瓜", "青椒", "芹菜", "芦笋", "冬瓜", "苦瓜", "蔬菜"], "salad"],
  [["苹果"], "apple"],
  [["香蕉"], "banana"],
  [["草莓"], "strawberry"],
  [["蓝莓"], "blueberry"],
  [["西瓜"], "watermelon"],
  [["橙", "橘", "柚"], "orange"],
  [["葡萄"], "grapes"],
  [["水果", "梨", "桃", "李子", "樱桃", "猕猴桃", "火龙果", "芒果", "菠萝"], "fruit"],
  [["花生", "瓜子", "杏仁", "腰果", "核桃"], "nuts"],
  [["油", "酱", "糖", "蜂蜜", "黄油", "奶油", "调味"], "sauce"],
  [["薯片"], "chips"],
  [["饼干"], "cookie"],
  [["巧克力"], "chocolate"],
  [["冰淇淋"], "icecream"],
  [["沙拉", "轻食"], "salad"],
  [["火锅", "麻辣烫", "冒菜"], "hotpot"],
  [["汉堡"], "burger"],
  [["薯条"], "fries"],
  [["披萨"], "pizza"],
  [["寿司"], "sushi"],
  [["汤", "关东煮"], "soup"]
];

/**
 * QA #17: used to point at loremflickr.com (returned HTTP 500 and is slow from mainland China).
 * Now always the local, cached illustration served by /api/food-library/image.
 */
export function buildFoodPhotoUrl(food: FoodImageInput) {
  return buildFoodFallbackImageUrl(food);
}

/** Old seeded rows may still store a loremflickr URL; treat it as "no photo". */
export function isRemotePlaceholderPhoto(url: string | null | undefined) {
  return Boolean(url && /(^|\/\/)([a-z0-9-]+\.)?loremflickr\.com\//i.test(url));
}

export function buildFoodFallbackImageUrl(food: FoodImageInput) {
  // 统一扁平图标（开关见 foodIcons.ts）；关闭后回到旧的 SVG 插画接口。
  if (FOOD_ICONS_ENABLED) return buildFoodIconUrl(food);
  const params = new URLSearchParams({
    name: food.name,
    category: food.category,
    level: normalizeHealthLevel(food.health_level)
  });
  return apiPath(`/food-library/image?${params.toString()}`);
}

export function foodImageKeyword(food: FoodImageInput) {
  const value = `${food.name} ${food.category}`.toLowerCase();
  for (const [terms, keyword] of keywordRules) {
    if (terms.some((term) => value.includes(term.toLowerCase()))) {
      return keyword;
    }
  }

  if (food.category === "主食") return "rice";
  if (food.category === "蛋奶豆肉") return "chicken";
  if (food.category === "蔬菜") return "broccoli";
  if (food.category === "水果") return "fruit";
  if (food.category === "油脂调味") return "sauce";
  if (food.category === "饮品零食") return "cookie";
  if (food.category === "家常外卖") return "noodles";
  return "food";
}

function normalizeHealthLevel(value: FoodImageInput["health_level"]) {
  if (value === "green" || value === "red") return value;
  return "yellow";
}
