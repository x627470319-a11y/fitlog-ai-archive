import fs from "node:fs/promises";
import path from "node:path";
import { FOOD_LIBRARY_MAX_LIMIT, getAiSettings, getFoodLibraryItems } from "@/lib/server/repository";
import { foodLibrarySeed, type FoodLibrarySeedItem } from "@/lib/server/foodLibrarySeed";
import type { FoodLibraryItem, MealAnalysisResult } from "@/lib/shared/types";

type AnalyzeMealInput = {
  filePath: string;
  mimeType: string;
};

type AnalyzeMealTextInput = {
  text: string;
};

type FoodNutritionReference = Pick<
  FoodLibraryItem | FoodLibrarySeedItem,
  "name" | "aliases" | "default_weight_g" | "calories_per_100g" | "protein_per_100g" | "carbs_per_100g" | "fat_per_100g"
> & { source?: string };

export type MealAnalysisServiceResult = {
  analysis: MealAnalysisResult;
  mode: "mock" | "openai" | "openai-compatible";
  model: string;
  usedFallback: boolean;
  errorMessage?: string;
};

const mealSchema = {
  type: "object",
  additionalProperties: false,
  required: ["meal_summary", "items", "note"],
  properties: {
    meal_summary: {
      type: "object",
      additionalProperties: false,
      required: ["calories", "protein", "carbs", "fat", "confidence"],
      properties: {
        calories: { type: "number" },
        protein: { type: "number" },
        carbs: { type: "number" },
        fat: { type: "number" },
        confidence: { type: "string", enum: ["low", "medium", "high"] }
      }
    },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "estimated_weight_g", "calories", "protein", "carbs", "fat"],
        properties: {
          name: { type: "string" },
          estimated_weight_g: { type: "number" },
          calories: { type: "number" },
          protein: { type: "number" },
          carbs: { type: "number" },
          fat: { type: "number" }
        }
      }
    },
    note: { type: "string" }
  }
};

const baseMealPrompt =
  "你是一个个人健身减脂饮食记录助手。请根据图片估算食物名称、重量、热量、蛋白质、碳水和脂肪。items[].name 必须填写最可能的中文食物名，例如苹果、米饭、鸡胸肉、炒青菜；只有图片完全不是食物或无法判断任何类别时，才允许写未知食物。必须承认这是估算值，不要给绝对判断。如果识别到食物，estimated_weight_g、calories、protein、carbs、fat 必须给出合理的非负估算值，不要用 0 代替未知；不确定时按常见份量保守估算。如果图片不清楚或不是食物，使用 low confidence，并在 note 里说明。meal_summary 必须等于 items 的营养汇总。只返回 JSON 对象，不要输出 Markdown。JSON 格式必须包含 meal_summary、items、note。";

const baseTextMealPrompt =
  "你是一个个人健身减脂饮食记录助手。请把用户用自然语言描述的一餐转换为可保存的饮食记录条目，估算每种食物的中文名称、重量、热量、蛋白质、碳水和脂肪。用户可能会输入“米饭150g、鸡胸肉200g、无糖豆浆一杯”这类文本。必须承认这是估算值，不要给绝对判断。如果用户没有写重量，请按常见份量保守估算。meal_summary 必须等于 items 的营养汇总。只返回 JSON 对象，不要输出 Markdown。JSON 格式必须包含 meal_summary、items、note。";

const allowedSingleCharacterFoodAliases = new Set(["饭", "油"]);

function buildMealPrompt() {
  return `${baseMealPrompt}\n优先把食物名称规范到以下当前食物库名称；如果图片中食物明显不在列表里，再使用最接近的中文通用名称：${getFoodNameHints()}。`;
}

function buildTextMealPrompt() {
  return `${baseTextMealPrompt}\n优先把食物名称规范到以下当前食物库名称；如果用户描述的食物明显不在列表里，再使用最接近的中文通用名称：${getFoodNameHints()}。`;
}

