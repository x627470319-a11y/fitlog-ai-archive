"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Apple, Database, HardDriveDownload, KeyRound, Link2, Plus, RefreshCw, Save, Search, Shield, Sparkles, Trash2, UserCheck, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { apiPath } from "@/lib/shared/basePath";
import type { AdminOverview, AdminUser, AiMode, AiSettings, AiUsageLog, FoodLibraryItem, FoodNutritionSource, InviteCode, PasswordResetRequest, PublicUser, SystemBackup } from "@/lib/shared/types";
import { aiModes, foodLibraryCategories } from "@/lib/shared/types";

type AiSettingsForm = AiSettings & {
  api_key: string;
  clear_api_key: boolean;
  text_api_key: string;
  text_clear_api_key: boolean;
};

type AiTestResult = {
  ai: {
    status: "success" | "fallback";
    mode: AiMode;
    model: string;
    used_fallback: boolean;
    error_message: string;
    duration_ms: number;
  };
  analysis: {
    meal_summary: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      confidence: string;
    };
    items: Array<{
      name: string;
      estimated_weight_g: number;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }>;
    note: string;
  };
};

type FoodLibraryEditForm = {
  id: number;
  name: string;
  category: string;
  aliases: string;
  image_url: string;
  default_weight_g: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  source: FoodNutritionSource | string;
  admin_locked: boolean;
  is_custom: boolean;
};

const aiModeLabels: Record<AiMode, string> = {
  mock: "本地 Mock",
  openai: "OpenAI 官方",
  "openai-compatible": "OpenAI 兼容接口"
};

const foodSourceLabels: Record<FoodNutritionSource, string> = {
  reference_food_database: "数据库参考",
  prepared_food_estimate: "菜品估算",
  packaged_average: "包装均值",
  condiment_estimate: "油脂调味估算",
  builtin_estimate: "内置估算",
  usda_fdc: "USDA FoodData Central"
};

const foodSourceOptions = Object.entries(foodSourceLabels) as Array<[FoodNutritionSource, string]>;
const foodCalibrationFilters = [
  { value: "all", label: "全部状态" },
  { value: "priority", label: "优先校准" },
  { value: "locked", label: "已校准" },
  { value: "custom", label: "自定义" }
];

