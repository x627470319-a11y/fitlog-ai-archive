"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import Link from "next/link";
import { BookOpen, Camera, Copy, FileText, PenLine, Plus, Save, Search, Sparkles, Star, Trash2, UploadCloud, X } from "lucide-react";
import { FoodRow } from "@/components/FoodRow";
import { useBackToClose } from "@/lib/client/sheetHistory";
import { readSwrCache, readSwrCacheInitial, writeSwrCache } from "@/lib/client/swrCache";
import { FoodExtraNutrients } from "@/components/FoodExtraNutrients";
import { PageHeader } from "@/components/PageHeader";
import { findNfcStickerByKey } from "@/features/nfc/nfcKitData";
import "@/features/nfc/nfc.css";
import { ErrorBlock } from "@/components/StatusViews";
import { apiPath, assetPath } from "@/lib/shared/basePath";
import { todayLocalDate } from "@/lib/shared/date";
import { classifyFoodHealth, type FoodHealthInfo } from "@/lib/shared/foodHealth";
import { buildFoodFallbackImageUrl } from "@/lib/shared/foodImage";
import { getFoodSourceInfo } from "@/lib/shared/foodSource";
import { round1 } from "@/lib/shared/number";
import { FOOD_ITEM_LIMITS, recordDateError, validateFoodItems } from "@/lib/shared/limits";
import type {
  Confidence,
  DashboardData,
  FavoriteFood,
  FoodDataQualityLevel,
  FoodLibraryItem,
  FoodLog,
  MealAnalysisItem,
  MealAnalysisResult,
  MealType,
  QuotaSummary
} from "@/lib/shared/types";
import { foodLibraryCategories, mealTypes } from "@/lib/shared/types";

type AnalyzeResponse = {
  imagePath: string;
  analysis: MealAnalysisResult;
  quota?: QuotaSummary;
  ai_status?: "success" | "fallback";
  ai?: AiRunInfo;
};

type TextAnalyzeResponse = {
  analysis: MealAnalysisResult;
  quota?: QuotaSummary;
  ai_status?: "success" | "fallback";
  ai?: AiRunInfo;
  error?: string;
};

type AiRunInfo = {
  status: "success" | "fallback";
  mode: string;
  model: string;
  used_fallback: boolean;
  error_message?: string;
};

const emptyItem: MealAnalysisItem = {
  name: "",
  estimated_weight_g: 0,
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0
};

const pendingFoodsStorageKey = "fitlog_pending_foods";
const pendingFoodsNoticeStorageKey = "fitlog_pending_foods_notice";
const foodDraftStorageKey = "fitlog_food_draft";

const foodQualityFilters: Array<{ value: FoodDataQualityLevel | "全部"; label: string }> = [
  { value: "全部", label: "全部可靠性" },
  { value: "high", label: "数据较稳" },
  { value: "medium", label: "需校准份量" },
  { value: "low", label: "优先校准" }
];

type FoodDraft = {
  date: string;
  mealType: MealType;
  imagePath: string | null;
  items: MealAnalysisItem[];
  confidence: Confidence;
  note: string;
};

type SaveFeedback = {
  calorieBalance: number;
  calorieDeficit: number;
  calorieBalanceLow: number;
  calorieBalanceHigh: number;
  assessmentComplete: boolean;
  loggedMainMeals: number;
  proteinGap: number;
  todayCalories: number;
  targetCalories: number;
  goal: string;
  message: string;
};

// Mobile #26: compact rows, no inner scroll box; 12 first, more on demand.
const QUICK_FOOD_PAGE = 8;