export async function analyzeMealImage(input: AnalyzeMealInput): Promise<MealAnalysisServiceResult> {
  const aiSettings = getAiSettings();
  const mode = aiSettings.mode.toLowerCase();
  const apiKey = aiSettings.api_key;

  if (!apiKey || mode === "mock") {
    return {
      analysis: mockMealAnalysis(input.filePath),
      mode: "mock",
      model: aiSettings.model || "mock",
      usedFallback: mode !== "mock"
    };
  }

  try {
    if (mode === "openai-compatible" || mode === "compatible") {
      const compatibilityIssue = getImageInputCompatibilityIssue(aiSettings);
      if (compatibilityIssue) {
        throw new Error(compatibilityIssue);
      }

      return {
        analysis: await analyzeWithOpenAICompatible(input, aiSettings),
        mode: "openai-compatible",
        model: aiSettings.model,
        usedFallback: false
      };
    }

    return {
      analysis: await analyzeWithOpenAI(input, aiSettings),
      mode: "openai",
      model: aiSettings.model || "gpt-4.1-mini",
      usedFallback: false
    };
  } catch (error) {
    console.error("Meal analysis failed, falling back to mock result", error);
    const fallback = mockMealAnalysis(input.filePath);
    const errorMessage = error instanceof Error ? error.message : "AI 调用失败";
    return {
      analysis: {
        ...fallback,
        note: `${errorMessage} 已使用本地 Mock 估算。图片估算存在误差，建议根据实际重量手动修正。`
      },
      mode: mode === "openai-compatible" || mode === "compatible" ? "openai-compatible" : "openai",
      model: aiSettings.model || "",
      usedFallback: true,
      errorMessage
    };
  }
}

export async function analyzeMealText(input: AnalyzeMealTextInput): Promise<MealAnalysisServiceResult> {
  const aiSettings = getAiSettings();
  const settings = getTextAnalysisSettings(aiSettings);

  if (!settings.api_key || settings.mode === "mock") {
    return {
      analysis: mockTextMealAnalysis(input.text),
      mode: "mock",
      model: settings.model || "mock",
      usedFallback: settings.mode !== "mock"
    };
  }

  try {
    if (settings.mode === "openai-compatible") {
      return {
        analysis: await analyzeTextWithOpenAICompatible(input, settings),
        mode: "openai-compatible",
        model: settings.model,
        usedFallback: false
      };
    }

    return {
      analysis: await analyzeTextWithOpenAI(input, settings),
      mode: "openai",
      model: settings.model || "gpt-4.1-mini",
      usedFallback: false
    };
  } catch (error) {
    console.error("Meal text analysis failed, falling back to mock result", error);
    const errorMessage = error instanceof Error ? error.message : "AI 文字估算失败";
    const fallback = mockTextMealAnalysis(input.text);
    return {
      analysis: {
        ...fallback,
        note: `${errorMessage} 已使用本地文字 Mock 估算。估算存在误差，建议根据实际重量手动修正。`
      },
      mode: settings.mode,
      model: settings.model || "",
      usedFallback: true,
      errorMessage
    };
  }
}

function getTextAnalysisSettings(settings: {
  mode: string;
  api_key: string;
  base_url: string;
  model: string;
  text_mode: string;
  text_api_key: string;
  text_base_url: string;
  text_model: string;
}) {
  const textMode = normalizeServiceMode(settings.text_mode);
  if (settings.text_api_key && textMode !== "mock") {
    return {
      mode: textMode,
      api_key: settings.text_api_key,
      base_url: settings.text_base_url || "https://api.deepseek.com",
      model: settings.text_model || "deepseek-chat"
    };
  }

  return {
    mode: textMode,
    api_key: "",
    base_url: settings.text_base_url || "https://api.deepseek.com",
    model: settings.text_model || "mock"
  };
}

function normalizeServiceMode(mode: string): "mock" | "openai" | "openai-compatible" {
  if (mode === "openai" || mode === "openai-compatible") return mode;
  if (mode === "compatible") return "openai-compatible";
  return "mock";
}

function getImageInputCompatibilityIssue(settings: { base_url: string; model: string }) {
  const baseUrl = settings.base_url.toLowerCase();
  const model = settings.model.toLowerCase();

  if (baseUrl.includes("api.deepseek.com") || model.startsWith("deepseek-")) {
    return "当前 DeepSeek 模型接口不支持图片输入，不能用于拍照识别食物。请改用支持视觉输入的模型/API。";
  }

  return "";
}

