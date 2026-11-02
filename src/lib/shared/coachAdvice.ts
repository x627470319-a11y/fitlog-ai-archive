import { todayLocalDate } from "@/lib/shared/date";
import type { AiMode, CoachAdvice, DashboardData, FoodLog, GoalType } from "@/lib/shared/types";

type CoachContext = {
  goal: GoalType;
  assessmentComplete: boolean;
  loggedMainMeals: number;
  calorieBalance: number;
  calorieDeficit: number;
  balanceRangeText: string;
  targetSurplus: number;
  surplusGap: number;
  calorieRemaining: number;
  proteinRemaining: number;
  weeklyTrainingCount: number;
  trainingGap: number;
  missingMuscles: string[];
  todayLogs: FoodLog[];
  loggedMeals: number;
  foodSignals: {
    riskyItems: string[];
    proteinItems: string[];
    vegetableItems: string[];
  };
  proteinSources: string;
  preferenceAction: string;
  experienceAction: string;
  baseWatchouts: string[];
};

const keyMuscles = ["胸", "背", "腿", "臀", "肩", "核心"];

export function buildInstantCoachAdvice(data: DashboardData): CoachAdvice {
  return buildCoachAdviceFromRules(data, "mock", "local-rules", true);
}

export function buildCoachAdviceFromRules(data: DashboardData, mode: AiMode, model: string, usedFallback: boolean): CoachAdvice {
  const context = buildCoachContext(data);

  if (!context.assessmentComplete) {
    return normalizeCoachAdvice(
      {
        title: "先完善今天的饮食记录",
        summary: `目前记录了 ${context.loggedMainMeals}/3 顿正餐，暂不判断全天热量缺口。先补齐餐食，再根据目标做调整。`,
        priority_action:
          context.proteinRemaining > 0
            ? `下一餐优先安排${context.proteinSources}，并继续记录实际份量。`
            : "继续记录下一餐，完整后再判断全天能量收支。",
        next_meal: `记录实际份量，优先选择${context.proteinSources}、蔬菜和适量主食。`,
        training_focus: buildTrainingFocus(data, context, "训练按计划进行，不要用未完整的热量数据临时加练。"),
        diet_actions: [
          `先补齐剩余正餐记录；当前目标内还可摄入约 ${Math.max(0, context.calorieRemaining)} kcal。`,
          proteinAction(context),
          foodSignalAction(context)
        ],
        training_actions: [
          data.today.training_count > 0 ? "今天已有训练，注意补水和恢复。" : "按本周计划安排训练，不需要为了制造热量缺口额外加练。",
          context.experienceAction
        ],
        watchouts: context.baseWatchouts
      },
      mode,
      model,
      usedFallback
    );
  }

  if (context.goal === "增肌") {
    return normalizeCoachAdvice(
      {
        title: context.surplusGap > 0 ? "今天增肌能量还不够" : "今天增肌能量基本到位",
        summary:
          context.surplusGap > 0
            ? `预计全天${context.balanceRangeText}，距离温和盈余还差约 ${context.surplusGap} kcal，下一餐优先补主食和蛋白。`
            : `预计全天${context.balanceRangeText}，已接近增肌所需盈余，后续重点是蛋白和恢复。`,
        priority_action:
          context.proteinRemaining > 0
            ? `先补 ${context.proteinRemaining}g 左右蛋白，再补干净碳水。`
            : context.surplusGap > 0
              ? `补约 ${context.surplusGap} kcal 的主食和低油蛋白。`
              : "保持今天的饮食质量，晚上不要再用高油零食加热量。",
        next_meal:
          context.surplusGap > 0
            ? `米饭/土豆/燕麦/面条 + ${context.proteinSources}，少油烹饪。`
            : `继续选择${context.proteinSources}和适量主食，避免炸物甜点堆热量。`,
        training_focus: buildTrainingFocus(data, context, "增肌期重点看重量、次数和动作质量的渐进提升。"),
        diet_actions: [
          proteinAction(context),
          context.surplusGap > 0 ? `还差约 ${context.surplusGap} kcal，可用主食加优质蛋白补齐。` : "热量盈余已建立，后续少加高油高糖食物。",
          foodSignalAction(context),
          context.preferenceAction || "增肌期也控制奶茶、炸物和甜点频率，避免脂肪增长过快。"
        ],
        training_actions: [
          data.today.training_count > 0 ? "今天已有训练记录，建议补充训练重量、次数和主观疲劳感。" : "今天还没训练，状态允许时优先做力量训练和复合动作。",
          context.experienceAction,
          weeklyTrainingAction(context)
        ],
        watchouts: context.baseWatchouts
      },
      mode,
      model,
      usedFallback
    );
  }

  if (context.goal === "维持") {
    const drift = Math.abs(context.calorieBalance);
    return normalizeCoachAdvice(
      {
        title: drift <= 200 ? "今天接近维持区间" : context.calorieBalance > 0 ? "今天略有热量盈余" : "今天略有热量缺口",
        summary:
          drift <= 200
            ? `预计全天${context.balanceRangeText}，接近维持区间，继续保持记录稳定。`
            : `预计全天${context.balanceRangeText}，下一餐做小幅修正即可，不需要极端补偿。`,
        priority_action:
          context.proteinRemaining > 0
            ? `先补齐约 ${context.proteinRemaining}g 蛋白，热量保持平稳。`
            : drift <= 200
              ? "维持当前节奏，下一餐正常吃。"
              : context.calorieBalance > 0
                ? "下一餐清淡收尾，少油少糖。"
                : "按饥饿感补一小份蛋白和主食。",
        next_meal:
          context.calorieBalance > 200
            ? `蔬菜 + ${context.proteinSources}，主食小份。`
            : `正常份量主食 + ${context.proteinSources} + 蔬菜。`,
        training_focus: buildTrainingFocus(data, context, "维持期重点是稳定频率和均衡覆盖。"),
        diet_actions: [
          proteinAction(context),
          context.calorieBalance > 200 ? "今天略盈余，晚些时候减少高油加餐。" : "维持期看长期平均，不要因为单日波动大补大减。",
          foodSignalAction(context),
          context.preferenceAction
        ],
        training_actions: [
          data.today.training_count > 0 ? "今天已有训练，后续注意拉伸、补水和睡眠。" : "今天可做轻量力量、有氧或拉伸，保持运动习惯。",
          context.experienceAction,
          weeklyTrainingAction(context)
        ],
        watchouts: context.baseWatchouts
      },
      mode,
      model,
      usedFallback
    );
  }

  return normalizeCoachAdvice(
    {
      title:
        context.calorieDeficit > 900
          ? "今天缺口偏大"
          : context.calorieDeficit >= 300
            ? "减脂缺口已建立"
            : context.calorieBalance > 0
              ? "今天暂时热量盈余"
              : "减脂缺口还不明显",
      summary:
        context.calorieDeficit > 900
          ? `预计全天${context.balanceRangeText}，减脂方向没问题，但缺口可能偏大，优先补蛋白和蔬菜，避免影响训练恢复。`
          : context.calorieDeficit >= 300
            ? `预计全天${context.balanceRangeText}，适合减脂，下一步重点是补足蛋白并保留力量训练。`
            : context.calorieBalance > 0
              ? `预计全天${context.balanceRangeText}，下一餐减少油脂、糖饮和大份主食。`
              : `预计全天${context.balanceRangeText}，继续用高蛋白、蔬菜和低油烹饪维持合理缺口。`,
      priority_action:
        context.proteinRemaining > 0
          ? `先补约 ${context.proteinRemaining}g 蛋白，别用高油食物补。`
          : context.calorieBalance > 0
            ? "下一餐低油低糖，把热量拉回目标区间。"
            : context.calorieDeficit > 900
              ? "缺口偏大，补一份低油蛋白和蔬菜，别再加高强度有氧。"
              : "保持当前缺口，晚些时候避免夜宵和糖饮。",
      next_meal:
        context.proteinRemaining > 0
          ? `${context.proteinSources} + 大量蔬菜，主食按剩余热量小份安排。`
          : context.calorieBalance > 0
            ? "蔬菜、无糖饮品和低油蛋白为主，暂停高油主食和甜饮。"
            : "清淡蛋白 + 蔬菜即可，主食少量或按饥饿感安排。",
      training_focus: buildTrainingFocus(data, context, "减脂期不要只做有氧，力量训练用于保留肌肉和基础代谢。"),
      diet_actions: [
        proteinAction(context),
        context.calorieDeficit > 900 ? "缺口偏大时不要继续硬扛，优先补低油蛋白和蔬菜。" : calorieControlAction(context),
        foodSignalAction(context),
        context.preferenceAction || "今天尽量少碰奶茶、油炸、甜点、肥肉和夜宵。"
      ],
      training_actions: [
        data.today.training_count > 0 ? "今天已有训练，后续以恢复、拉伸和睡眠为主。" : "今天还没训练，可安排力量训练或 30 分钟中低强度有氧。",
        context.experienceAction,
        weeklyTrainingAction(context)
      ],
      watchouts: context.baseWatchouts
    },
    mode,
    model,
    usedFallback
  );
}