export default function FoodPage() {
  const draftHydratedRef = useRef(false);
  const [date, setDate] = useState(todayLocalDate());
  const [mealType, setMealType] = useState<MealType>("午餐");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mealText, setMealText] = useState("");
  // Mobile #3: text entry is folded behind a button so the search is on the first screen.
  const [textOpen, setTextOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [items, setItems] = useState<MealAnalysisItem[]>([]);
  const [confidence, setConfidence] = useState<Confidence>("medium");
  const [note, setNote] = useState("图片估算存在误差，建议根据实际重量手动修正。");
  const [logs, setLogs] = useState<FoodLog[]>(() => readSwrCacheInitial<FoodLog[]>("food:logs", []));
  const [favoriteFoods, setFavoriteFoods] = useState<FavoriteFood[]>(() => readSwrCacheInitial<FavoriteFood[]>("food:favorites", []));
  const [libraryFoods, setLibraryFoods] = useState<FoodLibraryItem[]>(() =>
    readSwrCacheInitial<{ foods: FoodLibraryItem[]; total: number } | null>("food:library::全部:全部", null)?.foods ?? []
  );
  // QA2 #16: render 24 quick foods first (was 120 cards / 2.4k DOM nodes), more on demand.
  const [quickVisible, setQuickVisible] = useState(QUICK_FOOD_PAGE);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryCategory, setLibraryCategory] = useState("全部");
  const [libraryQuality, setLibraryQuality] = useState<FoodDataQualityLevel | "全部">("全部");
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryTotal, setLibraryTotal] = useState(() =>
    readSwrCacheInitial<{ foods: FoodLibraryItem[]; total: number } | null>("food:library::全部:全部", null)?.total ?? 0
  );
  const [selectedLibraryFood, setSelectedLibraryFood] = useState<FoodLibraryItem | null>(null);
  const [quota, setQuota] = useState<QuotaSummary | null>(() => readSwrCacheInitial<QuotaSummary | null>("food:quota", null));
  const [lastAiRun, setLastAiRun] = useState<AiRunInfo | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [nfcFoodBanner, setNfcFoodBanner] = useState<{ key: string; code: string; title: string; summary: string } | null>(null);
  const [savingFavoriteIndex, setSavingFavoriteIndex] = useState<number | null>(null);
  const [deletingFavoriteId, setDeletingFavoriteId] = useState<number | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // QA #19: which action is running, so only that button says 「…中」.
  const [busyAction, setBusyAction] = useState<"" | "image" | "text" | "save">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const totals = useMemo(
    () =>
      items.reduce(
        (sum, item) => ({
          calories: sum.calories + Number(item.calories || 0),
          protein: sum.protein + Number(item.protein || 0),
          carbs: sum.carbs + Number(item.carbs || 0),
          fat: sum.fat + Number(item.fat || 0)
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [items]
  );

  useEffect(() => {
    loadLogs();
    loadQuota();
    loadFavoriteFoods();
    // QA #18: the library is loaded by the search effect below (it runs on mount too).
  }, []);

  useEffect(() => {
    const savedDraft = readFoodDraft();
    const pendingFoods = readPendingFoods();
    const mealFromUrl = new URLSearchParams(window.location.search).get("meal");
    const pendingNotice = window.localStorage.getItem(pendingFoodsNoticeStorageKey) || "";
    if (pendingFoods.length) window.localStorage.removeItem(pendingFoodsStorageKey);
    if (pendingNotice) window.localStorage.removeItem(pendingFoodsNoticeStorageKey);

    const restoredItems = savedDraft?.items ?? [];
    const nextItems = [...restoredItems, ...pendingFoods];

    if (savedDraft) {
      setDate(savedDraft.date);
      setMealType(savedDraft.mealType);
      setImagePath(savedDraft.imagePath);
      setConfidence(savedDraft.confidence);
      setNote(savedDraft.note);
    } else if (isMealType(mealFromUrl)) {
      setMealType(mealFromUrl);
    }

    if (nextItems.length) {
      setItems(nextItems);
      setMessage(pendingNotice || buildDraftRestoreMessage(restoredItems.length, pendingFoods.length));
      setError("");
      if (pendingFoods.length > 0) {
        setEditorOpen(true);
      }
    }

    try {
      const sp = new URLSearchParams(window.location.search);
      const nfcKey = sp.get("nfc");
      if (nfcKey === "shaker_protein") {
        const sticker = findNfcStickerByKey(nfcKey);
        const quickMode = sp.get("quick") || "whey_protein";
        const isDouble = quickMode === "double_whey";
        const proteinItem = {
          name: isDouble ? "乳清蛋白粉（2勺冲泡）" : quickMode === "creatine_bcaa" ? "乳清蛋白粉+一水肌酸5g" : "乳清蛋白粉（1勺冲泡）",
          estimated_weight_g: isDouble ? 60 : 30,
          calories: isDouble ? 240 : 120,
          protein: isDouble ? 48 : 24,
          carbs: isDouble ? 6 : 3,
          fat: isDouble ? 3 : 1.5
        };
        setMealType("加餐");
        setItems([proteinItem]);
        setNote("来自 #09 随身水杯 NFC 贴纸碰一碰补剂秒记");
        setNfcFoodBanner({
          key: nfcKey,
          code: sticker?.code ?? "#09",
          title: sticker?.title ?? "随身水杯 · 蛋白粉/补剂秒记",
          summary: `${proteinItem.name}（${proteinItem.estimated_weight_g}g · ${proteinItem.calories} kcal · 蛋白质 ${proteinItem.protein}g）`
        });
        setMessage(`📳 NFC 感应已触发：已自动加入「${proteinItem.name}」，点击下方按钮即可一键保存！`);
      } else if (nfcKey === "kitchen_meal") {
        const sticker = findNfcStickerByKey(nfcKey);
        const mode = sp.get("mode");
        if (mode === "text") setTextOpen(true);
        setNfcFoodBanner({
          key: nfcKey,
          code: sticker?.code ?? "#10",
          title: sticker?.title ?? "厨房/餐桌 · 三餐拍照识别直达",
          summary: mode === "text" ? "一句话 AI 文字记餐模式已展开" : "三餐拍照 AI 识别入口已就绪，点击下方「拍照/选图」即可自动算热量"
        });
        setMessage("📳 NFC 感应已触发：已为你直达三餐 AI 识别入口！");
      }
    } catch { /* ignore */ }

    draftHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!draftHydratedRef.current) return;

    if (!items.length) {
      window.localStorage.removeItem(foodDraftStorageKey);
      return;
    }

    writeFoodDraft({ date, mealType, imagePath, items, confidence, note });
  }, [confidence, date, imagePath, items, mealType, note]);

  const libraryLoadedOnceRef = useRef(false);
  useEffect(() => {
    // First run loads immediately; later runs are debounced while typing.
    const delay = libraryLoadedOnceRef.current ? 250 : 0;
    libraryLoadedOnceRef.current = true;
    const id = window.setTimeout(() => {
      loadFoodLibrary(libraryQuery, libraryCategory, libraryQuality);
    }, delay);

    return () => window.clearTimeout(id);
  }, [libraryCategory, libraryQuality, libraryQuery]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!editorOpen && !selectedLibraryFood) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [editorOpen, selectedLibraryFood]);

  useEffect(() => {
    if (!items.length) setEditorOpen(false);
  }, [items.length]);

  useBackToClose(editorOpen && items.length > 0, () => setEditorOpen(false));

  async function loadLogs() {
    const cached = readSwrCache<FoodLog[]>("food:logs");
    if (cached) setLogs(cached);
    const response = await fetch(apiPath("/food/logs"));
    const data = await response.json();
    const nextLogs = (data.logs ?? []) as FoodLog[];
    setLogs(nextLogs);
    writeSwrCache("food:logs", nextLogs);
  }

  async function loadQuota() {
    const cached = readSwrCache<QuotaSummary>("food:quota");
    if (cached) setQuota(cached);
    const response = await fetch(apiPath("/quota"));
    const data = await response.json();
    if (response.ok) {
      const nextQuota = (data.quota ?? null) as QuotaSummary | null;
      setQuota(nextQuota);
      if (nextQuota) writeSwrCache("food:quota", nextQuota);
    }
  }

  async function loadFavoriteFoods() {
    const cached = readSwrCache<FavoriteFood[]>("food:favorites");
    if (cached) setFavoriteFoods(cached);
    const response = await fetch(apiPath("/foods/favorites"));
    const data = await response.json();
    if (response.ok) {
      const nextFavs = (data.foods ?? []) as FavoriteFood[];
      setFavoriteFoods(nextFavs);
      writeSwrCache("food:favorites", nextFavs);
    }
  }

  async function loadFoodLibrary(query = libraryQuery, category = libraryCategory, quality = libraryQuality) {
    const cacheKey = `food:library:${query.trim()}:${category}:${quality}`;
    const cached = readSwrCache<{ foods: FoodLibraryItem[]; total: number }>(cacheKey);
    if (cached) {
      setLibraryFoods(cached.foods);
      setLibraryTotal(cached.total);
    } else {
      setLibraryLoading(true);
    }
    try {
      const isDefaultBrowse = !query.trim() && category === "全部" && quality === "全部";
      const params = new URLSearchParams({
        q: query,
        category,
        quality,
        limit: isDefaultBrowse ? "36" : "120"
      });
      const response = await fetch(apiPath(`/foods/library?${params.toString()}`));
      const data = await response.json();
      if (response.ok) {
        const foods = (data.foods ?? []) as FoodLibraryItem[];
        const total = Number.isFinite(data.total) ? data.total : foods.length;
        setLibraryFoods(foods);
        setQuickVisible(QUICK_FOOD_PAGE);
        setLibraryTotal(total);
        writeSwrCache(cacheKey, { foods, total });
      }
    } finally {
      setLibraryLoading(false);
    }
  }

  async function loadSaveFeedback(): Promise<SaveFeedback | null> {
    try {
      const response = await fetch(apiPath("/dashboard"));
      if (!response.ok) return null;

      const data = (await response.json()) as DashboardData;
      writeSwrCache("dashboard", data);
      const calorieBalance = Math.round(data.energy_balance.calorie_balance);
      const calorieDeficit = Math.round(data.energy_balance.calorie_deficit);
      const calorieBalanceLow = Math.round(data.energy_balance.calorie_balance_low);
      const calorieBalanceHigh = Math.round(data.energy_balance.calorie_balance_high);
      const assessmentComplete = data.energy_balance.assessment_status === "complete";
      const loggedMainMeals = data.energy_balance.logged_main_meals;
      const proteinGap = Math.max(0, Math.round(data.energy_balance.protein_gap));
      const todayCalories = Math.round(data.today.calories);
      const targetCalories = Math.round(data.settings.target_calories);
      const goal = data.settings.goal;

      return {
        calorieBalance,
        calorieDeficit,
        calorieBalanceLow,
        calorieBalanceHigh,
        assessmentComplete,
        loggedMainMeals,
        proteinGap,
        todayCalories,
        targetCalories,
        goal,
        message: buildSaveFeedbackMessage({
          calorieBalance,
          calorieDeficit,
          calorieBalanceLow,
          calorieBalanceHigh,
          assessmentComplete,
          loggedMainMeals,
          proteinGap,
          goal,
          remainingCalories: targetCalories - todayCalories
        })
      };
    } catch {
      return null;
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setImagePath(null);
    setLastAiRun(null);
    setSaveFeedback(null);
    setMessage("");
    setError("");
  }

  async function analyzeImage() {
    if (!selectedFile) {
      setError("请先选择一张饮食照片。");
      return;
    }

    setBusy(true);
    setBusyAction("image");
    setError("");
    setMessage("");
    setSaveFeedback(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);
      const response = await fetch(apiPath("/food/analyze"), {
        method: "POST",
        body: formData
      });
      const data = (await response.json()) as AnalyzeResponse & { error?: string };
      if (!response.ok) throw new Error(data.error || "图片分析失败");

      setImagePath(data.imagePath);
      setItems(data.analysis.items);
      setConfidence(data.analysis.meal_summary.confidence);
      setNote(data.analysis.note);
      if (data.quota) setQuota(data.quota);
      setLastAiRun(data.ai ?? null);
      setEditorOpen(true);
      setMessage(
        data.ai_status === "fallback"
          ? "AI 调用失败，已给出本地估算，本次不扣额度。"
          : `真实 AI 已完成识别：${data.ai?.model || "当前视觉模型"}。请按实际重量手动修正后保存。`
      );
    } catch (analyzeError) {
      setError(analyzeError instanceof Error ? analyzeError.message : "图片分析失败");
    } finally {
      setBusy(false);
      setBusyAction("");
    }
  }

  async function analyzeTextMeal() {
    if (mealText.trim().length < 2) {
      setError("请输入要估算的饮食文字。");
      return;
    }

    setBusy(true);
    setBusyAction("text");
    setError("");
    setMessage("");
    setSaveFeedback(null);

    try {
      const response = await fetch(apiPath("/food/text-analyze"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: mealText })
      });
      const data = (await response.json()) as TextAnalyzeResponse;
      if (!response.ok) throw new Error(data.error || "文字估算失败");

      setItems((current) => [...current, ...data.analysis.items]);
      setConfidence(data.analysis.meal_summary.confidence);
      setNote(data.analysis.note);
      if (data.quota) setQuota(data.quota);
      setLastAiRun(data.ai ?? null);
      setMealText("");
      setEditorOpen(true);
      setMessage(
        data.ai_status === "fallback"
          ? "文字 AI 调用失败，已给出本地估算，本次不扣拍照额度。"
          : `文字 AI 已完成估算：${data.ai?.model || "当前文本模型"}。请按实际重量手动修正。`
      );
    } catch (analyzeError) {
      setError(analyzeError instanceof Error ? analyzeError.message : "文字估算失败");
    } finally {
      setBusy(false);
      setBusyAction("");
    }
  }

  async function saveLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveCurrentLog();
  }

  async function saveCurrentLog() {
    if (!items.length) {
      setError("请先分析图片或手动添加食物。");
      return;
    }
    // QA2 #2: same limits as the API, checked before the request so the message shows in the editor.
    const invalid = recordDateError(date) ?? validateFoodItems(items as unknown as Array<Record<string, unknown>>);
    if (invalid) {
      setError(invalid);
      return;
    }

    setBusy(true);
    setBusyAction("save");
    setError("");
    setMessage("");
    setSaveFeedback(null);

    try {
      const response = await fetch(apiPath("/food/logs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          meal_type: mealType,
          image_path: imagePath,
          confidence,
          note,
          items
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存失败");

      const feedback = await loadSaveFeedback();
      setSaveFeedback(feedback);
      setMessage(feedback ? "饮食记录已保存，今日热量差已更新。" : "饮食记录已保存。");
      setItems([]);
      window.localStorage.removeItem(foodDraftStorageKey);
      setSelectedFile(null);
      setImagePath(null);
      setLastAiRun(null);
      setEditorOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      await Promise.all([loadLogs(), loadFavoriteFoods(), loadQuota()]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      setBusy(false);
      setBusyAction("");
    }
  }

  function updateItem(index: number, key: keyof MealAnalysisItem, value: string) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [key]: key === "name" ? value : cleanNumber(value)
            }
          : item
      )
    );
  }

  function addItem() {
    setSaveFeedback(null);
    setItems((current) => [...current, { ...emptyItem, name: "自定义食物" }]);
    setEditorOpen(true);
  }

  function clearDraft() {
    if (!window.confirm("确定清空当前未保存的本餐草稿吗？")) {
      return;
    }

    setItems([]);
    setImagePath(null);
    setSelectedFile(null);
    setLastAiRun(null);
    setSaveFeedback(null);
    setEditorOpen(false);
    setMessage("本餐草稿已清空。");
    setError("");
    window.localStorage.removeItem(foodDraftStorageKey);
  }

  function addFavoriteFood(food: FavoriteFood) {
    setSaveFeedback(null);
    setItems((current) => [
      ...current,
      {
        name: food.name,
        estimated_weight_g: food.estimated_weight_g,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat
      }
    ]);
    setMessage(`已加入常用食物：${food.name}（可在顶部草稿条直接保存或点「改克重」）`);
    setError("");
  }

  async function saveItemAsFavorite(index: number) {
    const item = items[index];
    if (!item) return;

    if (!item.name.trim()) {
      setError("请先填写食物名称，再保存为常用食物。");
      return;
    }

    setSavingFavoriteIndex(index);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/foods/favorites"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存常用食物失败");

      if (Array.isArray(data.foods)) {
        setFavoriteFoods(data.foods);
      } else {
        await loadFavoriteFoods();
      }
      setMessage(`已保存「${item.name.trim()}」为常用食物，下次可直接添加。`);
    } catch (favoriteError) {
      setError(favoriteError instanceof Error ? favoriteError.message : "保存常用食物失败");
    } finally {
      setSavingFavoriteIndex(null);
    }
  }

  async function deleteFavoriteFood(food: FavoriteFood) {
    if (!window.confirm(`删除常用食物「${food.name}」？历史饮食记录不会受影响。`)) return;

    setDeletingFavoriteId(food.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath(`/foods/favorites/${food.id}`), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "删除常用食物失败");

      setFavoriteFoods((current) => current.filter((item) => item.id !== food.id));
      setMessage(`已删除常用食物：${food.name}`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除常用食物失败");
    } finally {
      setDeletingFavoriteId(null);
    }
  }

  function addLibraryFood(food: FoodLibraryItem) {
    addLibraryFoodItem(buildMealItemFromFood(food), food.name);
  }

  function addLibraryFoodItem(item: MealAnalysisItem, sourceName = item.name) {
    setSaveFeedback(null);
    setItems((current) => [
      ...current,
      item
    ]);
    setMessage(`已加入：${sourceName} ${Math.round(item.estimated_weight_g)}g（可在上方汇总条直接保存本餐或点「改克重」）`);
    setError("");
    setSelectedLibraryFood(null);
  }

  function copyFoodLog(log: FoodLog) {
    setSaveFeedback(null);
    setDate(todayLocalDate());
    setMealType(log.meal_type);
    setImagePath(null);
    setSelectedFile(null);
    setItems(log.items.map((item) => ({ ...item })));
    setConfidence(log.confidence);
    setNote(`${log.date} ${log.meal_type} 复制后修正。${log.note ? `原备注：${log.note}` : ""}`);
    setMessage("已复制历史餐次到编辑区，请按今天实际情况修正后保存。");
    setError("");
    setEditorOpen(true);
  }

  function removeItem(index: number) {
    const nextItems = items.filter((_, itemIndex) => itemIndex !== index);
    setItems(nextItems);
    if (!nextItems.length) setEditorOpen(false);
  }

  async function deleteLog(log: FoodLog) {
    if (!window.confirm(`确定删除 ${log.date} ${log.meal_type} 的饮食记录吗？`)) {
      return;
    }

    setDeletingLogId(log.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath(`/food/logs/${log.id}`), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "删除失败");

      setLogs((current) => current.filter((item) => item.id !== log.id));
      setMessage("饮食记录已删除。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    } finally {
      setDeletingLogId(null);
    }
  }

  function renderFoodLibraryQuickAdd({
    title = "基础食物库快捷添加",
    description = "拍照不完整时，可直接补充食物；加入后会打开本餐编辑。",
    limit,
    compact = false,
    withSearch = true
  }: {
    title?: string;
    description?: string;
    limit?: number;
    compact?: boolean;
    withSearch?: boolean;
  } = {}) {
    const visibleFoods = libraryFoods.slice(0, typeof limit === "number" ? limit : quickVisible);
    const moreLoaded = typeof limit === "number" ? 0 : libraryFoods.length - visibleFoods.length;

    return (
    <div className={`quick-section inline-library-section ${compact ? "editor-library-section" : ""}`}>
      <div className="section-head compact">
        <div>
          <h3>{title}</h3>
          {description ? <p>{description}</p> : null}
        </div>
        <Link className="icon-button ghost" href="/foods" aria-label="查看完整食物库">
          <BookOpen size={18} />
        </Link>
      </div>
      {withSearch ? renderLibrarySearch() : null}
      <div className="food-row-list">
        {visibleFoods.length ? (
          visibleFoods.map((food) => (
            <FoodRow food={food} key={food.id} onAdd={addLibraryFood} onOpen={setSelectedLibraryFood} />
          ))
        ) : (
          <p className="empty-text">{libraryLoading ? "正在搜索食物库..." : "没有匹配的食物"}</p>
        )}
      </div>
      {moreLoaded > 0 ? (
        <div className="food-library-more">
          <button className="button secondary" type="button" onClick={() => setQuickVisible((value) => value + QUICK_FOOD_PAGE)}>
            显示更多（已加载 {visibleFoods.length} / {libraryTotal || libraryFoods.length} 项）
          </button>
        </div>
      ) : null}
    </div>
    );
  }

  function renderLibrarySearch(sticky = false) {
    const searchBox = (
      <div className="search-box compact">
        <Search size={17} />
        <input
          type="search"
          enterKeyHint="search"
          value={libraryQuery}
          onChange={(event) => setLibraryQuery(event.target.value)}
          placeholder="搜索米饭、鸡胸、奶茶..."
          aria-label="搜索食物"
        />
      </div>
    );
    const filters = (
      <>
        <select value={libraryCategory} onChange={(event) => setLibraryCategory(event.target.value)} aria-label="食物分类">
          {foodLibraryCategories.map((category) => (
            <option key={category} value={category}>
              {category === "全部" ? "全部分类" : category}
            </option>
          ))}
        </select>
        <select value={libraryQuality} onChange={(event) => setLibraryQuality(event.target.value as FoodDataQualityLevel | "全部")} aria-label="数据可靠性">
          {foodQualityFilters.map((quality) => (
            <option key={quality.value} value={quality.value}>
              {quality.label}
            </option>
          ))}
        </select>
      </>
    );
    // Mobile #3: on the page only the search box sticks under the top bar; filters scroll away.
    if (sticky) {
      return (
        <>
          <div className="food-search-sticky">{searchBox}</div>
          <div className="filter-select-row">{filters}</div>
        </>
      );
    }
    return (
      <div className="library-search">
        {searchBox}
        {filters}
      </div>
    );
  }

  const foodLibraryQuickAdd = renderFoodLibraryQuickAdd({ title: "食物库快捷添加", description: "", withSearch: false });

  return (
    <div className="page-stack">
      <PageHeader title="饮食记录" description="搜索或拍照记一餐，保存前按实际重量修正" />

      {nfcFoodBanner ? (
        <section className="nfc-wakeup-banner" data-testid="nfc-wakeup-banner" role="status">
          <div className="nfc-wakeup-top">
            <div className="nfc-wakeup-title">
              <span>📳 NFC 感应已触发：已自动唤醒【{nfcFoodBanner.code} {nfcFoodBanner.title}】</span>
            </div>
            <button type="button" className="nfc-wakeup-close" onClick={() => setNfcFoodBanner(null)}>✕ 收起</button>
          </div>
          <p className="nfc-wakeup-desc">
            已为你自动准备：<b>{nfcFoodBanner.summary}</b>
          </p>
          {nfcFoodBanner.key === "shaker_protein" && items.length > 0 ? (
            <div className="nfc-wakeup-actions">
              <button
                type="button"
                className="nfc-wakeup-cta"
                data-testid="nfc-food-quick-save"
                disabled={busy}
                onClick={() => saveCurrentLog()}
              >
                {busy ? "保存中..." : `⚡ 一键保存补剂打卡 (${totals.calories} kcal / 蛋白 ${totals.protein}g)`}
              </button>
              <button type="button" className="nfc-tool-btn" onClick={() => setEditorOpen(true)}>
                ✏️ 调整克重/明细
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="panel meal-entry-panel">
        {/* Mobile #3: date + meal on one row, search first (sticky), photo/text as two compact buttons. */}
        <div className="meal-meta-row">
          <label>
            <span>日期</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label>
            <span>餐次</span>
            <select value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
              {mealTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>

        {renderLibrarySearch(true)}

        <div className="meal-capture-row is-3col">
          <input id="meal-image" className="sr-only" type="file" accept="image/*" onChange={handleFileChange} />
          <label className="button secondary small-btn" htmlFor="meal-image">
            <Camera size={16} />
            拍照识别
          </label>
          <button className={`button secondary small-btn${textOpen ? " is-active" : ""}`} type="button" aria-expanded={textOpen} onClick={() => setTextOpen((value) => !value)}>
            <PenLine size={16} />
            文字录入
          </button>
          <button className="button secondary small-btn" type="button" onClick={addItem}>
            <Plus size={16} />
            手动填项
          </button>
        </div>
        {quota ? (
          <p className="quota-line">
            {quota.plan === "guest" ? "游客试用" : quota.plan === "pro" ? "Pro" : "免费"} AI 识别 · 今日剩余 {quota.remaining_today}/{quota.daily_quota} 次
          </p>
        ) : null}

        {previewUrl ? (
          <div className="meal-photo-preview">
            <label htmlFor="meal-image" className="upload-box">
              <img src={previewUrl} alt="饮食照片预览" />
            </label>
            <button className="button primary full" type="button" onClick={analyzeImage} disabled={busy}>
              <UploadCloud size={18} />
              {busyAction === "image" ? "分析中..." : "分析照片"}
            </button>
            <p className="estimate-warning">AI 识别仅为估算值，热量和营养素请根据实际重量手动修正。</p>
          </div>
        ) : null}

        {lastAiRun ? (
          <div className={lastAiRun.used_fallback ? "status-block error" : "status-block"}>
            {lastAiRun.used_fallback ? "已降级为本地 Mock，本次不扣额度" : "真实 AI 识别成功"}
            {lastAiRun.model ? ` · ${lastAiRun.model}` : ""}
            {lastAiRun.error_message ? ` · ${lastAiRun.error_message}` : ""}
          </div>
        ) : null}
        {message ? <div className="inline-message">{message}</div> : null}
        {error ? <ErrorBlock message={error} /> : null}
        {saveFeedback ? (
          <section className={`save-feedback ${!saveFeedback.assessmentComplete ? "incomplete" : saveFeedback.calorieBalance > 0 ? "surplus" : "deficit"}`}>
            <div className="save-feedback-main">
              <span>{saveFeedback.goal}目标 · {saveFeedback.assessmentComplete ? "全天热量估算" : "今日记录进度"}</span>
              <strong>
                {saveFeedback.assessmentComplete
                  ? formatSaveBalanceRange(saveFeedback.calorieBalanceLow, saveFeedback.calorieBalanceHigh)
                  : `${saveFeedback.loggedMainMeals}/3`}
                <small>{saveFeedback.assessmentComplete ? "" : " 顿正餐"}</small>
              </strong>
              <p>{saveFeedback.message}</p>
            </div>
            <div className="save-feedback-grid">
              <div>
                <span>今日摄入</span>
                <strong>{saveFeedback.todayCalories}</strong>
                <small>/ {saveFeedback.targetCalories} kcal</small>
              </div>
              <div>
                <span>蛋白缺口</span>
                <strong>{saveFeedback.proteinGap}</strong>
                <small>g</small>
              </div>
            </div>
            <Link className="button secondary full" href="/">
              查看首页完整建议
            </Link>
          </section>
        ) : null}

        {textOpen ? (
          <div className="quick-section text-estimate-section">
            <div className="section-head compact">
              <div>
                <h3>文字快速录入</h3>
                <p>例如“米饭150g、鸡胸肉200g、无糖豆浆一杯”。</p>
              </div>
              <FileText size={18} />
            </div>
            <textarea
              value={mealText}
              onChange={(event) => setMealText(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="例如：米饭150g、鸡胸肉200g、无糖豆浆一杯"
            />
            <button className="button secondary full" type="button" onClick={analyzeTextMeal} disabled={busy || mealText.trim().length < 2}>
              <Sparkles size={18} />
              {busyAction === "text" ? "估算中..." : "解析文字并加入本餐"}
            </button>
          </div>
        ) : null}

        {/* 置顶本餐草稿汇总条：加入食物后无需滚到底部即可一键保存 */}
        {items.length ? (
          <div className="meal-top-draft-bar" data-testid="meal-top-draft-bar">
            <div className="meal-top-draft-info" onClick={() => setEditorOpen(true)}>
              <strong>已选 {items.length} 项 · {Math.round(totals.calories)} kcal</strong>
              <span>蛋白 {Math.round(totals.protein)}g · 碳水 {Math.round(totals.carbs)}g · 脂肪 {Math.round(totals.fat)}g</span>
            </div>
            <div className="meal-top-draft-actions">
              <button className="mini-action" type="button" onClick={() => setEditorOpen(true)}>
                改克重
              </button>
              <button className="mini-action primary" type="button" onClick={saveCurrentLog} disabled={busy}>
                <Save size={13} /> 保存本餐
              </button>
            </div>
          </div>
        ) : null}

        {/* 常用食物单行胶囊条（若有） */}
        {favoriteFoods.length ? (
          <div className="favorite-food-strip" data-testid="favorite-food-strip">
            <span className="favorite-strip-label"><Star size={13} /> 常用</span>
            <div className="favorite-strip-scroll">
              {favoriteFoods.slice(0, 10).map((food) => (
                <button
                  key={food.id}
                  type="button"
                  className="favorite-chip"
                  onClick={() => addFavoriteFood(food)}
                >
                  <strong>{food.name}</strong>
                  <span>{Math.round(food.calories)}kcal</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {foodLibraryQuickAdd}
      </section>

      {items.length ? (
        <section className="panel meal-draft-panel">
          <div className="section-head compact">
            <div>
              <h2>本餐草稿</h2>
              <p>已生成 {items.length} 项估算，打开后修正并保存。</p>
            </div>
            <button className="icon-button" type="button" onClick={() => setEditorOpen(true)} aria-label="打开本餐估算">
              <FileText size={18} />
            </button>
          </div>

          <div className="macro-summary compact">
            <strong>{Math.round(totals.calories)}<small>kcal</small></strong>
            <span>蛋白 {Math.round(totals.protein)}g</span>
            <span>碳水 {Math.round(totals.carbs)}g</span>
            <span>脂肪 {Math.round(totals.fat)}g</span>
          </div>

          <div className="draft-food-strip">
            {items.slice(0, 4).map((item, index) => {
              const health = classifyFoodHealth(item);
              return (
                <span key={`${item.name}-${index}`}>
                  {item.name || "未命名"}
                  <HealthDot info={health} />
                </span>
              );
            })}
            {items.length > 4 ? <span>+{items.length - 4}</span> : null}
          </div>

          <div className="draft-action-row">
            <button className="button primary full" type="button" onClick={saveCurrentLog} disabled={busy || !items.length}>
              <Save size={18} />
              保存饮食
            </button>
            <button className="button secondary full" type="button" onClick={() => setEditorOpen(true)}>
              <FileText size={18} />
              编辑本餐
            </button>
            <button className="button secondary full" type="button" onClick={clearDraft}>
              <Trash2 size={18} />
              清空草稿
            </button>
          </div>
        </section>
      ) : null}

      <details className="panel dashboard-details compact-fold" data-testid="food-favorites-fold">
        <summary>
          <span>⭐ 管理常用食物与自定义食物 ({favoriteFoods.length})</span>
          <small>点击展开</small>
        </summary>
        <div className="dashboard-details-body">
          <div className="section-head compact-in-fold">
            <p className="muted-inline">保存过的食物会自动沉淀；也可直接添加自定义食物</p>
            <button className="button secondary small-btn" type="button" onClick={addItem} aria-label="添加食物">
              <Plus size={15} /> 添加自定义
            </button>
          </div>

        {favoriteFoods.length ? (
          <div className="quick-section">
            <div className="section-head compact">
              <div>
                <h3>常用食物</h3>
                <p>保存过的食物会自动沉淀到这里</p>
              </div>
              <Star size={18} />
            </div>
            <div className="quick-grid">
              {favoriteFoods.slice(0, 8).map((food) => {
                const health = classifyFoodHealth(food);
                return (
                  <article className="quick-food-card favorite-food-card" key={food.id}>
                    <button className="quick-food-main" type="button" onClick={() => addFavoriteFood(food)}>
                      <div className="quick-food-top">
                        <strong>{food.name}</strong>
                        <HealthBadge info={health} />
                      </div>
                      <span>{Math.round(food.calories)} kcal · {Math.round(food.estimated_weight_g)}g</span>
                      <small className="food-health-reason">{health.health_reason}</small>
                    </button>
                    <div className="quick-food-actions">
                      <button className="mini-action primary" type="button" onClick={() => addFavoriteFood(food)}>
                        加入
                      </button>
                      <button
                        className="mini-action danger"
                        type="button"
                        onClick={() => deleteFavoriteFood(food)}
                        disabled={deletingFavoriteId === food.id}
                      >
                        <Trash2 size={13} />
                        {deletingFavoriteId === food.id ? "删除中" : "删除"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="quick-section empty-quick-section">
            <p>还没有常用食物。保存几次饮食记录后，这里会自动出现高频食物。</p>
            <button className="button secondary full" type="button" onClick={addItem}>
              <Plus size={18} />
              添加自定义食物
            </button>
          </div>
        )}
        </div>
      </details>

      {editorOpen && items.length ? (
        <div className="meal-editor-overlay" role="dialog" aria-modal="true" aria-label="本餐估算编辑">
          <button className="meal-editor-backdrop" type="button" onClick={() => setEditorOpen(false)} aria-label="关闭本餐估算" />
          <form className="meal-editor-sheet" onSubmit={saveLog} noValidate>
            <div className="meal-editor-header">
              <div>
                <h2>本餐估算</h2>
                <p>这些都是估算值，保存前按实际重量修正。</p>
              </div>
              <div className="meal-editor-header-actions">
                <button className="icon-button ghost" type="button" onClick={() => setEditorOpen(false)} aria-label="关闭">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="meal-editor-content">
              <div className="macro-summary">
                <strong>{Math.round(totals.calories)}<small>kcal</small></strong>
                <span>蛋白 {Math.round(totals.protein)}g</span>
                <span>碳水 {Math.round(totals.carbs)}g</span>
                <span>脂肪 {Math.round(totals.fat)}g</span>
              </div>

              <div className="food-edit-list">
                {items.map((item, index) => {
                  const health = classifyFoodHealth(item);
                  return (
                    <div className="food-edit-card" key={`${item.name}-${index}`}>
                      <div className="item-card-head">
                        <input
                          aria-label="食物名称"
                          value={item.name}
                          onChange={(event) => updateItem(index, "name", event.target.value)}
                          placeholder="食物名称"
                        />
                        <button className="icon-button ghost" type="button" onClick={() => removeItem(index)} aria-label="删除食物">
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="item-health-row">
                        <HealthBadge info={health} />
                        <span>{health.health_reason}</span>
                      </div>
                      <div className="nutrition-grid">
                        <NumberField label="重量g" max={FOOD_ITEM_LIMITS.estimated_weight_g.max} value={item.estimated_weight_g} onChange={(value) => updateItem(index, "estimated_weight_g", value)} />
                        <NumberField label="热量" max={FOOD_ITEM_LIMITS.calories.max} value={item.calories} onChange={(value) => updateItem(index, "calories", value)} />
                        <NumberField label="蛋白" max={FOOD_ITEM_LIMITS.protein.max} value={item.protein} onChange={(value) => updateItem(index, "protein", value)} />
                        <NumberField label="碳水" max={FOOD_ITEM_LIMITS.carbs.max} value={item.carbs} onChange={(value) => updateItem(index, "carbs", value)} />
                        <NumberField label="脂肪" max={FOOD_ITEM_LIMITS.fat.max} value={item.fat} onChange={(value) => updateItem(index, "fat", value)} />
                      </div>
                      <div className="item-save-row">
                        <span>数值修正后可保存为常用食物，之后不用重复改。</span>
                        <button className="mini-action primary" type="button" onClick={() => saveItemAsFavorite(index)} disabled={savingFavoriteIndex === index}>
                          <Star size={14} />
                          {savingFavoriteIndex === index ? "保存中" : "保存为常用"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {renderFoodLibraryQuickAdd({
                title: "继续补充食物",
                description: "在编辑面板里直接搜索并加入，当前估算不会丢失。",
                limit: 12,
                compact: true
              })}

              <label>
                <span>备注</span>
                <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} />
              </label>
            </div>

            {error ? <div className="meal-editor-error"><ErrorBlock message={error} /></div> : null}
            <div className="meal-editor-actions">
              <button className="button secondary" type="button" onClick={addItem} aria-label="添加食物">
                <Plus size={18} />
                <span className="label-long">添加食物</span>
              </button>
              <Link className="button secondary" href="/foods" aria-label="完整食物库">
                <BookOpen size={18} />
                <span className="label-long">完整食物库</span>
              </Link>
              <button className="button primary" type="submit" disabled={busy || !items.length}>
                <Save size={18} />
                保存饮食
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>历史饮食</h2>
            <p>最近 30 条记录</p>
          </div>
        </div>
        <div className="list-stack">
          {logs.length ? (
            logs.map((log) => (
              <div className="history-card" key={log.id}>
                {log.image_path ? <img src={assetPath(log.image_path)} alt="" /> : null}
                <div>
                  <strong>{log.date} · {log.meal_type}</strong>
                  <span>{log.items.map((item) => item.name).join("、")}</span>
                  <small>估算修正后：{Math.round(log.total_calories)} kcal · P {Math.round(log.total_protein)}g · C {Math.round(log.total_carbs)}g · F {Math.round(log.total_fat)}g</small>
                </div>
                <div className="history-actions">
                  <button className="mini-action" type="button" onClick={() => copyFoodLog(log)}>
                    <Copy size={15} />
                    复制
                  </button>
                  <button className="mini-action danger" type="button" onClick={() => deleteLog(log)} disabled={deletingLogId === log.id}>
                    <Trash2 size={15} />
                    删除
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-text">还没有保存饮食记录</p>
          )}
        </div>
      </section>

      {selectedLibraryFood ? (
        <FoodDetailModal food={selectedLibraryFood} onAdd={addLibraryFoodItem} onClose={() => setSelectedLibraryFood(null)} />
      ) : null}
    </div>
  );
}

function HealthBadge({ info }: { info: FoodHealthInfo }) {
  return <span className={`health-badge ${info.health_level}`}>{info.health_label}</span>;
}

function HealthDot({ info }: { info: FoodHealthInfo }) {
  return <i className={`health-dot ${info.health_level}`} aria-label={info.health_label} />;
}

function NumberField({
  label,
  value,
  onChange,
  max
}: {
  label: string;
  value: number;
  onChange: (value: string) => void;
  max?: number;
}) {
  return (
    <label>
      <span>{label}</span>
      <input type="number" inputMode="decimal" min="0" max={max} step="0.1" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function cleanNumber(value: string) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : 0;
}

function buildSaveFeedbackMessage({
  calorieBalance,
  calorieDeficit,
  calorieBalanceLow,
  calorieBalanceHigh,
  assessmentComplete,
  loggedMainMeals,
  proteinGap,
  goal,
  remainingCalories
}: {
  calorieBalance: number;
  calorieDeficit: number;
  calorieBalanceLow: number;
  calorieBalanceHigh: number;
  assessmentComplete: boolean;
  loggedMainMeals: number;
  proteinGap: number;
  goal: string;
  remainingCalories: number;
}) {
  const proteinText = proteinGap > 0 ? `蛋白还差约 ${proteinGap}g` : "蛋白目标已基本达成";

  if (!assessmentComplete) {
    const calorieText =
      remainingCalories >= 0
        ? `目标内还可摄入约 ${remainingCalories} kcal`
        : `当前已超过摄入目标约 ${Math.abs(remainingCalories)} kcal`;
    return `已记录 ${loggedMainMeals}/3 顿正餐，${calorieText}，${proteinText}。继续补齐餐食后再判断全天缺口。`;
  }

  if (goal === "增肌") {
    const targetSurplus = 250;
    if (calorieBalance < targetSurplus) {
      return `距离温和增肌盈余还差约 ${targetSurplus - calorieBalance} kcal，${proteinText}。后续优先补充高蛋白主食或低脂肉蛋奶。`;
    }

    return `今天已达到增肌所需热量盈余，${proteinText}。后续保持蛋白质量，避免继续堆高油脂零食。`;
  }

  if (goal === "减脂") {
    if (calorieBalance <= 0) {
      return `今天热量缺口约 ${calorieDeficit} kcal，${proteinText}。晚餐建议优先选瘦肉、鱼、豆腐和高纤维蔬菜。`;
    }

    return `今天暂时热量盈余约 ${calorieBalance} kcal，${proteinText}。下一餐建议减少高油主食，增加清淡蛋白和蔬菜。`;
  }

  if (Math.abs(calorieBalance) <= 200) {
    return `今天接近维持区间，${proteinText}。保持规律训练和稳定饮食即可。`;
  }

  return calorieBalance > 0
    ? `今天热量盈余约 ${calorieBalance} kcal，${proteinText}。维持目标下建议下一餐清淡一些。`
    : `今天热量缺口约 ${calorieDeficit} kcal，${proteinText}。维持目标下可适量补充正餐蛋白。`;
}

function formatSaveBalanceRange(low: number, high: number) {
  if (high <= 0) return `缺口 ${Math.abs(high)}–${Math.abs(low)} kcal`;
  if (low >= 0) return `盈余 ${low}–${high} kcal`;
  return `约 ${low}～+${high} kcal`;
}

function readPendingFoods(): MealAnalysisItem[] {
  try {
    const raw = window.localStorage.getItem(pendingFoodsStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMealAnalysisItem);
  } catch {
    return [];
  }
}

function readFoodDraft(): FoodDraft | null {
  try {
    const raw = window.localStorage.getItem(foodDraftStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FoodDraft>;
    const items = Array.isArray(parsed.items) ? parsed.items.filter(isMealAnalysisItem) : [];
    if (!items.length) return null;

    return {
      date: typeof parsed.date === "string" ? parsed.date : todayLocalDate(),
      mealType: isMealType(parsed.mealType) ? parsed.mealType : "午餐",
      imagePath: typeof parsed.imagePath === "string" ? parsed.imagePath : null,
      items,
      confidence: isConfidence(parsed.confidence) ? parsed.confidence : "medium",
      note: typeof parsed.note === "string" ? parsed.note : "图片估算存在误差，建议根据实际重量手动修正。"
    };
  } catch {
    return null;
  }
}

function writeFoodDraft(draft: FoodDraft) {
  window.localStorage.setItem(foodDraftStorageKey, JSON.stringify(draft));
}

function buildDraftRestoreMessage(restoredCount: number, pendingCount: number) {
  if (restoredCount && pendingCount) {
    return `已恢复未保存草稿，并从食物库加入 ${pendingCount} 项。`;
  }

  if (pendingCount) {
    return `已从食物库加入 ${pendingCount} 项，请按实际份量修正。`;
  }

  return "已恢复未保存的本餐草稿。";
}

function isMealType(value: unknown): value is MealType {
  return typeof value === "string" && mealTypes.includes(value as MealType);
}

function isConfidence(value: unknown): value is Confidence {
  return value === "low" || value === "medium" || value === "high";
}

function isMealAnalysisItem(value: unknown): value is MealAnalysisItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<MealAnalysisItem>;
  return typeof item.name === "string" && ["estimated_weight_g", "calories", "protein", "carbs", "fat"].every((key) => typeof item[key as keyof MealAnalysisItem] === "number");
}

function useFallbackFoodImage(event: SyntheticEvent<HTMLImageElement>, food: FoodLibraryItem) {
  const fallback = buildFoodFallbackImageUrl(food);
  if (!event.currentTarget.src.endsWith(fallback)) {
    event.currentTarget.src = fallback;
  }
}

function FoodDetailModal({
  food,
  onAdd,
  onClose
}: {
  food: FoodLibraryItem;
  onAdd: (item: MealAnalysisItem, sourceName?: string) => void;
  onClose: () => void;
}) {
  const [portionG, setPortionG] = useState(food.estimated_weight_g || food.default_weight_g || 100);
  const portionItem = buildMealItemFromFood(food, portionG);
  const sourceInfo = getFoodSourceInfo(food.source, food.category);
  useBackToClose(true, onClose);

  return (
    <div className="detail-modal-overlay" role="dialog" aria-modal="true" aria-label={`${food.name} 详情`}>
      <button className="detail-modal-backdrop" type="button" onClick={onClose} aria-label="关闭食物详情" />
      <article className="food-detail-modal">
        <div className="food-detail-image">
          <img src={assetPath(food.image_url)} alt={`${food.name} 图示`} onError={(event) => useFallbackFoodImage(event, food)} />
          <button className="icon-button ghost" type="button" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="food-detail-body">
          <div className="food-library-head">
            <div>
              <h2>{food.name}</h2>
              <p>{food.category} · 默认份量 {Math.round(food.default_weight_g)}g，可按实际份量调整</p>
            </div>
            <HealthBadge info={food} />
          </div>

          <div className="portion-control">
            <label>
              <span>本次食用重量</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="10"
                value={portionG}
                onChange={(event) => setPortionG(cleanPositiveNumber(event.target.value, food.default_weight_g || 100))}
              />
            </label>
            <div className="portion-presets">
              {[50, 100, food.default_weight_g, 200].map((value, index) => (
                <button className="mini-action" type="button" key={`${value}-${index}`} onClick={() => setPortionG(round1(value))}>
                  {Math.round(value)}g
                </button>
              ))}
            </div>
          </div>

          <div className="detail-macro-grid">
            <div className="macro-calories">
              <span>本份热量</span>
              <strong>{Math.round(portionItem.calories)} kcal</strong>
            </div>
            <div>
              <span>蛋白质</span>
              <strong>{round(portionItem.protein)}g</strong>
            </div>
            <div>
              <span>碳水</span>
              <strong>{round(portionItem.carbs)}g</strong>
            </div>
            <div>
              <span>脂肪</span>
              <strong>{round(portionItem.fat)}g</strong>
            </div>
          </div>

          <div className="food-per100-grid">
            <div>
              <span>每 100g</span>
              <strong>{Math.round(food.calories_per_100g)} kcal</strong>
            </div>
            <div>
              <span>蛋白</span>
              <strong>{round(food.protein_per_100g)}g</strong>
            </div>
            <div>
              <span>碳水</span>
              <strong>{round(food.carbs_per_100g)}g</strong>
            </div>
            <div>
              <span>脂肪</span>
              <strong>{round(food.fat_per_100g)}g</strong>
            </div>
          </div>
          <FoodExtraNutrients food={food} portionG={portionG} />

          <div className={`food-advice-box ${food.health_level}`}>
            <strong>减脂建议</strong>
            <p>{food.health_reason}</p>
          </div>
          <div className="food-source-note detail">
            <strong>{sourceInfo.label}</strong>
            <p>{sourceInfo.note}</p>
          </div>
          <div className={`food-quality-note detail ${food.data_quality_level}`}>
            <strong>{food.data_quality_label}</strong>
            <p>{food.calibration_hint}</p>
          </div>
          {food.aliases ? <p className="food-aliases">别名：{food.aliases}</p> : null}

          <div className="food-card-actions sticky">
            <button className="button secondary" type="button" onClick={onClose}>
              关闭
            </button>
            <button className="button primary" type="button" onClick={() => onAdd(portionItem, food.name)}>
              <Plus size={17} />
              加入本餐
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}

function buildMealItemFromFood(food: FoodLibraryItem, grams = food.estimated_weight_g || food.default_weight_g || 100): MealAnalysisItem {
  const weight = Math.max(0, round1(grams));
  const factor = weight / 100;
  return {
    name: food.name,
    estimated_weight_g: weight,
    calories: round1(food.calories_per_100g * factor),
    protein: round1(food.protein_per_100g * factor),
    carbs: round1(food.carbs_per_100g * factor),
    fat: round1(food.fat_per_100g * factor)
  };
}

function cleanPositiveNumber(value: string, fallback: number) {
  const nextValue = Number(value);
  return Number.isFinite(nextValue) && nextValue >= 0 ? round1(nextValue) : fallback;
}

function round(value: number) {
  return Number.isInteger(value) ? value : value.toFixed(1);
}