async function analyzeTextWithOpenAI(
  input: AnalyzeMealTextInput,
  settings: { api_key: string; model: string }
): Promise<MealAnalysisResult> {
  const model = settings.model || "gpt-4.1-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `${buildTextMealPrompt()}\n\n用户描述：${input.text}`
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "fitlog_meal_text_analysis",
          schema: mealSchema,
          strict: true
        }
      }
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenAI API ${response.status}: ${message}`);
  }

  const json = await response.json();
  const text = extractResponseText(json);
  return parseMealAnalysisText(text);
}

async function analyzeTextWithOpenAICompatible(
  input: AnalyzeMealTextInput,
  settings: { api_key: string; base_url: string; model: string }
): Promise<MealAnalysisResult> {
  const model = settings.model;
  const baseUrl = (settings.base_url || "https://api.openai.com/v1").replace(/\/$/, "");

  if (!model) {
    throw new Error("文本模型名不能为空");
  }

  const body = {
    model,
    messages: [
      {
        role: "user",
        content: `${buildTextMealPrompt()}\n\n用户描述：${input.text}`
      }
    ],
    response_format: {
      type: "json_object"
    },
    temperature: 0.1
  };

  let response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok && (response.status === 400 || response.status === 422)) {
    const retryBody = { ...body, response_format: undefined };
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.api_key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(retryBody)
    });
  }

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenAI-compatible API ${response.status}: ${message}`);
  }

  const json = await response.json();
  const text = extractChatCompletionText(json);
  return parseMealAnalysisText(text);
}

async function analyzeWithOpenAI(
  input: AnalyzeMealInput,
  settings: { api_key: string; model: string }
): Promise<MealAnalysisResult> {
  const model = settings.model || "gpt-4.1-mini";
  const imageBuffer = await fs.readFile(input.filePath);
  const dataUrl = `data:${input.mimeType || "image/jpeg"};base64,${imageBuffer.toString("base64")}`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: buildMealPrompt()
            },
            {
              type: "input_image",
              image_url: dataUrl
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "fitlog_meal_analysis",
          schema: mealSchema,
          strict: true
        }
      }
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenAI API ${response.status}: ${message}`);
  }

  const json = await response.json();
  const text = extractResponseText(json);
  return parseMealAnalysisText(text);
}

async function analyzeWithOpenAICompatible(
  input: AnalyzeMealInput,
  settings: { api_key: string; base_url: string; model: string }
): Promise<MealAnalysisResult> {
  const model = settings.model;
  const baseUrl = (settings.base_url || "https://api.openai.com/v1").replace(/\/$/, "");

  if (!model) {
    throw new Error("OPENAI_MODEL is required for OpenAI-compatible mode");
  }

  const imageBuffer = await fs.readFile(input.filePath);
  const dataUrl = `data:${input.mimeType || "image/jpeg"};base64,${imageBuffer.toString("base64")}`;
  const body = {
    model,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: buildMealPrompt()
          },
          {
            type: "image_url",
            image_url: {
              url: dataUrl
            }
          }
        ]
      }
    ],
    response_format: {
      type: "json_object"
    },
    temperature: 0.1
  };

  let response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.api_key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok && (response.status === 400 || response.status === 422)) {
    const retryBody = { ...body, response_format: undefined };
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.api_key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(retryBody)
    });
  }

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenAI-compatible API ${response.status}: ${message}`);
  }

  const json = await response.json();
  const text = extractChatCompletionText(json);
  return parseMealAnalysisText(text);
}

function parseMealAnalysisText(text: string): MealAnalysisResult {
  const parsed = JSON.parse(stripJsonFence(text)) as MealAnalysisResult;
  return normalizeMealAnalysis(parsed);
}

