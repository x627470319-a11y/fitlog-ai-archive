/**
 * 燃记教练 饮食计划 / 减脂计划 — nutrition content, only from the coach's own whiteboards and talks
 * (macro table 目录#100 is primary; adjustment rules #100/#001/#014/#095; sample day #001; carb taper #089).
 * Doubtful (存疑) claims, supplements and personal-case numbers are intentionally left out.
 * The coach gives grams per kg only; any kcal shown is a 燃记 conversion (4/4/9) and labelled as such.
 */
export type Range = [number, number];
export type MacroBand = { key: string; label: string; minSessions: number; maxSessions: number; carbs: { easyGain: Range; easyLean: Range }; protein: Range; fat: Range };

/** 目录#100 白板「增肌减脂饮食（下）」— g per kg body weight. */
export const MACRO_TABLE: MacroBand[] = [
  { key: "1-2", label: "每周练 1–2 次（约 2–3 小时）", minSessions: 0, maxSessions: 2, carbs: { easyGain: [2.5, 2.5], easyLean: [3, 3] }, protein: [1.2, 1.5], fat: [0.4, 0.6] },
  { key: "3-4", label: "每周练 3–4 次（约 4–6 小时）", minSessions: 3, maxSessions: 4, carbs: { easyGain: [3, 3], easyLean: [4, 4] }, protein: [1.4, 1.6], fat: [0.5, 0.6] },
  { key: "5-6", label: "每周练 5–6 次（约 7–10 小时）", minSessions: 5, maxSessions: 7, carbs: { easyGain: [5, 5], easyLean: [5, 5.5] }, protein: [1.6, 2.0], fat: [0.5, 0.7] }
];
export type BodyType = "easyGain" | "easyLean";
export const BODY_TYPE_LABELS: Record<BodyType, string> = { easyGain: "易胖", easyLean: "易瘦" };

export const bandForSessions = (sessions: number) => MACRO_TABLE.find((b) => sessions >= b.minSessions && sessions <= b.maxSessions) ?? MACRO_TABLE[1];

const round = (v: number) => Math.round(v);
const mid = (r: Range) => (r[0] + r[1]) / 2;
export const gramsLabel = (r: Range, kg: number) => (r[0] === r[1] ? `${round(r[0] * kg)} g` : `${round(r[0] * kg)}–${round(r[1] * kg)} g`);
export const perKgLabel = (r: Range) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);

export type MacroTarget = { carbs: Range; protein: Range; fat: Range };
/** What 「设为我的饮食目标」 writes: protein = middle of the range; kcal is a 燃记 4/4/9 conversion of the range middles. */
export function dietTargets(t: MacroTarget, kg: number) {
  const carbs = mid(t.carbs) * kg, protein = mid(t.protein) * kg, fat = mid(t.fat) * kg;
  return { target_protein: round(protein), target_calories: round((carbs * 4 + protein * 4 + fat * 9) / 10) * 10 };
}

export const ADJUSTMENT_RULES = [
  "调整只看三样：每天早上的空腹体重、每 7 天一次的体型对比照（正面站姿或造型）、训练和精神状态。",
  "先照起始量固定吃 7–10 天再判断，不要只吃两天就下结论；体重变了就按新体重重算。",
  "减脂时每周体重下降约 1% 可以接受。掉得太快多半是水分，要加一点碳水；掉得太慢就减一点碳水。增肌时体重不要涨太快，涨太快多半是长脂肪。",
  "主要调碳水，蛋白基本不动。状态不好时先把碳水加 0.5 g/kg，再看体重和对比照，不满意再加到 +0.8 或 +1。",
  "用饥饿感做信号：很饿、特别想吃米饭粗粮这类干净碳水，就加碳水；微微饿就不动，这是最好的状态；不饿、吃不下就减碳水。",
  "休息日如果不怎么饿，碳水可以减 1/4 到 1/2；很饿就照常吃。"
];