export function normalizeCoachAdvice(input: Partial<CoachAdvice>, mode: AiMode, model: string, usedFallback: boolean): CoachAdvice {
  const summary = cleanText(input.summary, "根据今天的记录生成建议。", 260);
  const dietActions = normalizeList(input.diet_actions, ["优先补足蛋白质，并根据目标控制总热量。"]);
  const trainingActions = normalizeList(input.training_actions, ["根据本周训练计划安排下一次训练，注意动作质量和恢复。"]);

  return {
    title: cleanText(input.title, "今日建议", 60),
    summary,
    priority_action: cleanText(input.priority_action, dietActions[0] || summary, 140),
    next_meal: cleanText(input.next_meal, dietActions[0] || "下一餐优先选择低油蛋白、蔬菜和适量主食。", 140),
    training_focus: cleanText(input.training_focus, trainingActions[0] || "根据本周训练计划安排下一次训练。", 140),
    diet_actions: dietActions,
    training_actions: trainingActions,
    watchouts: normalizeList(input.watchouts, ["所有结果为估算值，请结合实际体感和专业建议调整。"]),
    generated_at: new Date().toISOString(),
    mode,
    model,
    used_fallback: usedFallback
  };
}

function buildCoachContext(data: DashboardData): CoachContext {
  const goal = data.settings.goal;
  const calorieBalance = Math.round(data.energy_balance.calorie_balance);
  const calorieDeficit = Math.round(data.energy_balance.calorie_deficit);
  const balanceRangeText = describeBalanceRange(
    Math.round(data.energy_balance.calorie_balance_low),
    Math.round(data.energy_balance.calorie_balance_high)
  );
  const targetSurplus = 250;
  const calorieRemaining = Math.round(data.settings.target_calories - data.today.calories);
  const proteinRemaining = Math.max(0, Math.round(data.settings.target_protein - data.today.protein));
  const weeklyTrainingCount = data.weekly_training_sessions ?? 0; // QA2 #6
  const trainingGap = Math.max(0, data.settings.training_days_per_week - weeklyTrainingCount);
  const coveredMuscles = new Set(data.weekly_training.map((item) => normalizeMuscleGroup(item.muscle_group)));
  const missingMuscles = keyMuscles.filter((muscle) => !coveredMuscles.has(muscle)).slice(0, 3);
  const todayLogs = data.recent_food_logs.filter((log) => log.date === todayLocalDate());
  const foodSignals = analyzeFoodSignals(todayLogs);
  const preferenceAction = data.settings.dietary_preference
    ? `饮食安排要照顾：${data.settings.dietary_preference}。`
    : "";
  const proteinSources = buildProteinSourceText(data.settings.dietary_preference);
  const experienceAction =
    data.settings.training_experience === "新手"
      ? "训练按新手节奏推进，先保证动作稳定，不急着加重量。"
      : data.settings.training_experience === "进阶"
        ? "训练可以用容量、强度或动作质量做渐进超负荷，但要留意恢复。"
        : "训练保持渐进提升，重量、次数和动作质量都要记录。";
  const baseWatchouts = [
    "热量、营养和训练消耗都是估算值，建议按实际重量和身体反馈修正。",
    data.energy_balance.assessment_status === "incomplete" ? "饮食记录未完整，当前不应把摄入与全天消耗直接比较。" : "全天消耗按区间估算，不要追求单日精确数字。",
    data.settings.injury_note ? `训练限制：${data.settings.injury_note}` : "",
    todayLogs.length === 0 ? "今天还没有保存饮食记录，建议先补录餐食后再判断热量差。" : ""
  ].filter(Boolean);

  return {
    goal,
    assessmentComplete: data.energy_balance.assessment_status === "complete",
    loggedMainMeals: data.energy_balance.logged_main_meals,
    calorieBalance,
    calorieDeficit,
    balanceRangeText,
    targetSurplus,
    surplusGap: Math.max(0, targetSurplus - calorieBalance),
    calorieRemaining,
    proteinRemaining,
    weeklyTrainingCount,
    trainingGap,
    missingMuscles,
    todayLogs,
    loggedMeals: new Set(todayLogs.map((log) => log.meal_type)).size,
    foodSignals,
    proteinSources,
    preferenceAction,
    experienceAction,
    baseWatchouts
  };
}

