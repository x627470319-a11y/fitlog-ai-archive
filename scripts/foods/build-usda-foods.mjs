#!/usr/bin/env node
// 从 USDA FoodData Central（SR Legacy + Foundation Foods，CC0 公共领域）生成燃记食物库扩充数据。
// 用法：
//   node scripts/foods/build-usda-foods.mjs --sr <SR Legacy CSV 目录> --ff <Foundation CSV 目录> \
//     [--out src/lib/server/data/usdaFoods.json] [--report <报告 CSV 路径>]
// 数据来源：https://fdc.nal.usda.gov/download-datasets （CC0 1.0，见 https://fdc.nal.usda.gov/api-guide Licensing）
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, index, list) => {
    if (value.startsWith("--")) pairs.push([value.slice(2), list[index + 1]]);
    return pairs;
  }, [])
);
if (!args.sr || !args.ff) {
  console.error("需要 --sr 和 --ff 两个 CSV 目录");
  process.exit(1);
}
const outPath = args.out ?? "src/lib/server/data/usdaFoods.json";
const rulesPath = new URL("./usda-rules.txt", import.meta.url);
const seedPath = "src/lib/server/foodLibrarySeed.ts";

const CATEGORY = { 主: "主食", 肉: "蛋奶豆肉", 菜: "蔬菜", 果: "水果", 油: "油脂调味", 饮: "饮品零食", 家: "家常外卖" };
const NUTRIENTS = { 1008: "kcal", 2047: "kcalA", 2048: "kcalB", 1003: "protein", 1004: "fat", 1005: "carbs", 1050: "carbsB", 1079: "fiber", 2000: "sugar", 1063: "sugarB", 1093: "sodium" };
const EXCLUDE_CATEGORIES = new Set(["Baby Foods", "Fast Foods", "American Indian/Alaska Native Foods", "Meals, Entrees, and Side Dishes"]);
const GLOBAL_EXCLUDE = /\b(baby food|infant|toddler)\b|^Babyfood|Alaska Native|Navajo|Hopi|Apache|Shoshone|Northern Plains Indians|Southwest/i;

// ---------- CSV ----------
function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
async function readCsv(file, onRow) {
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  let header = null;
  for await (const line of rl) {
    if (!line) continue;
    const cells = parseCsvLine(line);
    if (!header) { header = cells; continue; }
    const row = {};
    header.forEach((key, index) => { row[key] = cells[index]; });
    onRow(row);
  }
}

async function loadDataset(dir, dataset) {
  const categories = {};
  await readCsv(path.join(dir, "food_category.csv"), (row) => { categories[row.id] = row.description; });
  const foods = new Map();
  await readCsv(path.join(dir, "food.csv"), (row) => {
    if (dataset === "ff" && row.data_type !== "foundation_food") return;
    foods.set(row.fdc_id, { fdcId: Number(row.fdc_id), dataset, description: row.description.trim(), usdaCategory: categories[row.food_category_id] ?? "", n: {} });
  });
  await readCsv(path.join(dir, "food_nutrient.csv"), (row) => {
    const food = foods.get(row.fdc_id);
    const key = NUTRIENTS[row.nutrient_id];
    if (food && key && row.amount !== "") food.n[key] = Number(row.amount);
  });
  return [...foods.values()];
}

// ---------- 规则 ----------
function loadRules() {
  return fs.readFileSync(rulesPath, "utf8").split("\n").map((line, index) => ({ line, lineNo: index + 1 }))
    .filter(({ line }) => line.trim() && !line.trim().startsWith("#"))
    .map(({ line, lineNo }) => {
      const [pattern, zh, cat, weight, aliases, kind, exclude, prefer] = line.split(/ \|(?= |$)/).map((part) => (part ?? "").trim());
      const k = kind || "one";
      if (k !== "skip" && (!zh || !CATEGORY[cat] || !Number(weight))) throw new Error(`规则第 ${lineNo} 行格式错误：${line}`);
      return {
        lineNo, pattern: new RegExp(pattern, "i"), zh: toFullWidth(zh ?? ""), category: CATEGORY[cat], weight: Number(weight),
        aliases: (aliases ?? "").split(",").map((s) => toFullWidth(s.trim())).filter(Boolean), kind: k,
        exclude: exclude ? new RegExp(exclude, "i") : null, prefer: prefer ? new RegExp(prefer, "i") : null, hits: 0
      };
    });
}
function toFullWidth(text) { return text.replace(/\(/g, "（").replace(/\)/g, "）"); }