export const FOOD_PRINCIPLES = [
  "热量 ≠ 营养：追求低热量、高营养，尽量自己做饭，少吃外卖和半成品。",
  "保持「微微饥饿」，不要太饿，也不要吃撑；吃不下就不用硬吃。",
  "碳水粗细粮搭配，不要吃太多精细粮，可以选米饭、红薯、紫薯、土豆、玉米、燕麦。",
  "优质蛋白，红肉、白肉、鱼交替；尽量自己做，少吃油炸和放了很久的肉。植物蛋白和动物蛋白可以混着吃。",
  "脂肪少一点 Omega-6、多一点 Omega-3，比如干净的坚果、牛油果。",
  "蔬菜颜色多样，今天这个颜色明天那个颜色；可以水煮后拌调料。"
];

export const SAMPLE_DAY = {
  title: "燃记教练 的示例一日餐单",
  note: "白板上的示例：85 kg、每周运动 2–3 小时。南瓜籽、蓝莓、混合坚果他没算进总量，是为了营养价值。午餐的肉可以选龙利鱼、巴沙鱼、去皮鸡腿肉、鸡胸或虾仁，晚餐换成牛肉，红白肉交替。食物的营养数据请以燃记食物库为准。",
  meals: [
    { name: "早餐", items: "70 g 燕麦、3 个全蛋、15 g 南瓜籽、100 g 蓝莓" },
    { name: "午餐", items: "93 g 生米、180 g 肉、25 g 油、蔬菜 200–300 g" },
    { name: "晚餐", items: "300 g 红薯（可换紫薯、贝贝南瓜、土豆）、180 g 牛肉、25 g 油、20 g 混合坚果、蔬菜 200–300 g" }
  ]
};

export const NUTRITION_DISCLAIMER = "这是燃记教练 的经验分享，不是医疗或营养处方。有疾病、孕期、进食障碍史等情况，请先咨询医生或注册营养师。";

export const DIET_SOURCES = [
  "视频 目录#100（增肌减脂饮食（下））· 白板",
  "视频 目录#001（完整的减脂计划）· 白板",
  "视频 目录#014（增肌减脂的底层逻辑）· 视频讲解",
  "视频 目录#095（休息日饮食和疲劳管理）· 视频讲解",
  "视频 目录#103（增肌减脂同时进行需要做到四点）· 视频讲解"
];

/** 目录#089 白板「碳水渐降」— attached to the 减脂计划 program. fat: [male, female]. */
export type FatLossPhase = { key: string; label: string; days: string; carbs: number; protein: number; fat: [number, number]; highCarb?: boolean };
export const FATLOSS_PHASES: FatLossPhase[] = [
  { key: "p1", label: "第 1 段", days: "约 11 天", carbs: 3, protein: 1.4, fat: [0.4, 0.5] },
  { key: "h1", label: "高碳日", days: "1 天", carbs: 5, protein: 1.0, fat: [0.4, 0.5], highCarb: true },
  { key: "p2", label: "第 2 段", days: "约 11 天", carbs: 2.5, protein: 1.6, fat: [0.5, 0.6] },
  { key: "h2", label: "高碳日", days: "1 天", carbs: 6, protein: 1.2, fat: [0.5, 0.6], highCarb: true },
  { key: "p3", label: "第 3 段", days: "约 10 天", carbs: 2, protein: 1.8, fat: [0.5, 0.6] },
  { key: "h3", label: "高碳日", days: "1 天", carbs: 6, protein: 1.2, fat: [0.5, 0.6], highCarb: true },
  { key: "p4", label: "第 4 段", days: "约 4 天", carbs: 2, protein: 1.8, fat: [0.5, 0.6] }
];
export const phaseTarget = (p: FatLossPhase, female: boolean): MacroTarget => {
  const f = female ? p.fat[1] : p.fat[0];
  return { carbs: [p.carbs, p.carbs], protein: [p.protein, p.protein], fat: [f, f] };
};
/** Programs whose detail page shows the personalised 减脂 nutrition panel. */
export const FATLOSS_PROGRAM_SLUGS = new Set(["coach-a-fatloss-40d", "coach-a-fatloss-40d-2026"]);
export const isFemale = (gender: string | undefined) => /女/.test(gender ?? "");