function stripJsonFence(text: string) {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeMealAnalysis(parsed: MealAnalysisResult): MealAnalysisResult {
  const foodLibrary = getRuntimeFoodLibrary();
  const items = Array.isArray(parsed.items)
    ? parsed.items.map((item) => {
        const calories = round1(toNumber(item.calories));
        const protein = round1(toNumber(item.protein));
        const carbs = round1(toNumber(item.carbs));
        const fat = round1(toNumber(item.fat));
        const estimatedWeight = round1(toNumber(item.estimated_weight_g));
        const hasNutrition = calories > 0 || protein > 0 || carbs > 0 || fat > 0;
        const normalizedName = String(item.name || "未知食物");
        const completedNutrition =
          protein === 0 && carbs === 0 && fat === 0 ? completeNutritionFromFoodLibrary(normalizedName, estimatedWeight, foodLibrary) : null;

        return {
          name: normalizedName,
          estimated_weight_g: completedNutrition?.estimated_weight_g ?? (estimatedWeight > 0 ? estimatedWeight : hasNutrition ? 100 : 0),
          calories: completedNutrition?.calories ?? calories,
          protein: completedNutrition?.protein ?? protein,
          carbs: completedNutrition?.carbs ?? carbs,
          fat: completedNutrition?.fat ?? fat
        };
      })
    : [];

  const itemSummary = {
    calories: items.reduce((sum, item) => sum + item.calories, 0),
    protein: items.reduce((sum, item) => sum + item.protein, 0),
    carbs: items.reduce((sum, item) => sum + item.carbs, 0),
    fat: items.reduce((sum, item) => sum + item.fat, 0),
    confidence: "medium"
  };
  const rawSummary = parsed.meal_summary ?? itemSummary;
  const summary = {
    calories: toNumber(rawSummary.calories),
    protein: toNumber(rawSummary.protein),
    carbs: toNumber(rawSummary.carbs),
    fat: toNumber(rawSummary.fat),
    confidence: rawSummary.confidence
  };
  const finalSummary = items.length ? { ...itemSummary, confidence: summary.confidence } : summary;

  return {
    ...parsed,
    meal_summary: {
      calories: round1(finalSummary.calories),
      protein: round1(finalSummary.protein),
      carbs: round1(finalSummary.carbs),
      fat: round1(finalSummary.fat),
      confidence: finalSummary.confidence === "low" || finalSummary.confidence === "high" ? finalSummary.confidence : "medium"
    },
    items,
    note: parsed.note || "图片估算存在误差，建议根据实际重量手动修正。"
  };
}

function toNumber(value: unknown) {
  const numberValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function completeNutritionFromFoodLibrary(name: string, estimatedWeight: number, foodLibrary = getRuntimeFoodLibrary()) {
  const food = findFoodLibraryMatch(name, foodLibrary);
  if (!food) return null;

  return buildMealItemFromFoodReference(food, estimatedWeight);
}

function findFoodLibraryMatch(name: string, foodLibrary = getRuntimeFoodLibrary()) {
  const normalizedName = normalizeFoodName(name);
  if (!normalizedName || normalizedName.includes("未知")) return null;

  const exactMatch = foodLibrary.find((food) => {
    const aliases = food.aliases
      ? food.aliases
          .split(",")
          .map((alias) => normalizeFoodName(alias))
          .filter(Boolean)
      : [];

    return normalizeFoodName(food.name) === normalizedName || aliases.includes(normalizedName);
  });

  if (exactMatch) return exactMatch;

  // 模糊匹配只在内置 / 自定义条目里做；USDA 扩展条目名字带生熟、部位等限定，只接受完全匹配，避免误配
  return (
    foodLibrary.find((food) => {
      if (food.source === "usda_fdc") return false;
      const names = [food.name, ...(food.aliases ? food.aliases.split(",") : [])].map((value) => normalizeFoodName(value)).filter(Boolean);
      return names.some((candidate) => normalizedName.includes(candidate) || candidate.includes(normalizedName));
    }) ?? null
  );
}

function getFoodNameHints() {
  // 提示词只放内置 / 自定义食物名；USDA 扩展 1000+ 条会让提示词过长
  return getRuntimeFoodLibrary()
    .filter((food) => food.source !== "usda_fdc")
    .map((food) => food.name)
    .join("、");
}

function getRuntimeFoodLibrary(): FoodNutritionReference[] {
  try {
    const foods = getFoodLibraryItems({ limit: FOOD_LIBRARY_MAX_LIMIT });
    if (foods.length) return foods;
  } catch (error) {
    console.warn("Falling back to seed food library for AI nutrition matching", error);
  }

  return foodLibrarySeed;
}

function normalizeFoodName(name: string) {
  return name.toLowerCase().replace(/\s+/g, "").replace(/[（）()]/g, "");
}

function extractResponseText(payload: unknown) {
  const data = payload as {
    output_text?: string;
    output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  };

  if (typeof data.output_text === "string") {
    return data.output_text;
  }

  for (const output of data.output ?? []) {
    for (const content of output.content ?? []) {
      if (content.type === "output_text" && typeof content.text === "string") {
        return content.text;
      }
    }
  }

  throw new Error("OpenAI response did not include output text");
}

function extractChatCompletionText(payload: unknown) {
  const data = payload as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
    }>;
  };
  const content = data.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    const text = content
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();

    if (text) {
      return text;
    }
  }

  throw new Error("OpenAI-compatible response did not include message content");
}