function analyzeFoodSignals(logs: FoodLog[]) {
  const items = logs.flatMap((log) => log.items.map((item) => item.name));
  return {
    riskyItems: unique(items.filter((name) => /(奶茶|炸|薯条|甜|蛋糕|饼干|披萨|汉堡|肥肉|烧烤|油条|可乐|雪碧|果汁|冰淇淋|泡面|方便面)/.test(name))).slice(0, 3),
    proteinItems: unique(items.filter((name) => /(鸡|牛肉|鱼|虾|蛋|豆腐|豆浆|牛奶|酸奶|瘦肉|蛋白|虾仁)/.test(name))).slice(0, 3),
    vegetableItems: unique(items.filter((name) => /(菜|西兰花|生菜|菠菜|番茄|黄瓜|蘑菇|菌菇|芦笋|白菜|青椒)/.test(name))).slice(0, 3)
  };
}

function proteinAction(context: CoachContext) {
  if (context.proteinRemaining > 0) {
    return `蛋白还差约 ${context.proteinRemaining}g，可优先选择${context.proteinSources}。`;
  }
  return "蛋白目标基本达成，后续不要为了补蛋白额外增加高油食物。";
}

function calorieControlAction(context: CoachContext) {
  if (context.calorieBalance > 0) {
    return `预计全天${context.balanceRangeText}，下一餐减少油脂、糖饮和大份主食。`;
  }
  if (context.calorieRemaining > 0) {
    return `离目标摄入还剩约 ${context.calorieRemaining} kcal，可安排蔬菜、低油蛋白和少量主食。`;
  }
  return "今天已接近或超过目标热量，后续以无糖饮品、蔬菜和低油蛋白为主。";
}