export default function AdminPage() {
  const [me, setMe] = useState<PublicUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [usageLogs, setUsageLogs] = useState<AiUsageLog[]>([]);
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>([]);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [backups, setBackups] = useState<SystemBackup[]>([]);
  const [aiSettings, setAiSettings] = useState<AiSettingsForm | null>(null);
  const [adminFoods, setAdminFoods] = useState<FoodLibraryItem[]>([]);
  const [foodQuery, setFoodQuery] = useState("");
  const [foodCategory, setFoodCategory] = useState("全部");
  const [foodCalibration, setFoodCalibration] = useState("all");
  const [foodEditor, setFoodEditor] = useState<FoodLibraryEditForm | null>(null);
  const [inviteForm, setInviteForm] = useState({
    label: "亲友 Pro 内测",
    intended_email: "",
    pro_days: 365,
    expires_days: 7,
    max_redemptions: 1
  });
  const [generatedCode, setGeneratedCode] = useState("");
  const [generatedRegisterUrl, setGeneratedRegisterUrl] = useState("");
  const [generatedResetUrl, setGeneratedResetUrl] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [publicBaseUrlIsLocal, setPublicBaseUrlIsLocal] = useState(false);
  const [publicBaseUrlConfigured, setPublicBaseUrlConfigured] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<AiTestResult | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadAdminFoods(foodQuery, foodCategory, foodCalibration).catch((foodError) => {
        setError(foodError instanceof Error ? foodError.message : "食物库加载失败");
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [foodQuery, foodCategory, foodCalibration]);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [meResponse, usersResponse, invitesResponse, usageResponse, aiResponse, foodsResponse, passwordResetsResponse] = await Promise.all([
        fetch(apiPath("/auth/me")),
        fetch(apiPath("/admin/users")),
        fetch(apiPath("/admin/invites")),
        fetch(apiPath("/admin/ai-usage")),
        fetch(apiPath("/settings/ai")),
        fetch(apiPath("/admin/foods?limit=80")),
        fetch(apiPath("/admin/password-resets"))
      ]);

      const [overviewResponse, backupsResponse] = await Promise.all([
        fetch(apiPath("/admin/overview")),
        fetch(apiPath("/admin/backups"))
      ]);

      if (!usersResponse.ok || !invitesResponse.ok || !usageResponse.ok || !aiResponse.ok || !foodsResponse.ok || !passwordResetsResponse.ok || !overviewResponse.ok || !backupsResponse.ok) {
        throw new Error("后台数据加载失败，请确认当前账号是管理员。");
      }

      const meData = await meResponse.json();
      const usersData = await usersResponse.json();
      const invitesData = await invitesResponse.json();
      const usageData = await usageResponse.json();
      const aiData = await aiResponse.json();
      const foodsData = await foodsResponse.json();
      const passwordResetsData = await passwordResetsResponse.json();
      const overviewData = await overviewResponse.json();
      const backupsData = await backupsResponse.json();

      setMe(meData.user);
      setUsers(usersData.users ?? []);
      setInvites(invitesData.invites ?? []);
      setUsageLogs(usageData.logs ?? []);
      setAdminFoods(foodsData.foods ?? []);
      setPasswordResetRequests(passwordResetsData.requests ?? []);
      setOverview(overviewData.overview ?? null);
      setPublicBaseUrl(overviewData.public_base_url ?? "");
      setPublicBaseUrlIsLocal(Boolean(overviewData.public_base_url_is_local));
      setPublicBaseUrlConfigured(Boolean(overviewData.public_base_url_configured));
      setBackups(backupsData.backups ?? []);
      setAiSettings({
        ...aiData.ai_settings,
        api_key: "",
        clear_api_key: false,
        text_api_key: "",
        text_clear_api_key: false
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "后台数据加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function loadAdminFoods(query = foodQuery, category = foodCategory, calibration = foodCalibration) {
    const params = new URLSearchParams({
      q: query,
      category,
      calibration,
      limit: "80"
    });
    const response = await fetch(apiPath(`/admin/foods?${params.toString()}`));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "食物库加载失败");
    setAdminFoods(data.foods ?? []);
  }

  function newFoodForm(): FoodLibraryEditForm {
    return {
      id: 0,
      name: "",
      category: "主食",
      aliases: "",
      image_url: "",
      default_weight_g: 100,
      calories_per_100g: 0,
      protein_per_100g: 0,
      carbs_per_100g: 0,
      fat_per_100g: 0,
      source: "builtin_estimate",
      admin_locked: true,
      is_custom: true
    };
  }

  async function createBackup() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/admin/backups"), { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.backup?.error_message || data.error || "备份失败");
      setMessage("数据库备份已创建。");
      await loadAll();
    } catch (backupError) {
      setError(backupError instanceof Error ? backupError.message : "备份失败");
    } finally {
      setBusy(false);
    }
  }

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setGeneratedCode("");
    setGeneratedRegisterUrl("");

    try {
      const response = await fetch(apiPath("/admin/invites"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inviteForm)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "邀请码生成失败");
      setGeneratedCode(data.code);
      setGeneratedRegisterUrl(data.register_url ?? "");
      setPublicBaseUrl(data.public_base_url ?? publicBaseUrl);
      setPublicBaseUrlIsLocal(Boolean(data.public_base_url_is_local));
      setPublicBaseUrlConfigured(Boolean(data.public_base_url_configured));
      setMessage("邀请码已生成。这个明文码只显示一次。");
      await loadAll();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "邀请码生成失败");
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvite(id: number) {
    await fetch(apiPath(`/admin/invites/${id}/revoke`), { method: "POST" });
    await loadAll();
  }

  async function grantPro(userId: number) {
    await fetch(apiPath(`/admin/users/${userId}/entitlements`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days: 365 })
    });
    await loadAll();
  }

  async function revokeEntitlement(id: number) {
    await fetch(apiPath(`/admin/entitlements/${id}/revoke`), { method: "POST" });
    await loadAll();
  }

  async function issuePasswordReset(requestId: number) {
    setBusy(true);
    setError("");
    setMessage("");
    setGeneratedResetUrl("");
    try {
      const response = await fetch(apiPath(`/admin/password-resets/${requestId}/issue`), { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "重置链接生成失败");
      setGeneratedResetUrl(data.reset_url);
      setMessage("一次性重置链接已生成，请安全地发给对应用户。链接 30 分钟后失效。");
      await loadAll();
    } catch (issueError) {
      setError(issueError instanceof Error ? issueError.message : "重置链接生成失败");
    } finally {
      setBusy(false);
    }
  }

  async function saveAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!aiSettings) return;
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath("/settings/ai"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: aiSettings.mode,
          base_url: aiSettings.base_url,
          model: aiSettings.model,
          api_key: aiSettings.api_key,
          clear_api_key: aiSettings.clear_api_key,
          text_mode: aiSettings.text_mode,
          text_base_url: aiSettings.text_base_url,
          text_model: aiSettings.text_model,
          text_api_key: aiSettings.text_api_key,
          text_clear_api_key: aiSettings.text_clear_api_key
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存失败");
      setAiSettings({ ...data.ai_settings, api_key: "", clear_api_key: false, text_api_key: "", text_clear_api_key: false });
      setAiTestResult(null);
      setMessage("AI 平台配置已保存。");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function testImageAi() {
    setBusy(true);
    setError("");
    setMessage("");
    setAiTestResult(null);

    try {
      const response = await fetch(apiPath("/admin/ai-test"), { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI 自测失败");
      setAiTestResult(data);
      setMessage(data.ai?.used_fallback ? "视觉模型自测未通过，已降级到本地 Mock。" : "视觉模型自测通过。");
      await loadAll();
    } catch (testError) {
      setError(testError instanceof Error ? testError.message : "AI 自测失败");
    } finally {
      setBusy(false);
    }
  }

  function editFood(food: FoodLibraryItem) {
    setFoodEditor({
      id: food.id,
      name: food.name,
      category: food.category,
      aliases: food.aliases,
      image_url: food.photo_url ?? (food.image_url.startsWith("/api/food-library/image") || food.image_url.includes("/food-media/icons/") ? "" : food.image_url),
      default_weight_g: food.default_weight_g,
      calories_per_100g: food.calories_per_100g,
      protein_per_100g: food.protein_per_100g,
      carbs_per_100g: food.carbs_per_100g,
      fat_per_100g: food.fat_per_100g,
      source: food.source,
      admin_locked: food.admin_locked,
      is_custom: food.is_custom
    });
    setMessage("");
    setError("");
  }

  function startNewFood() {
    setFoodEditor(newFoodForm());
    setMessage("");
    setError("");
  }

  function updateFoodEditor<K extends keyof FoodLibraryEditForm>(key: K, value: FoodLibraryEditForm[K]) {
    if (!foodEditor) return;
    setFoodEditor({ ...foodEditor, [key]: value });
  }

  async function saveFoodLibraryItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!foodEditor) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const isNewFood = foodEditor.id === 0;
      const response = await fetch(apiPath(isNewFood ? "/admin/foods" : `/admin/foods/${foodEditor.id}`), {
        method: isNewFood ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(foodEditor)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存食物数据失败");

      setMessage(`${isNewFood ? "已新增" : "已更新"}食物库：${data.food?.name ?? foodEditor.name}`);
      if (isNewFood && data.food?.name) {
        setFoodQuery(data.food.name);
        setFoodCategory("全部");
        await loadAdminFoods(data.food.name, "全部");
      } else {
        await loadAdminFoods();
      }
      if (data.food) editFood(data.food);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存食物数据失败");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAdminFood() {
    if (!foodEditor || foodEditor.id === 0) {
      setFoodEditor(null);
      return;
    }

    if (!window.confirm(`删除食物库条目「${foodEditor.name}」？这不会删除历史饮食记录，但会影响后续搜索和快捷添加。`)) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(apiPath(`/admin/foods/${foodEditor.id}`), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "删除食物失败");
      setMessage(`已删除食物库条目：${foodEditor.name}`);
      setFoodEditor(null);
      await loadAdminFoods();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除食物失败");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock label="正在加载管理员后台..." />;

  return (
    <div className="page-stack">
      <PageHeader
        title="管理员后台"
        description={me ? `${me.email} · ${me.role}` : "邀请码、用户权益和 AI 成本控制"}
        action={
          <button className="icon-button primary" onClick={loadAll} aria-label="刷新后台数据">
            <RefreshCw size={16} />
          </button>
        }
      />

      {error ? <ErrorBlock message={error} /> : null}
      {message ? <div className="inline-message">{message}</div> : null}

<nav className="panel" aria-label="管理任务导航" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><a className="mini-action" href="#admin-overview">运营概览</a><a className="mini-action" href="#admin-backups">数据库备份</a><a className="mini-action" href="#admin-foods">食物库数据校准</a><a className="mini-action" href="#admin-invite-create">生成特邀 Pro 邀请码</a><a className="mini-action" href="#admin-users">用户与 Pro 权益</a><a className="mini-action" href="#admin-password-resets">密码重置申请</a><a className="mini-action" href="#admin-ai-settings">平台 AI Key</a><a className="mini-action" href="#admin-invites">邀请码记录</a><a className="mini-action" href="#admin-ai-usage">AI 使用记录</a></nav>
      <section className="panel">
        <div className="section-head">
          <div>
            <h2>燃记教练计划（内测）</h2>
            <p>管理教练、计划内容，以及教练实拍等内测能力名单。已开放计划可供登录账号使用。</p>
          </div>
          <Link className="button secondary" href="/admin/programs">管理</Link>
        </div>
      </section>

      {overview ? (
        <>
          <section className="metric-grid">
            <div className="metric-card tone-green">
              <span>总用户</span>
              <strong>{overview.users.total}<small>人</small></strong>
            </div>
            <div className="metric-card">
              <span>今日活跃</span>
              <strong>{overview.users.active_today}<small>人</small></strong>
            </div>
            <div className="metric-card tone-orange">
              <span>Pro 用户</span>
              <strong>{overview.users.pro_active}<small>人</small></strong>
            </div>
            <div className="metric-card tone-dark">
              <span>今日 AI</span>
              <strong>{overview.ai.today_charged}<small>次扣额</small></strong>
            </div>
          </section>

          <section className="panel">
            <div className="section-head">
              <div>
                <h2 id="admin-overview" style={{ scrollMarginTop: 100 }}>运营概览</h2>
                <p>近 7 天记录和 AI 状态，用来判断内测是否稳定。</p>
              </div>
              <Activity size={20} />
            </div>
            <div className="admin-overview-grid">
              <div>
                <span>今日饮食 / 训练</span>
                <strong>{overview.records.food_today} / {overview.records.training_today}</strong>
              </div>
              <div>
                <span>近 7 天饮食 / 训练</span>
                <strong>{overview.records.food_7d} / {overview.records.training_7d}</strong>
              </div>
              <div>
                <span>今日成功 / 降级 / 失败</span>
                <strong>{overview.ai.today_success} / {overview.ai.today_fallback} / {overview.ai.today_failed}</strong>
              </div>
              <div>
                <span>预估 AI 成本</span>
                <strong>¥{overview.ai.estimated_cost_cny_today} / ¥{overview.ai.estimated_cost_cny_7d}</strong>
              </div>
              <div>
                <span>数据库</span>
                <strong>{overview.system.database_ok ? "正常" : "异常"}</strong>
              </div>
            </div>
            <p className="estimate-note">
              成本按每次扣额 ¥{overview.ai.cost_per_recognition_cny} 估算，可用 FITLOG_AI_COST_PER_RECOGNITION_CNY 调整。
            </p>
            <div className="mini-usage-row">
              {overview.ai.last_7d.map((day) => (
                <div key={day.date}>
                  <span style={{ height: `${Math.max(8, Math.min(86, day.total * 16))}px` }} />
                  <small>{day.date.slice(5)}</small>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-backups" style={{ scrollMarginTop: 100 }}>数据库备份</h2>
            <p>生成 SQLite 副本，文件保存在服务器或本机 data/backups。</p>
          </div>
          <Database size={20} />
        </div>
        <button className="button secondary full" type="button" onClick={createBackup} disabled={busy}>
          <HardDriveDownload size={16} />
          创建当前数据库备份
        </button>
        <div className="list-stack backup-list">
          {backups.length ? (
            backups.map((backup) => (
              <div className="list-row tall" key={backup.id}>
                <div>
                  <strong>{backup.file_name}</strong>
                  <span>{backup.status} · {(backup.file_size / 1024 / 1024).toFixed(2)} MB</span>
                  <small>{backup.created_at}{backup.error_message ? ` · ${backup.error_message}` : ""}</small>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-text">还没有备份记录</p>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-foods" style={{ scrollMarginTop: 100 }}>食物库数据校准</h2>
            <p>修正每 100g 热量、蛋白、碳水、脂肪和默认份量。家常外卖建议保留“菜品估算”。</p>
          </div>
          <Apple size={20} />
        </div>
        <div className="admin-food-tools">
          <div className="search-box compact">
            <Search size={16} />
            <input value={foodQuery} onChange={(event) => setFoodQuery(event.target.value)} placeholder="搜索米饭、鸡胸、奶茶..." />
          </div>
          <select value={foodCategory} onChange={(event) => setFoodCategory(event.target.value)}>
            {foodLibraryCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <select value={foodCalibration} onChange={(event) => setFoodCalibration(event.target.value)}>
            {foodCalibrationFilters.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
          <button className="button secondary" type="button" onClick={startNewFood}>
            <Plus size={16} />
            新增食物
          </button>
        </div>
        <div className="admin-food-calibration">
          <div className="admin-food-list">
            {adminFoods.length ? (
              adminFoods.map((food) => (
                <button
                  className={`admin-food-row ${foodEditor?.id === food.id ? "active" : ""}`}
                  type="button"
                  key={food.id}
                  onClick={() => editFood(food)}
                >
                  <strong>{food.name}</strong>
                  <span>{food.category} · {Math.round(food.calories_per_100g)} kcal/100g · P {formatDecimal(food.protein_per_100g)}g</span>
                  <small>
                    <span className={`admin-food-status ${foodStatusTone(food)}`}>{foodStatusLabel(food)}</span>
                    <span className={`admin-food-status ${foodQualityTone(food)}`}>{food.data_quality_label}</span>
                    {foodSourceLabel(food.source)} · 默认 {Math.round(food.default_weight_g)}g
                  </small>
                  {food.should_prioritize_calibration ? <em>{food.calibration_hint}</em> : null}
                </button>
              ))
            ) : (
              <p className="empty-text">没有匹配食物</p>
            )}
          </div>

          {foodEditor ? (
            <form className="admin-food-editor" onSubmit={saveFoodLibraryItem}>
              <div className="section-subhead">
                <strong>{foodEditor.id === 0 ? "新增食物" : foodEditor.name || "编辑食物"}</strong>
                <span>{foodEditor.id === 0 ? "新增后会出现在食物库和饮食页快捷添加。" : foodEditor.is_custom ? "自定义食物会保留你的数据，不会被内置库覆盖。" : foodEditor.admin_locked ? "已校准，重启或部署后不会被内置数据覆盖。" : "内置食物，保存后会锁定你的校准值。"}</span>
              </div>
              <div className="form-grid two">
                <label>
                  <span>食物名称</span>
                  <input value={foodEditor.name} onChange={(event) => updateFoodEditor("name", event.target.value)} />
                </label>
                <label>
                  <span>分类</span>
                  <select value={foodEditor.category} onChange={(event) => updateFoodEditor("category", event.target.value)}>
                    {foodLibraryCategories.filter((category) => category !== "全部").map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <DecimalField label="默认份量 g" value={foodEditor.default_weight_g} onChange={(value) => updateFoodEditor("default_weight_g", value)} />
                <DecimalField label="每 100g 热量 kcal" value={foodEditor.calories_per_100g} onChange={(value) => updateFoodEditor("calories_per_100g", value)} />
                <DecimalField label="每 100g 蛋白 g" value={foodEditor.protein_per_100g} onChange={(value) => updateFoodEditor("protein_per_100g", value)} />
                <DecimalField label="每 100g 碳水 g" value={foodEditor.carbs_per_100g} onChange={(value) => updateFoodEditor("carbs_per_100g", value)} />
                <DecimalField label="每 100g 脂肪 g" value={foodEditor.fat_per_100g} onChange={(value) => updateFoodEditor("fat_per_100g", value)} />
                <label>
                  <span>数据来源</span>
                  <select value={foodEditor.source} onChange={(event) => updateFoodEditor("source", event.target.value)}>
                    {foodSourceOptions.map(([source, label]) => (
                      <option key={source} value={source}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                <span>别名</span>
                <input value={foodEditor.aliases} onChange={(event) => updateFoodEditor("aliases", event.target.value)} placeholder="用逗号分隔，比如 白米饭,熟米饭" />
              </label>
              <label>
                <span>图片地址</span>
                <input value={foodEditor.image_url} onChange={(event) => updateFoodEditor("image_url", event.target.value)} placeholder="可留空，系统使用自动生成占位图" />
              </label>
              <div className="food-nutrition-row">
                <span><b>{Math.round((foodEditor.calories_per_100g * foodEditor.default_weight_g) / 100)}</b>kcal/默认份</span>
                <span>P {formatDecimal((foodEditor.protein_per_100g * foodEditor.default_weight_g) / 100)}g</span>
                <span>C {formatDecimal((foodEditor.carbs_per_100g * foodEditor.default_weight_g) / 100)}g</span>
                <span>F {formatDecimal((foodEditor.fat_per_100g * foodEditor.default_weight_g) / 100)}g</span>
              </div>
              <div className="admin-food-editor-actions">
                <button className="button primary full" type="submit" disabled={busy}>
                  <Save size={16} />
                  {foodEditor.id === 0 ? "新增食物" : "保存食物数据"}
                </button>
                <button className="button secondary full" type="button" onClick={deleteAdminFood} disabled={busy}>
                  {foodEditor.id === 0 ? <XCircle size={16} /> : <Trash2 size={16} />}
                  {foodEditor.id === 0 ? "取消新增" : "删除条目"}
                </button>
              </div>
            </form>
          ) : (
            <div className="admin-food-editor empty">
              <Apple size={24} />
              <strong>选择一个食物开始校准</strong>
              <p>建议优先修正你常吃、AI 经常识别到、或明显不准的食物；缺少食物时点“新增食物”。</p>
            </div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-invite-create" style={{ scrollMarginTop: 100 }}>生成特邀 Pro 邀请码</h2>
            <p>默认一次性、7 天过期、兑换后绑定账号。</p>
          </div>
          <Shield size={20} />
        </div>
        <form className="form-grid two" onSubmit={createInvite}>
          <label>
            <span>标签</span>
            <input value={inviteForm.label} onChange={(event) => setInviteForm({ ...inviteForm, label: event.target.value })} />
          </label>
          <label>
            <span>指定邮箱</span>
            <input
              type="email"
              placeholder="可留空"
              value={inviteForm.intended_email}
              onChange={(event) => setInviteForm({ ...inviteForm, intended_email: event.target.value })}
            />
          </label>
          <NumberField
            label="Pro 天数"
            value={inviteForm.pro_days}
            onChange={(value) => setInviteForm({ ...inviteForm, pro_days: value })}
          />
          <NumberField
            label="过期天数"
            value={inviteForm.expires_days}
            onChange={(value) => setInviteForm({ ...inviteForm, expires_days: value })}
          />
          <NumberField
            label="可兑换次数"
            value={inviteForm.max_redemptions}
            onChange={(value) => setInviteForm({ ...inviteForm, max_redemptions: value })}
          />
          <button className="button primary full" type="submit" disabled={busy}>
            <Plus size={16} />
            生成邀请码
          </button>
        </form>
        {generatedCode ? (
          <div className="code-box">
            <strong>{generatedCode}</strong>
            <span>{generatedRegisterUrl}</span>
            {publicBaseUrlIsLocal ? (
              <em>当前链接是本机地址，不能直接发给手机。请用服务器地址或 Mac 局域网 IP 打开后台后重新生成，或在环境变量设置 FITLOG_PUBLIC_BASE_URL。</em>
            ) : null}
          </div>
        ) : null}
        <p className="estimate-note">
          当前注册链接前缀：{publicBaseUrl || "未识别"}
          {publicBaseUrlConfigured ? "（来自 FITLOG_PUBLIC_BASE_URL）" : "（来自当前访问地址）"}
        </p>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-users" style={{ scrollMarginTop: 100 }}>用户与 Pro 权益</h2>
            <p>游客每天 2 次试用，免费每天 3 次，Pro 每天 30 次 AI 饮食识别。</p>
          </div>
          <UserCheck size={20} />
        </div>
        <div className="list-stack">
          {users.map((user) => (
            <div className="admin-user-card" key={user.id}>
              <div>
                <strong>{user.email}</strong>
                <span>{user.name} · {userRoleLabel(user.role)} · {quotaPlanLabel(user.quota.plan)} · 今日 {user.quota.used_today}/{user.quota.daily_quota}</span>
                <small>Pro 到期：{user.quota.entitlement_expires_at ?? "无"}</small>
              </div>
              <div className="admin-actions">
                <button className="button secondary" type="button" onClick={() => grantPro(user.id)}>
                  授予 Pro
                </button>
                {user.entitlements
                  .filter((item) => item.status === "active")
                  .map((item) => (
                    <button className="icon-button ghost" key={item.id} type="button" onClick={() => revokeEntitlement(item.id)} aria-label="撤销 Pro">
                      <XCircle size={16} />
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-password-resets" style={{ scrollMarginTop: 100 }}>密码重置申请</h2>
            <p>核验用户后生成 30 分钟有效的一次性链接，不需要查看或代设用户密码。</p>
          </div>
          <KeyRound size={20} />
        </div>
        {generatedResetUrl ? (
          <div className="code-box">
            <strong>一次性重置链接</strong>
            <span>{generatedResetUrl}</span>
          </div>
        ) : null}
        <div className="list-stack">
          {passwordResetRequests.length ? (
            passwordResetRequests.map((resetRequest) => (
              <div className="admin-user-card" key={resetRequest.id}>
                <div>
                  <strong>{resetRequest.email}</strong>
                  <span>{resetRequest.user_name} · {passwordResetStatusLabel(resetRequest.status)}</span>
                  <small>申请：{resetRequest.requested_at}{resetRequest.token_expires_at ? ` · 链接到期：${resetRequest.token_expires_at}` : ""}</small>
                </div>
                {resetRequest.status !== "completed" ? (
                  <button className="button secondary" type="button" onClick={() => issuePasswordReset(resetRequest.id)} disabled={busy}>
                    <Link2 size={16} />
                    {resetRequest.status === "link_issued" ? "重新生成" : "生成链接"}
                  </button>
                ) : null}
              </div>
            ))
          ) : (
            <p className="empty-text">暂无密码重置申请</p>
          )}
        </div>
      </section>

      {aiSettings ? (
        <form className="panel" onSubmit={saveAi}>
          <div className="section-head">
            <div>
              <h2 id="admin-ai-settings" style={{ scrollMarginTop: 100 }}>平台 AI Key</h2>
              <p>普通用户不可见。拍照识别和文字估算可以分别配置不同模型。</p>
            </div>
            <KeyRound size={20} />
          </div>
          <div className="section-subhead">
            <strong>拍照识别模型</strong>
            <span>必须使用支持图片输入的视觉模型，例如硅基流动 Qwen/Qwen3-VL-8B-Instruct。</span>
          </div>
          <div className="form-grid two">
            <label>
              <span>接口模式</span>
              <select value={aiSettings.mode} onChange={(event) => setAiSettings({ ...aiSettings, mode: event.target.value as AiMode })}>
                {aiModes.map((mode) => (
                  <option key={mode} value={mode}>
                    {aiModeLabels[mode]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>当前 Key 状态</span>
              <input readOnly value={aiSettings.api_key_configured ? "已配置" : "未配置"} />
            </label>
            <label>
              <span>Base URL</span>
              <input value={aiSettings.base_url} onChange={(event) => setAiSettings({ ...aiSettings, base_url: event.target.value })} />
            </label>
            <label>
              <span>模型名</span>
              <input value={aiSettings.model} onChange={(event) => setAiSettings({ ...aiSettings, model: event.target.value })} />
            </label>
            <label>
              <span>新的 API Key</span>
              <input
                type="password"
                autoComplete="new-password"
                value={aiSettings.api_key}
                disabled={aiSettings.clear_api_key}
                onChange={(event) => setAiSettings({ ...aiSettings, api_key: event.target.value })}
                placeholder="留空表示保留当前 Key"
              />
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={aiSettings.clear_api_key}
                onChange={(event) => setAiSettings({ ...aiSettings, clear_api_key: event.target.checked })}
              />
              <span>清空当前 API Key</span>
            </label>
          </div>
          {aiSettings.mode === "openai-compatible" &&
          (aiSettings.base_url.toLowerCase().includes("api.deepseek.com") || aiSettings.model.toLowerCase().startsWith("deepseek-")) ? (
            <p className="estimate-note">
              DeepSeek 的 deepseek-chat / deepseek-reasoner 是文本模型，当前不能处理饮食照片。拍照识别需要换成支持图片输入的视觉模型。
            </p>
          ) : null}

          <div className="quick-section">
            <div className="section-head compact">
              <div>
                <h3>视觉模型自测</h3>
                <p>用内置米饭图片测试当前保存的拍照识别配置，不扣用户额度。</p>
              </div>
              <Sparkles size={16} />
            </div>
            <button className="button secondary full" type="button" onClick={testImageAi} disabled={busy}>
              {busy ? "测试中..." : "运行拍照识别自测"}
            </button>
            {aiTestResult ? (
              <div className={aiTestResult.ai.used_fallback ? "status-block error" : "status-block"}>
                {aiTestResult.ai.used_fallback ? "未通过，已降级 Mock" : "通过，真实 AI 成功"}
                {" · "}
                {aiTestResult.ai.model || "未设置模型"}
                {" · "}
                {aiTestResult.ai.duration_ms}ms
                {aiTestResult.analysis.items.length ? ` · 识别：${aiTestResult.analysis.items.map((item) => item.name).join("、")}` : ""}
              </div>
            ) : null}
          </div>

          <div className="section-subhead">
            <strong>文字估算 / 建议模型</strong>
            <span>可使用 DeepSeek 等文本模型，也可复用同一平台 Key 另配文本模型。未配置时只走本地 Mock；文字估算暂不扣拍照额度。</span>
          </div>
          <div className="form-grid two">
            <label>
              <span>文本接口模式</span>
              <select value={aiSettings.text_mode} onChange={(event) => setAiSettings({ ...aiSettings, text_mode: event.target.value as AiMode })}>
                {aiModes.map((mode) => (
                  <option key={mode} value={mode}>
                    {aiModeLabels[mode]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>文本 Key 状态</span>
              <input readOnly value={aiSettings.text_api_key_configured ? "已配置" : "未配置，使用本地 Mock"} />
            </label>
            <label>
              <span>文本 Base URL</span>
              <input value={aiSettings.text_base_url} onChange={(event) => setAiSettings({ ...aiSettings, text_base_url: event.target.value })} />
            </label>
            <label>
              <span>文本模型名</span>
              <input value={aiSettings.text_model} onChange={(event) => setAiSettings({ ...aiSettings, text_model: event.target.value })} />
            </label>
            <label>
              <span>新的文本 API Key</span>
              <input
                type="password"
                autoComplete="new-password"
                value={aiSettings.text_api_key}
                disabled={aiSettings.text_clear_api_key}
                onChange={(event) => setAiSettings({ ...aiSettings, text_api_key: event.target.value })}
                placeholder="留空表示保留当前文本 Key"
              />
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={aiSettings.text_clear_api_key}
                onChange={(event) => setAiSettings({ ...aiSettings, text_clear_api_key: event.target.checked })}
              />
              <span>清空当前文本 API Key</span>
            </label>
          </div>
          <button className="button primary full" type="submit" disabled={busy}>
            保存平台 AI 配置
          </button>
        </form>
      ) : null}

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-invites" style={{ scrollMarginTop: 100 }}>邀请码记录</h2>
            <p>明文邀请码不会再次显示。</p>
          </div>
        </div>
        <div className="list-stack">
          {invites.map((invite) => (
            <div className="list-row tall" key={invite.id}>
              <div>
                <strong>{invite.label}</strong>
                <span>{invite.status} · {invite.redeemed_count}/{invite.max_redemptions} · Pro {invite.pro_days} 天</span>
                <small>{invite.intended_email || "不限邮箱"} · 过期 {invite.expires_at ?? "不设过期"}</small>
              </div>
              {invite.status === "active" ? (
                <button className="icon-button ghost" type="button" onClick={() => revokeInvite(invite.id)} aria-label="撤销邀请码">
                  <XCircle size={16} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 id="admin-ai-usage" style={{ scrollMarginTop: 100 }}>AI 使用记录</h2>
            <p>用于观察成本、失败和额度扣减。</p>
          </div>
        </div>
        <div className="list-stack">
          {usageLogs.length ? (
            usageLogs.map((log) => (
              <div className="list-row tall" key={log.id}>
                <div>
                  <strong>{log.user_email}</strong>
                  <span>{taskTypeLabel(log.task_type)} · {log.status} · {log.mode} · {log.model || "未设置模型"} · 扣额度 {log.quota_charged ? "是" : "否"}</span>
                  <small>{log.created_at} {log.error_message ? `· ${log.error_message}` : ""}</small>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-text">还没有 AI 使用记录</p>
          )}
        </div>
      </section>
    </div>
  );
}

function taskTypeLabel(taskType: "image" | "text" | "advice" | "training_plan") {
  if (taskType === "text") return "文字估算";
  if (taskType === "advice") return "AI 建议";
  if (taskType === "training_plan") return "训练计划";
  return "拍照识别";
}

function userRoleLabel(role: "admin" | "user" | "guest") {
  if (role === "admin") return "管理员";
  if (role === "guest") return "游客";
  return "用户";
}

function quotaPlanLabel(plan: "guest" | "free" | "pro") {
  if (plan === "guest") return "游客试用";
  if (plan === "pro") return "PRO";
  return "免费";
}

function passwordResetStatusLabel(status: PasswordResetRequest["status"]) {
  if (status === "completed") return "已完成";
  if (status === "link_issued") return "链接已生成";
  return "待处理";
}

function foodSourceLabel(source: string) {
  return foodSourceLabels[source as FoodNutritionSource] ?? "自定义来源";
}

function foodStatusLabel(food: Pick<FoodLibraryItem, "admin_locked" | "is_custom">) {
  if (food.is_custom) return "自定义";
  if (food.admin_locked) return "已校准";
  return "内置";
}

function foodStatusTone(food: Pick<FoodLibraryItem, "admin_locked" | "is_custom">) {
  if (food.is_custom) return "custom";
  if (food.admin_locked) return "locked";
  return "builtin";
}

function foodQualityTone(food: Pick<FoodLibraryItem, "data_quality_level">) {
  if (food.data_quality_level === "high") return "quality-high";
  if (food.data_quality_level === "medium") return "quality-medium";
  return "quality-low";
}

function formatDecimal(value: number) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        value={value}
        onChange={(event) => onChange(Math.max(0, Math.round(Number(event.target.value) || 0)))}
      />
    </label>
  );
}

function DecimalField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="0.1"
        value={value}
        onChange={(event) => onChange(Math.max(0, Math.round((Number(event.target.value) || 0) * 10) / 10))}
      />
    </label>
  );
}