// ---------- 状态（生/熟）----------
function cookMethod(d) {
  if (/\b(roasted|broiled|grilled|baked|pan-broiled)\b/.test(d)) return "烤";
  if (/\b(braised|stewed|simmered)\b/.test(d)) return "炖";
  if (/\bpan-fried|pan-browned|sauteed|stir-fried\b/.test(d)) return "煎";
  if (/\bfried\b/.test(d)) return "炸";
  if (/\b(boiled|steamed|poached|blanched|microwaved|cooked|prepared)\b/.test(d)) return "煮";
  return null;
}
function detectState(description, kind) {
  const d = description.toLowerCase();
  const method = cookMethod(d);
  const raw = /\b(raw|uncooked|unprepared|as purchased)\b/.test(d) || (kind === "grain" && /\bdry\b/.test(d));
  if (method && !/\bunprepared\b/.test(d)) {
    if (kind === "meat" || kind === "fish") return method === "炸" ? null : { key: "cooked", label: "熟" };
    if (kind === "veg") return method === "煮" || method === "炖" ? { key: "cooked", label: "水煮" } : null;
    if (kind === "veg2") return method === "烤" ? { key: "baked", label: "烤" } : method === "煮" ? { key: "cooked", label: "水煮" } : null;
    if (kind === "grain") return { key: "cooked", label: "熟" };
    return { key: "any", label: "" };
  }
  if (raw) return kind === "one" ? { key: "any", label: "" } : { key: "raw", label: "生" };
  return kind === "one" ? { key: "any", label: "" } : null;
}
function withState(name, label) {
  if (!label) return name;
  if (name.endsWith("）")) return `${name.slice(0, -1)}·${label}）`;
  return `${name}（${label}）`;
}

// ---------- 打分 ----------
function score(food, rule) {
  const d = food.description;
  let s = 0;
  if (/\bwith (added )?salt\b/i.test(d)) s -= 5;
  if (/without (added )?salt/i.test(d)) s += 1;
  if (/\bfrozen\b/i.test(d)) s -= 2;
  if (/\bcanned\b/i.test(d) && !rule.pattern.source.toLowerCase().includes("canned")) s -= 3;
  if (/imitation|added solution|enhanced/i.test(d)) s -= 4;
  if (/all grades/i.test(d)) s += 2; else if (/\bchoice\b/i.test(d)) s += 1; else if (/\bselect\b/i.test(d)) s += 0.5; else if (/\bprime\b/i.test(d)) s -= 1;
  if (/trimmed to 0"/i.test(d)) s += 1.5; else if (/trimmed to 1\/8"/i.test(d)) s += 1;
  if (/separable lean only/i.test(d)) s += 0.5;
  if (/\b(roasted|broiled|grilled)\b/i.test(d)) s += 1; else if (/\b(braised|stewed)\b/i.test(d)) s += 0.8; else if (/\bboiled\b/i.test(d)) s += 0.5;
  if (/boneless/i.test(d)) s += 0.2;
  if (food.dataset === "sr") s += 0.3;
  if (food.n.fiber !== undefined) s += 0.2;
  if (food.n.sugar !== undefined || food.n.sugarB !== undefined) s += 0.2;
  if (rule.prefer?.test(d)) s += 2;
  s -= d.length / 400;
  return s;
}

function nutrition(food, category) {
  const n = food.n;
  const protein = n.protein;
  const fat = n.fat;
  let carbs = n.carbs ?? n.carbsB;
  if (protein === undefined || fat === undefined) return null;
  if (carbs === undefined) {
    if (category !== "蛋奶豆肉") return null;
    carbs = 0;
  }
  const atwater = protein * 4 + Math.max(0, carbs) * 4 + fat * 9;
  const kcal = n.kcal ?? n.kcalA ?? n.kcalB ?? atwater;
  const round1 = (v) => Math.round(v * 10) / 10;
  return {
    calories_per_100g: round1(kcal),
    protein_per_100g: round1(protein),
    carbs_per_100g: round1(Math.max(0, carbs)),
    fat_per_100g: round1(fat),
    fiber_per_100g: n.fiber === undefined ? null : round1(n.fiber),
    sugar_per_100g: (n.sugar ?? n.sugarB) === undefined ? null : round1(n.sugar ?? n.sugarB),
    sodium_mg_per_100g: n.sodium === undefined ? null : Math.round(n.sodium),
    kcalCheck: atwater > 0 ? kcal / atwater : 1
  };
}

// ---------- 现有食物库 ----------
function loadExistingNames() {
  const source = fs.readFileSync(seedPath, "utf8");
  const names = new Set();
  const tuple = /^\s*\["([^"]+)",\s*"[^"]+",\s*[0-9.]+,\s*[0-9.]+,\s*[0-9.]+,\s*[0-9.]+,\s*[0-9.]+(?:,\s*"([^"]*)")?/gm;
  let match;
  let count = 0;
  while ((match = tuple.exec(source))) {
    count++;
    names.add(normalize(match[1]));
    for (const alias of (match[2] ?? "").split(",")) if (alias.trim()) names.add(normalize(alias));
  }
  return { names, count };
}
function normalize(text) { return text.toLowerCase().replace(/\s+/g, "").replace(/[（）()]/g, ""); }