function describeBalanceRange(low: number, high: number) {
  if (high <= 0) return `缺口约 ${Math.abs(high)}–${Math.abs(low)} kcal`;
  if (low >= 0) return `盈余约 ${low}–${high} kcal`;
  return `接近平衡（${low}～+${high} kcal）`;
}

function foodSignalAction(context: CoachContext) {
  if (!context.todayLogs.length) {
    return "今天还没有保存饮食记录，先补录餐食后再判断是否需要调整。";
  }
  if (context.foodSignals.riskyItems.length) {
    return `今天出现了 ${context.foodSignals.riskyItems.join("、")}，后续用低油蛋白和蔬菜把热量拉稳。`;
  }
  if (!context.foodSignals.vegetableItems.length) {
    return "今天蔬菜记录偏少，下一餐补一大份绿叶菜或菌菇类提高饱腹感。";
  }
  if (!context.foodSignals.proteinItems.length) {
    return "今天高蛋白食物记录偏少，下一餐先补一份低油蛋白。";
  }
  return `今天已记录 ${context.loggedMeals} 餐，继续保持蛋白、蔬菜和主食比例。`;
}

function buildTrainingFocus(data: DashboardData, context: CoachContext, fallback: string) {
  if (data.today.training_count > 0) {
    return context.goal === "增肌"
      ? "今天已训练，记录重量和次数，下一次尝试小幅进步。"
      : "今天已训练，后续以拉伸、补水和睡眠恢复为主。";
  }
  if (context.trainingGap > 0 && context.missingMuscles.length) {
    return `本周还差约 ${context.trainingGap} 次训练，可优先安排 ${context.missingMuscles.join("、")}。`;
  }
  if (context.trainingGap > 0) {
    return `本周还差约 ${context.trainingGap} 次训练，状态允许时完成一次计划训练。`;
  }
  return fallback;
}