function mockMealAnalysis(filePath: string): MealAnalysisResult {
  const fileName = path.basename(filePath).toLowerCase();
  const isBreakfast = fileName.includes("breakfast") || fileName.includes("egg");

  if (isBreakfast) {
    return {
      meal_summary: {
        calories: 430,
        protein: 28,
        carbs: 42,
        fat: 16,
        confidence: "medium"
      },
      items: [
        {
          name: "鸡蛋",
          estimated_weight_g: 100,
          calories: 144,
          protein: 13,
          carbs: 1,
          fat: 10
        },
        {
          name: "燕麦或主食",
          estimated_weight_g: 80,
          calories: 230,
          protein: 8,
          carbs: 40,
          fat: 4
        },
        {
          name: "配菜",
          estimated_weight_g: 120,
          calories: 56,
          protein: 7,
          carbs: 1,
          fat: 2
        }
      ],
      note: "这是本地 Mock 估算值。图片估算存在误差，建议根据实际重量手动修正。"
    };
  }

  return {
    meal_summary: {
      calories: 650,
      protein: 38,
      carbs: 72,
      fat: 22,
      confidence: "medium"
    },
    items: [
      {
        name: "米饭",
        estimated_weight_g: 180,
        calories: 210,
        protein: 4,
        carbs: 46,
        fat: 1
      },
      {
        name: "鸡胸肉或瘦肉",
        estimated_weight_g: 150,
        calories: 248,
        protein: 32,
        carbs: 0,
        fat: 8
      },
      {
        name: "蔬菜",
        estimated_weight_g: 200,
        calories: 92,
        protein: 2,
        carbs: 14,
        fat: 3
      },
      {
        name: "烹调用油",
        estimated_weight_g: 10,
        calories: 90,
        protein: 0,
        carbs: 0,
        fat: 10
      }
    ],
    note: "这是本地 Mock 估算值。图片估算存在误差，建议根据实际重量手动修正。"
  };
}

function mockTextMealAnalysis(text: string): MealAnalysisResult {
  const items = extractTextFoodItems(text, getRuntimeFoodLibrary());

  if (!items.length) {
    items.push({
      name: "文字描述食物",
      estimated_weight_g: 300,
      calories: 450,
      protein: 25,
      carbs: 50,
      fat: 15
    });
  }

  return normalizeMealAnalysis({
    meal_summary: {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      confidence: "medium"
    },
    items,
    note: "这是基于当前食物库的本地文字估算值。估算存在误差，建议根据实际重量手动修正。"
  });
}

function extractTextFoodItems(text: string, foodLibrary: FoodNutritionReference[]): MealAnalysisResult["items"] {
  const normalizedText = normalizeFoodName(text);
  if (!normalizedText) return [];

  const candidates = foodLibrary
    .flatMap((food) =>
      getFoodReferenceNames(food).map((rawName) => ({
        food,
        rawName,
        normalizedName: normalizeFoodName(rawName)
      }))
    )
    .filter((candidate) => candidate.normalizedName.length >= 2 || allowedSingleCharacterFoodAliases.has(candidate.normalizedName))
    .sort(
      (left, right) =>
        right.normalizedName.length - left.normalizedName.length ||
        Number(left.food.source === "usda_fdc") - Number(right.food.source === "usda_fdc")
    );

  const items: MealAnalysisResult["items"] = [];
  const usedFoodNames = new Set<string>();
  const usedSpans: Array<[number, number]> = [];

  for (const candidate of candidates) {
    if (usedFoodNames.has(candidate.food.name)) continue;

    const start = normalizedText.indexOf(candidate.normalizedName);
    if (start < 0) continue;

    const end = start + candidate.normalizedName.length;
    if (usedSpans.some(([spanStart, spanEnd]) => start < spanEnd && end > spanStart)) continue;

    items.push(buildMealItemFromFoodReference(candidate.food, estimateTextFoodWeight(text, candidate.food, candidate.rawName)));
    usedFoodNames.add(candidate.food.name);
    usedSpans.push([start, end]);

    if (items.length >= 12) break;
  }

  return items;
}

function getFoodReferenceNames(food: FoodNutritionReference) {
  return [food.name, ...(food.aliases ? food.aliases.split(",") : [])]
    .map((name) => name.trim())
    .filter(Boolean);
}

function estimateTextFoodWeight(text: string, food: FoodNutritionReference, matchedName: string) {
  const lowerText = text.toLowerCase();
  const candidateNames = [matchedName, ...getFoodReferenceNames(food)].map((name) => name.toLowerCase());

  for (const candidateName of candidateNames) {
    const index = lowerText.indexOf(candidateName);
    if (index < 0) continue;

    const before = getFoodTextSegmentBefore(lowerText.slice(0, index));
    const after = getFoodTextSegmentAfter(lowerText.slice(index + candidateName.length));
    const parsedWeight =
      parseWeightText(after, food.default_weight_g, "start") ?? parseWeightText(before, food.default_weight_g, "end");
    if (parsedWeight) return parsedWeight;
  }

  return round1(food.default_weight_g);
}