// ---------- 主流程 ----------
const rules = loadRules();
const existing = loadExistingNames();
const datasets = [...(await loadDataset(args.sr, "sr")), ...(await loadDataset(args.ff, "ff"))];
const groups = new Map();
const unmatched = [];
for (const food of datasets) {
  if (EXCLUDE_CATEGORIES.has(food.usdaCategory) || GLOBAL_EXCLUDE.test(food.description)) continue;
  const rule = rules.find((r) => r.pattern.test(food.description));
  if (!rule) { unmatched.push(food); continue; }
  rule.hits++;
  if (rule.kind === "skip" || rule.exclude?.test(food.description)) continue;
  const state = detectState(food.description, rule.kind);
  if (!state) continue;
  const nut = nutrition(food, rule.category);
  if (!nut) continue;
  const key = `${rule.lineNo}|${state.key}`;
  const candidate = { food, rule, state, nut, score: score(food, rule) };
  const current = groups.get(key);
  if (!current || candidate.score > current.score) groups.set(key, candidate);
}

const output = [];
const skippedDuplicate = [];
const usedNames = new Set();
const warnings = [];
for (const candidate of [...groups.values()].sort((a, b) => a.rule.lineNo - b.rule.lineNo || a.state.key.localeCompare(b.state.key))) {
  const { food, rule, state, nut } = candidate;
  // 规则里标了「美式」的条目是现有食物的 USDA 版本：现有条目优先，基础名已存在就直接跳过
  const rawName = withState(rule.zh, state.label);
  const name = rawName.replace(/（美式中餐）|（美式）/g, "").replace(/（美式·/g, "（");
  const baseName = name.replace(/（[^（）]*）$/, "");
  if (name !== rawName && existing.names.has(normalize(baseName))) { skippedDuplicate.push({ name: rawName, reason: "现有食物已覆盖（现有优先）", en: food.description }); continue; }
  const normalized = normalize(name);
  if (existing.names.has(normalized)) { skippedDuplicate.push({ name, reason: "与现有食物同名或同别名", en: food.description }); continue; }
  if (usedNames.has(normalized)) { skippedDuplicate.push({ name, reason: "USDA 内部重名", en: food.description }); continue; }
  usedNames.add(normalized);
  const aliases = rule.aliases.filter((alias) => !existing.names.has(normalize(alias)) && normalize(alias) !== normalized);
  if (!/alcoholic/i.test(food.description) && (nut.kcalCheck < 0.7 || nut.kcalCheck > 1.35)) warnings.push(`${name} 热量与三大营养素差异较大 (${nut.kcalCheck.toFixed(2)})：${food.description}`);
  const { kcalCheck, ...values } = nut;
  output.push({
    name,
    category: rule.category,
    aliases: aliases.join(","),
    default_weight_g: rule.weight,
    ...values,
    source_ref: `fdc:${food.fdcId}`,
    en: food.description
  });
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify({
  source: "USDA FoodData Central (SR Legacy 2018-04 + Foundation Foods 2026-04)",
  license: "CC0 1.0 Universal (public domain) — https://fdc.nal.usda.gov/api-guide",
  generated_by: "scripts/foods/build-usda-foods.mjs",
  count: output.length,
  foods: output
}, null, 0).replace(/\},\{/g, "},\n{")}\n`);

const byCategory = output.reduce((acc, item) => ({ ...acc, [item.category]: (acc[item.category] ?? 0) + 1 }), {});
console.log(`现有种子：${existing.count} 条；USDA 候选：${datasets.length} 条；未匹配：${unmatched.length}`);
console.log(`输出：${output.length} 条 → ${outPath}`);
console.log("按分类：", byCategory);
console.log(`因重名跳过：${skippedDuplicate.length}`);
const deadRules = rules.filter((r) => r.kind !== "skip" && r.hits === 0);
console.log(`未命中的规则：${deadRules.length}`);
if (args.report) {
  fs.writeFileSync(args.report, [
    "## dead rules", ...deadRules.map((r) => `L${r.lineNo} ${r.zh} ${r.pattern.source}`),
    "## duplicates skipped", ...skippedDuplicate.map((d) => `${d.name}\t${d.reason}\t${d.en}`),
    "## kcal warnings", ...warnings,
    "## output", ...output.map((o) => `${o.name}\t${o.category}\t${o.calories_per_100g}\t${o.protein_per_100g}\t${o.carbs_per_100g}\t${o.fat_per_100g}\t${o.en}`)
  ].join("\n"));
  console.log(`报告：${args.report}`);
}
