import fs from "node:fs";

const seedPath = "src/lib/server/foodLibrarySeed.ts";
const source = fs.readFileSync(seedPath, "utf8");
const tuplePattern = /^\s*\["([^"]+)",\s*"([^"]+)",\s*([0-9.]+),\s*([0-9.]+),\s*([0-9.]+),\s*([0-9.]+),\s*([0-9.]+)/gm;
const rows = [];
let match;

while ((match = tuplePattern.exec(source))) {
  rows.push({
    name: match[1],
    category: match[2],
    defaultWeight: Number(match[3]),
    calories: Number(match[4]),
    protein: Number(match[5]),
    carbs: Number(match[6]),
    fat: Number(match[7])
  });
}

const requiredPackagedKeywords = [
  "酸奶",
  "奶酪",
  "蛋白粉",
  "罐头",
  "火腿肠",
  "午餐肉",
  "培根",
  "肉丸",
  "鱼丸",
  "虾滑",
  "奶茶",
  "饮料",
  "蛋白棒",
  "能量棒",
  "薯片",
  "饼干",
  "巧克力"
];
const errors = [];
const warnings = [];
const names = new Map();
const categoryCounts = new Map();
const macroMismatchAllowList = new Set(["啤酒", "红酒", "料酒"]);
const categoryMinimums = {
  主食: 90,
  蛋奶豆肉: 110,
  蔬菜: 85,
  水果: 55,
  油脂调味: 35,
  饮品零食: 70,
  家常外卖: 115
};
const requiredFoods = [
  "米饭",
  "鸡胸肉",
  "鸡蛋",
  "西兰花",
  "苹果",
  "食用油",
  "橄榄油",
  "芝麻油",
  "黄油",
  "沙拉酱",
  "蛋黄酱",
  "花生酱",
  "酱油",
  "生抽",
  "蚝油",
  "番茄酱",
  "白砂糖",
  "蜂蜜"
];

if (rows.length < 570) {
  errors.push(`食物库数量偏少：${rows.length} 项，目标至少 570 项。`);
}

for (const row of rows) {
  names.set(row.name, (names.get(row.name) ?? 0) + 1);
  categoryCounts.set(row.category, (categoryCounts.get(row.category) ?? 0) + 1);

  for (const [key, value] of Object.entries(row)) {
    if (key === "name" || key === "category") continue;
    if (!Number.isFinite(value) || value < 0) {
      errors.push(`${row.name} 的 ${key} 不是有效非负数字。`);
    }
  }

  if (row.defaultWeight <= 0) {
    errors.push(`${row.name} 默认份量必须大于 0。`);
  }

  if (row.calories > 930) {
    errors.push(`${row.name} 每 100g 热量异常偏高：${row.calories} kcal。`);
  }

  if (row.protein > 90 || row.carbs > 100 || row.fat > 100) {
    errors.push(`${row.name} 每 100g 宏量营养素异常：P ${row.protein}g / C ${row.carbs}g / F ${row.fat}g。`);
  }

  if (row.calories >= 35 && !macroMismatchAllowList.has(row.name)) {
    const macroCalories = row.protein * 4 + row.carbs * 4 + row.fat * 9;
    const diffRatio = Math.abs(macroCalories - row.calories) / row.calories;
    if (diffRatio > 0.35) {
      warnings.push(`${row.name} 热量和宏量营养素差异较大：标注 ${row.calories} kcal，按 P/C/F 约 ${Math.round(macroCalories)} kcal。`);
    }
  }
}

const packagedKeywordBlock = source.match(/const packagedKeywords = \[([\s\S]*?)\];/);
const inferredPackagedKeywords = new Set((packagedKeywordBlock?.[1].match(/"([^"]+)"/g) ?? []).map((value) => value.replaceAll('"', "")));
for (const keyword of requiredPackagedKeywords) {
  if (!inferredPackagedKeywords.has(keyword)) {
    errors.push(`品牌或包装差异明显的关键词未纳入 packaged_average 推断：${keyword}。`);
  }
}

for (const [name, count] of names) {
  if (count > 1) errors.push(`食物名称重复：${name} 出现 ${count} 次。`);
}

for (const name of requiredFoods) {
  if (!names.has(name)) errors.push(`高频基础食物缺失：${name}。`);
}

for (const [category, minimum] of Object.entries(categoryMinimums)) {
  const count = categoryCounts.get(category) ?? 0;
  if (count < minimum) {
    errors.push(`${category} 数量偏少：${count} 项，目标至少 ${minimum} 项。`);
  }
}

if (warnings.length) {
  console.warn(`Food library warnings (${warnings.length}):`);
  for (const warning of warnings.slice(0, 30)) console.warn(`- ${warning}`);
  if (warnings.length > 30) console.warn(`- 还有 ${warnings.length - 30} 条 warning 未显示。`);
}

if (errors.length) {
  console.error(`Food library check failed (${errors.length}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Food library check passed: ${rows.length} seed foods, ${warnings.length} warnings, categories ${JSON.stringify(Object.fromEntries(categoryCounts))}.`
);