function getFoodTextSegmentBefore(text: string) {
  const start = Math.max(
    text.lastIndexOf(","),
    text.lastIndexOf("，"),
    text.lastIndexOf("、"),
    text.lastIndexOf(";"),
    text.lastIndexOf("；"),
    text.lastIndexOf("."),
    text.lastIndexOf("。"),
    text.lastIndexOf("\n"),
    text.lastIndexOf("\r")
  );

  return text.slice(start + 1).slice(-18);
}

function getFoodTextSegmentAfter(text: string) {
  const delimiterIndexes = [",", "，", "、", ";", "；", ".", "。", "\n", "\r"]
    .map((delimiter) => text.indexOf(delimiter))
    .filter((index) => index >= 0);
  const end = delimiterIndexes.length ? Math.min(...delimiterIndexes) : text.length;
  return text.slice(0, end).slice(0, 24);
}

function parseWeightText(text: string, defaultWeight: number, position: "start" | "end") {
  const amountPattern = String.raw`((?:\d+(?:\.\d+)?)|半|一|二|两|三|四|五|六|七|八|九|十)`;
  const unitPattern = String.raw`(kg|公斤|千克|斤|两|g|克|ml|毫升|小?杯|大?杯|小?碗|大?碗|小?勺|大?勺|勺子|勺|汤匙|茶匙|个|只|份|根|片|块)`;
  const pattern =
    position === "start"
      ? new RegExp(String.raw`^\s*(?:约|大约|大概)?\s*${amountPattern}\s*${unitPattern}`, "i")
      : new RegExp(String.raw`${amountPattern}\s*${unitPattern}\s*$`, "i");
  const match = text.match(pattern);
  if (!match) return parseVagueWeightText(text, defaultWeight, position);

  const amount = parseAmountText(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const unit = match[2].toLowerCase();
  let grams = amount;
  if (unit === "kg" || unit === "公斤" || unit === "千克") grams = amount * 1000;
  if (unit === "斤") grams = amount * 500;
  if (unit === "两") grams = amount * 50;
  if (
    unit.endsWith("杯") ||
    unit.endsWith("碗") ||
    unit.endsWith("勺") ||
    unit === "勺子" ||
    unit === "汤匙" ||
    unit === "茶匙" ||
    unit === "个" ||
    unit === "只" ||
    unit === "份" ||
    unit === "根" ||
    unit === "片" ||
    unit === "块"
  ) {
    grams = amount * defaultWeight;
  }
  if (unit.startsWith("小")) grams *= 0.75;
  if (unit.startsWith("大")) grams *= 1.25;
  if (unit === "茶匙") grams *= 0.5;
  if (unit === "汤匙") grams *= 1.5;

  return round1(Math.min(Math.max(grams, 1), 3000));
}

function parseVagueWeightText(text: string, defaultWeight: number, position: "start" | "end") {
  const vaguePattern = String.raw`(一点点|一点|少许|少量|些许|一些|适量)`;
  const pattern =
    position === "start"
      ? new RegExp(String.raw`^\s*(?:约|大约|大概)?\s*${vaguePattern}`, "i")
      : new RegExp(String.raw`${vaguePattern}\s*$`, "i");
  const match = text.match(pattern);
  if (!match) return null;

  const multiplier = match[1] === "适量" ? 1 : 0.5;
  return round1(Math.min(Math.max(defaultWeight * multiplier, 1), 3000));
}

function parseAmountText(text: string) {
  const numeric = Number(text);
  if (Number.isFinite(numeric)) return numeric;

  const chineseAmounts: Record<string, number> = {
    半: 0.5,
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10
  };

  return chineseAmounts[text] ?? 0;
}

function buildMealItemFromFoodReference(food: FoodNutritionReference, estimatedWeight: number) {
  const weight = estimatedWeight > 0 ? estimatedWeight : food.default_weight_g;
  const multiplier = weight / 100;
  return {
    name: food.name,
    estimated_weight_g: round1(weight),
    calories: round1(food.calories_per_100g * multiplier),
    protein: round1(food.protein_per_100g * multiplier),
    carbs: round1(food.carbs_per_100g * multiplier),
    fat: round1(food.fat_per_100g * multiplier)
  };
}
