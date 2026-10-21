import rules from "@/lib/shared/foodIconRules.json";

/**
 * 食物图标（风格①极简扁平）。
 * 开关：true = 所有食物统一显示扁平图标（旧照片文件仍保留在 public/food-media，未删除）；
 * 改成 false 即恢复为「库里存的图片 → /api/food-library/image 兜底」的旧逻辑。
 */
export const FOOD_ICONS_ENABLED = true;

export const FOOD_ICON_BASE = "/food-media/icons";

type IconRule = { slug: string; label: string; group: string; keywords: string[] };
type Keyword = { text: string; slug: string; group: string; order: number };

export type FoodIconMatch = { slug: string; label: string; matched: string | null; fallback: boolean };

const iconRules = rules.icons as IconRule[];
const categoryFallback = rules.categoryFallback as Record<string, string>;
const defaultFallback = rules.defaultFallback as string;
const labels = new Map(iconRules.map((rule) => [rule.slug, rule.label]));

/** 分类 → 优先的图标组（同长度、同位置命中时用来打破平局）。 */
const categoryGroups: Record<string, string[]> = {
  主食: ["staple"],
  蛋奶豆肉: ["protein", "nut"],
  蔬菜: ["veg"],
  水果: ["fruit"],
  油脂调味: ["condiment", "nut"],
  饮品零食: ["drink", "snack", "nut"],
  家常外卖: ["dish"]
};

const keywords: Keyword[] = iconRules.flatMap((rule, order) =>
  rule.keywords.map((text) => ({ text: text.toLowerCase(), slug: rule.slug, group: rule.group, order }))
);

const cache = new Map<string, FoodIconMatch>();

/** 去掉括号注释：「短粒米（日本米·生）」→ 主体「短粒米」+ 注释「日本米·生」。 */
function splitName(name: string) {
  const notes: string[] = [];
  const main = name
    .replace(/[（(]([^（）()]*)[）)]/g, (_, inner: string) => {
      notes.push(inner);
      return " ";
    })
    .trim();
  return { main, notes };
}

type Hit = { kw: Keyword; end: number; exact: boolean; affinity: number };

function findBest(text: string, category: string): Hit | null {
  const value = text.toLowerCase().trim();
  if (!value) return null;
  const preferred = categoryGroups[category] ?? [];
  const isDishCategory = category === "家常外卖";
  let best: Hit | null = null;
  let bestDish: Hit | null = null;
  for (const kw of keywords) {
    // 「炒」「菜」「烧」这类单字菜式词只在家常外卖里生效，避免把蔬菜/肉类误判成炒菜。
    if (kw.group === "dish" && kw.text.length === 1 && !isDishCategory) continue;
    const index = value.lastIndexOf(kw.text);
    if (index < 0) continue;
    const hit: Hit = {
      kw,
      end: index + kw.text.length,
      exact: value === kw.text,
      affinity: preferred.includes(kw.group) ? 1 : 0
    };
    if (better(hit, best)) best = hit;
    if (kw.group === "dish" && better(hit, bestDish)) bestDish = hit;
  }
  // 家常外卖：菜式词（面/饭/汤/火锅…）与食材词同样靠后时优先菜式；食材词完整等于菜名（如「番茄炒蛋」）时仍用食材。
  if (isDishCategory && bestDish && best && !best.exact && best.kw.group !== "dish" && bestDish.end >= best.end) return bestDish;
  return best;
}

/** 中文偏正结构「中心词在后」：结束位置最靠后者胜，其次关键词更长、分类更贴近、规则更靠后。 */
function better(a: Hit, b: Hit | null) {
  if (!b) return true;
  if (a.exact !== b.exact) return a.exact;
  if (a.end !== b.end) return a.end > b.end;
  if (a.kw.text.length !== b.kw.text.length) return a.kw.text.length > b.kw.text.length;
  if (a.affinity !== b.affinity) return a.affinity > b.affinity;
  return a.kw.order > b.kw.order;
}

export function resolveFoodIcon(food: { name: string; category: string; aliases?: string | null }): FoodIconMatch {
  const key = `${food.category}\u0001${food.name}\u0001${food.aliases ?? ""}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const { main, notes } = splitName(food.name);
  const aliasList = (food.aliases ?? "").split(/[,，、;；/|\s]+/).filter(Boolean);
  let hit = findBest(main, food.category);
  for (const alias of aliasList) {
    if (hit) break;
    hit = findBest(splitName(alias).main, food.category);
  }
  for (const note of notes) {
    if (hit) break;
    hit = findBest(note, food.category);
  }

  const slug = hit?.kw.slug ?? categoryFallback[food.category] ?? defaultFallback;
  const result: FoodIconMatch = { slug, label: labels.get(slug) ?? slug, matched: hit?.kw.text ?? null, fallback: !hit };
  cache.set(key, result);
  return result;
}

export function buildFoodIconUrl(food: { name: string; category: string; aliases?: string | null }) {
  return `${FOOD_ICON_BASE}/${resolveFoodIcon(food).slug}.svg`;
}

export function isFoodIconUrl(url: string | null | undefined) {
  return Boolean(url && url.includes(`${FOOD_ICON_BASE}/`));
}