function weeklyTrainingAction(context: CoachContext) {
  if (context.trainingGap <= 0) {
    return "本周训练频率已达到计划，接下来关注恢复和动作质量。";
  }
  if (context.missingMuscles.length) {
    return `本周计划还差约 ${context.trainingGap} 次训练，优先补 ${context.missingMuscles.join("、")}。`;
  }
  return `本周计划还差约 ${context.trainingGap} 次训练，尽量覆盖大肌群。`;
}

function normalizeList(value: unknown, fallback: string[]) {
  const list = Array.isArray(value) ? value : fallback;
  return list.map((item) => cleanText(item, "", 190)).filter(Boolean).slice(0, 4);
}

function buildProteinSourceText(dietaryPreference: string) {
  const preference = dietaryPreference.toLowerCase();
  const avoidMilk = /牛奶|奶制|乳糖|奶/.test(preference);
  const avoidEgg = /鸡蛋|蛋/.test(preference);
  const avoidSeafood = /海鲜|鱼|虾/.test(preference);
  const avoidMeat = /素食|不吃肉|忌肉/.test(preference);

  const sources = [
    avoidMeat ? "" : "鸡胸肉",
    avoidSeafood || avoidMeat ? "" : "鱼虾",
    avoidEgg ? "" : "鸡蛋",
    avoidMilk ? "" : "低脂奶",
    "豆腐/豆制品"
  ].filter(Boolean);

  return sources.join("、") || "豆腐/豆制品";
}

function normalizeMuscleGroup(value: string) {
  if (value === "二头" || value === "三头" || value === "手臂") return "手臂";
  return value;
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function cleanText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === "string" ? value.trim() : "";
  return (text || fallback).slice(0, maxLength);
}

/** Rule-based one-liner for the onboarding result page (fallback when the model is unavailable). */
export function buildOnboardingTip(input: { goal: string; experience: string; days_per_week: number; constraints: string[]; target_protein: number; program_days_per_week?: number | null }): string {
  const protein = Math.round(input.target_protein / 5) * 5;
  const avoid = input.constraints.length ? `，${input.constraints.join("/")}不适的动作先降重量或换替代动作` : "";
  // Frequency always follows the recommended program, so the tip never contradicts the plan card.
  const planDays = input.program_days_per_week || input.days_per_week;
  const fewer = input.days_per_week < planDays
    ? `计划按每周 ${planDays} 练设计，你每周练 ${input.days_per_week} 次就按训练日顺序往下排，不用补练；`
    : "";
  if (input.goal === "减脂") return `${fewer}先把每周 ${fewer ? input.days_per_week : planDays} 次训练稳定下来，比少吃更重要；每天蛋白吃到约 ${protein}g${avoid}。`;
  if (input.goal === "增肌") return `${fewer}${input.experience === "新手" ? "前 4 周先练标准动作" : "每周在主项上加一点重量或次数"}，每餐一掌心蛋白，全天约 ${protein}g${avoid}。`;
  if (input.goal === "变强壮") return `${fewer}主项每次只比上次多一点点，动作变形就停；睡够 7 小时比多练一组更有用${avoid}。`;
  return `${fewer || `每周 ${planDays} 次、`}每次练到微微出汗就够，坚持比强度重要${avoid}。`;
}

/** True when a free-text tip names a weekly frequency other than the allowed ones (plan days / user days). */
export function tipFrequencyConflicts(tip: string, allowed: number[]): boolean {
  const nums = [...tip.matchAll(/每周\s*(\d+)\s*[次练天]/g)].map((m) => Number(m[1]));
  return nums.some((n) => !allowed.includes(n));
}
