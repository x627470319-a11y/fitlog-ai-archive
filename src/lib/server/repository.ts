import { reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import { getWorkoutSessions } from "./workoutSessions";
import { createHash, randomBytes } from "node:crypto";
import { namesMatchingAlias } from "@/lib/shared/homeMoves";
import { ensureTrainingLogClientId } from "@/lib/server/offlineSync";
import { getDb } from "@/lib/server/db";
import { normalizeEmail, publicUserFromRow } from "@/lib/server/auth";
import { buildInstantCoachAdvice } from "@/lib/shared/coachAdvice";
import { formatLocalDate, lastNDays, todayLocalDate } from "@/lib/shared/date";
import {
  calculateBmr,
  calculateDailyActivityCalories,
  estimateBurnRange,
  estimateTrainingCalories,
  getActivityMultiplier,
  getLocalDayProgress,
  normalizeActivityLevel
} from "@/lib/shared/energy";
import { classifyFoodHealth } from "@/lib/shared/foodHealth";
import { buildFoodPhotoUrl, isRemotePlaceholderPhoto } from "@/lib/shared/foodImage";
import { buildFoodIconUrl, FOOD_ICONS_ENABLED } from "@/lib/shared/foodIcons";
import { evaluateFoodDataQuality } from "@/lib/shared/foodQuality";
import { round1 } from "@/lib/shared/number";
import { estimateDailyTargets } from "@/lib/shared/targetPlanner";
import { fixedMachineEquipmentTypes, mealTypes } from "@/lib/shared/types";
import type {
  AdminOverview,
  AdminUser,
  AiMode,
  AiSettings,
  AiUsageLog,
  AiUsageStatus,
  Confidence,
  DashboardData,
  Entitlement,
  EntitlementSource,
  Exercise,
  FavoriteFood,
  FoodLibraryItem,
  FoodLog,
  InviteCode,
  MealAnalysisItem,
  MealType,
  PasswordResetRequest,
  PublicUser,
  QuotaSummary,
  SystemBackup,
  TrainingLog,
  TrainingPlan,
  TrainingTemplate,
  TrainingType,
  UserSettings,
  WeightLog
} from "@/lib/shared/types";

type FoodLogRow = Omit<FoodLog, "items">;
type FoodLibraryRow = Omit<FoodLibraryItem, "estimated_weight_g" | "calories" | "protein" | "carbs" | "fat" | "health_level" | "health_label" | "health_reason" | "data_quality_level" | "data_quality_label" | "calibration_hint" | "should_prioritize_calibration" | "admin_locked" | "is_custom"> & {
  admin_locked: number;
  is_custom: number;
};
type WeightRow = { date: string; weight_kg: number };
type CaloriesRow = { date: string; calories: number };
type WeeklyTrainingRow = { muscle_group: string; count: number };
type TodayTrainingEnergyRow = { training_type: TrainingType; duration_minutes: number };
type AiSettingsRow = Omit<AiSettings, "api_key_configured" | "text_api_key_configured"> & { api_key: string; text_api_key: string };
type UserRow = PublicUser & { password_hash: string; updated_at: string };
type InviteRow = InviteCode & { code_hash: string; created_by_user_id: number | null };
type CountRow = { count: number };
type TrainingPlanRow = {
  id: number;
  user_id: number;
  title: string;
  summary: string;
  plan_json: string;
  generated_by: TrainingPlan["generated_by"];
  model: string;
  used_fallback: number;
  created_at: string;
  updated_at: string;
};
type UserSettingsInput = {
  height_cm?: number;
  weight_kg?: number;
  age?: number;
  gender?: string;
  goal?: string;
  goal_detail?: string;
  target_weight_kg?: number;
  activity_level?: string;
  training_experience?: string;
  training_days_per_week?: number;
  dietary_preference?: string;
  injury_note?: string;
  target_calories?: number;
  target_protein?: number;
};
export type FoodLibraryInput = {
  name: string;
  category: string;
  aliases: string;
  image_url: string;
  default_weight_g: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  source: string;
};

const GUEST_DAILY_AI_QUOTA = 2;
const FREE_DAILY_AI_QUOTA = 3;
const PRO_DAILY_AI_QUOTA = 30;

export function hasAnyUsers() {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as count FROM users WHERE role != 'guest'").get() as { count: number };
  return row.count > 0;
}

export function createUser(input: {
  email: string;
  name: string;
  password_hash: string;
  role?: "admin" | "user" | "guest";
}) {
  const db = getDb();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  const name = input.name.trim() || email.split("@")[0] || "燃记用户";

  const transaction = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO users (email, name, password_hash, role, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?, ?)
    `).run(email, name, input.password_hash, input.role ?? "user", now, now);

    const userId = Number(result.lastInsertRowid);
    createDefaultSettingsForUser(userId, now);
    return db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow;
  });

  return publicUserFromRow(transaction());
}

export function createGuestUser() {
  const db = getDb();
  const now = new Date().toISOString();
  const guestId = randomBytes(8).toString("hex");
  const email = `guest-${guestId}@fitlog.local`;

  const transaction = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO users (email, name, password_hash, role, status, created_at, updated_at)
      VALUES (?, ?, ?, 'guest', 'active', ?, ?)
    `).run(email, "游客试用", `guest:${guestId}`, now, now);

    const userId = Number(result.lastInsertRowid);
    createDefaultSettingsForUser(userId, now, {
      goal: "减脂",
      activity_level: "轻度活动",
      training_experience: "新手"
    });

    return db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow;
  });

  return publicUserFromRow(transaction());
}

export function createOrGetGuestUser(deviceHash: string) {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db.prepare(`
    SELECT users.*
    FROM guest_devices
    JOIN users ON users.id = guest_devices.user_id
    WHERE guest_devices.device_hash = ?
      AND users.role = 'guest'
      AND users.status = 'active'
  `).get(deviceHash) as UserRow | undefined;

  if (existing) {
    db.prepare("UPDATE guest_devices SET updated_at = ? WHERE device_hash = ?").run(now, deviceHash);
    return { user: publicUserFromRow(existing), created: false };
  }

  const transaction = db.transaction(() => {
    const user = createGuestUser();
    db.prepare(`
      INSERT INTO guest_devices (device_hash, user_id, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(device_hash) DO UPDATE SET user_id = excluded.user_id, updated_at = excluded.updated_at
    `).run(deviceHash, user.id, now, now);
    return user;
  });

  return { user: transaction(), created: true };
}

export function deleteGuestUser(userId: number) {
  const db = getDb();
  db.prepare("DELETE FROM users WHERE id = ? AND role = 'guest'").run(userId);
}

export function createUserFromInvite(input: {
  email: string;
  name: string;
  password_hash: string;
  invite_code: string;
  ip_address: string;
  user_agent: string;
  settings?: UserSettingsInput;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  const codeHash = hashInviteCode(input.invite_code);

  const transaction = db.transaction(() => {
    const invite = getValidInviteForRedemption(codeHash, email, now);

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      throw new Error("该邮箱已注册。");
    }

    const result = db.prepare(`
      INSERT INTO users (email, name, password_hash, role, status, created_at, updated_at)
      VALUES (?, ?, ?, 'user', 'active', ?, ?)
    `).run(email, input.name.trim() || email.split("@")[0], input.password_hash, now, now);

    const userId = Number(result.lastInsertRowid);
    createDefaultSettingsForUser(userId, now, input.settings);
    // New accounts go through the first-login questionnaire (skippable).
    db.prepare("INSERT OR IGNORE INTO user_onboarding (user_id, status, created_at, updated_at) VALUES (?, 'pending', ?, ?)").run(userId, now, now);

    redeemInviteForUser(invite, userId, now, input.ip_address, input.user_agent);

    return db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow;
  });

  return publicUserFromRow(transaction());
}

export function convertGuestUserFromInvite(input: {
  user_id: number;
  email: string;
  name: string;
  password_hash: string;
  invite_code: string;
  ip_address: string;
  user_agent: string;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  const codeHash = hashInviteCode(input.invite_code);

  const transaction = db.transaction(() => {
    const guest = db.prepare("SELECT * FROM users WHERE id = ?").get(input.user_id) as UserRow | undefined;
    if (!guest || guest.role !== "guest" || guest.status !== "active") {
      throw new Error("当前游客身份已失效，请重新登录。");
    }

    const invite = getValidInviteForRedemption(codeHash, email, now);
    const existing = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, input.user_id);
    if (existing) {
      throw new Error("该邮箱已注册。");
    }

    db.prepare(`
      UPDATE users
      SET email = ?, name = ?, password_hash = ?, role = 'user', updated_at = ?
      WHERE id = ? AND role = 'guest'
    `).run(email, input.name.trim() || email.split("@")[0], input.password_hash, now, input.user_id);

    redeemInviteForUser(invite, input.user_id, now, input.ip_address, input.user_agent);
    db.prepare("INSERT OR IGNORE INTO user_onboarding (user_id, status, created_at, updated_at) VALUES (?, 'pending', ?, ?)").run(input.user_id, now, now);
    db.prepare("DELETE FROM guest_devices WHERE user_id = ?").run(input.user_id);

    return db.prepare("SELECT * FROM users WHERE id = ?").get(input.user_id) as UserRow;
  });

  return publicUserFromRow(transaction());
}

function getValidInviteForRedemption(codeHash: string, email: string, now: string) {
  const db = getDb();
  const invite = db.prepare("SELECT * FROM invite_codes WHERE code_hash = ?").get(codeHash) as InviteRow | undefined;

  if (!invite || invite.status !== "active") throw new Error("邀请码无效或已停用。");
  if (invite.expires_at && invite.expires_at <= now) throw new Error("邀请码已过期。");
  if (invite.redeemed_count >= invite.max_redemptions) throw new Error("邀请码已被使用。");
  if (invite.intended_email && normalizeEmail(invite.intended_email) !== email) {
    throw new Error("该邀请码只能用于指定邮箱。");
  }

  return invite;
}

function redeemInviteForUser(invite: InviteRow, userId: number, now: string, ipAddress: string, userAgent: string) {
  const db = getDb();
  db.prepare("UPDATE invite_codes SET redeemed_count = redeemed_count + 1 WHERE id = ?").run(invite.id);
  db.prepare(`
    INSERT INTO invite_redemptions (invite_code_id, user_id, redeemed_at, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?)
  `).run(invite.id, userId, now, ipAddress.slice(0, 80), userAgent.slice(0, 300));

  if (invite.pro_days > 0) {
    createEntitlementRow({
      user_id: userId,
      source: "invite",
      daily_ai_quota: PRO_DAILY_AI_QUOTA,
      days: invite.pro_days,
      created_by_user_id: invite.created_by_user_id ?? undefined,
      now
    });
  }
}

function createDefaultSettingsForUser(userId: number, now = new Date().toISOString(), input: UserSettingsInput = {}) {
  const db = getDb();
  const today = todayLocalDate();
  const settings = normalizeUserSettingsInput(input);
  db.prepare(`
    INSERT INTO user_settings (
      user_id, height_cm, weight_kg, age, gender, goal, goal_detail, target_weight_kg,
      activity_level, training_experience, training_days_per_week, dietary_preference, injury_note,
      target_calories, target_protein, created_at, updated_at
    ) VALUES (
      @user_id, @height_cm, @weight_kg, @age, @gender, @goal, @goal_detail, @target_weight_kg,
      @activity_level, @training_experience, @training_days_per_week, @dietary_preference, @injury_note,
      @target_calories, @target_protein, @created_at, @updated_at
    )
    ON CONFLICT(user_id) DO NOTHING
  `).run({ ...settings, user_id: userId, created_at: now, updated_at: now });

  db.prepare(`
    INSERT INTO weight_logs (user_id, date, weight_kg, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO NOTHING
  `).run(userId, today, settings.weight_kg, now);
}

function normalizeUserSettingsInput(input: UserSettingsInput = {}) {
  const height_cm = clampNumber(input.height_cm, 182, 120, 230);
  const weight_kg = clampNumber(input.weight_kg, 92.5, 30, 250);
  const age = Math.round(clampNumber(input.age, 38, 12, 100));
  const gender = normalizeGender(input.gender);
  const goal = normalizeGoal(input.goal);
  const activity_level = normalizeActivityLevel(input.activity_level);
  const training_experience = normalizeTrainingExperience(input.training_experience);
  const training_days_per_week = Math.round(clampNumber(input.training_days_per_week, defaultTrainingDays(goal), 0, 7));
  const baseSettings = { height_cm, weight_kg, age, gender, activity_level };
  const estimatedTargets = estimateDailyTargets({ ...baseSettings, goal });
  const target_weight_kg = clampNumber(input.target_weight_kg, estimatedTargets.target_weight_kg, 0, 250);

  return {
    height_cm: round1(height_cm),
    weight_kg: round1(weight_kg),
    age,
    gender,
    goal,
    goal_detail: normalizeShortText(input.goal_detail, 300),
    target_weight_kg: round1(target_weight_kg),
    activity_level,
    training_experience,
    training_days_per_week,
    dietary_preference: normalizeShortText(input.dietary_preference, 300),
    injury_note: normalizeShortText(input.injury_note, 300),
    target_calories: Math.round(clampNumber(input.target_calories, estimatedTargets.target_calories, 800, 6000)),
    target_protein: Math.round(clampNumber(input.target_protein, estimatedTargets.target_protein, 20, 400))
  };
}

function clampNumber(value: unknown, fallback: number, min: number, max: number) {
  const numberValue = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numberValue)) return fallback;
  return Math.min(max, Math.max(min, numberValue));
}

function normalizeGender(value: unknown) {
  const next = typeof value === "string" ? value.trim() : "";
  return ["男", "女", "其他"].includes(next) ? next : "男";
}

function normalizeGoal(value: unknown) {
  const next = typeof value === "string" ? value.trim() : "";
  return ["减脂", "维持", "增肌"].includes(next) ? next : "减脂";
}

function normalizeTrainingExperience(value: unknown) {
  const next = typeof value === "string" ? value.trim() : "";
  return ["新手", "有基础", "进阶"].includes(next) ? next : "新手";
}

function normalizeShortText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function defaultTrainingDays(goal: string) {
  return goal === "增肌" ? 4 : 3;
}

export function getSettings(userId: number) {
  const db = getDb();
  createDefaultSettingsForUser(userId);
  return db.prepare("SELECT * FROM user_settings WHERE user_id = ?").get(userId) as UserSettings;
}

export function saveSettings(
  userId: number,
  input: UserSettingsInput,
  timeZone?: string
) {
  const db = getDb();
  const now = new Date().toISOString();
  const settings = normalizeUserSettingsInput(input);
  const update = db.prepare(`
    UPDATE user_settings
    SET height_cm = @height_cm,
        weight_kg = @weight_kg,
        age = @age,
        gender = @gender,
        goal = @goal,
        goal_detail = @goal_detail,
        target_weight_kg = @target_weight_kg,
        activity_level = @activity_level,
        training_experience = @training_experience,
        training_days_per_week = @training_days_per_week,
        dietary_preference = @dietary_preference,
        injury_note = @injury_note,
        target_calories = @target_calories,
        target_protein = @target_protein,
        updated_at = @updated_at
    WHERE user_id = @user_id
  `);

  const saveWeight = db.prepare(`
    INSERT INTO weight_logs (user_id, date, weight_kg, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET weight_kg = excluded.weight_kg
  `);

  const transaction = db.transaction(() => {
    createDefaultSettingsForUser(userId, now);
    update.run({ ...settings, user_id: userId, updated_at: now });
    saveWeight.run(userId, formatLocalDate(new Date(), timeZone), settings.weight_kg, now);
  });
  transaction();

  return getSettings(userId);
}

export function getWeightLogs(userId: number, limit = 30) {
  const db = getDb();
  return db.prepare(`
    SELECT id, user_id, date, weight_kg, created_at
    FROM weight_logs
    WHERE user_id = ?
    ORDER BY date DESC, id DESC
    LIMIT ?
  `).all(userId, Math.max(1, Math.min(180, Math.round(limit)))) as WeightLog[];
}

export function saveWeightLog(userId: number, input: { date: string; weight_kg: number; timeZone?: string }) {
  const db = getDb();
  const now = new Date().toISOString();
  const date = normalizeDateText(input.date);
  const weight = round1(clampNumber(input.weight_kg, 70, 30, 250));

  const transaction = db.transaction(() => {
    createDefaultSettingsForUser(userId, now);
    db.prepare(`
      INSERT INTO weight_logs (user_id, date, weight_kg, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET weight_kg = excluded.weight_kg
    `).run(userId, date, weight, now);

    if (date === formatLocalDate(new Date(), input.timeZone)) {
      db.prepare(`
        UPDATE user_settings
        SET weight_kg = ?, updated_at = ?
        WHERE user_id = ?
      `).run(weight, now, userId);
    }
  });

  transaction();
  return db.prepare(`
    SELECT id, user_id, date, weight_kg, created_at
    FROM weight_logs
    WHERE user_id = ? AND date = ?
  `).get(userId, date) as WeightLog;
}

export function deleteWeightLog(userId: number, date: string) {
  const db = getDb();
  const result = db.prepare("DELETE FROM weight_logs WHERE user_id = ? AND date = ?").run(userId, normalizeDateText(date));
  return result.changes > 0;
}

function normalizeDateText(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : todayLocalDate();
}

export function getAiSettings() {
  const db = getDb();
  return db.prepare("SELECT * FROM ai_settings WHERE id = 1").get() as AiSettingsRow;
}

export function getPublicAiSettings(): AiSettings {
  const settings = getAiSettings();
  return {
    id: settings.id,
    mode: normalizeAiMode(settings.mode),
    base_url: settings.base_url,
    model: settings.model,
    api_key_configured: Boolean(settings.api_key),
    text_mode: normalizeAiMode(settings.text_mode),
    text_base_url: settings.text_base_url,
    text_model: settings.text_model,
    text_api_key_configured: Boolean(settings.text_api_key),
    text_updated_at: settings.text_updated_at,
    updated_at: settings.updated_at
  };
}

export function saveAiSettings(input: {
  mode: string;
  base_url: string;
  model: string;
  api_key?: string;
  clear_api_key?: boolean;
  text_mode?: string;
  text_base_url?: string;
  text_model?: string;
  text_api_key?: string;
  text_clear_api_key?: boolean;
}) {
  const db = getDb();
  const current = getAiSettings();
  const now = new Date().toISOString();
  const nextApiKey = input.clear_api_key ? "" : input.api_key?.trim() || current.api_key;
  const nextTextApiKey = input.text_clear_api_key ? "" : input.text_api_key?.trim() || current.text_api_key;

  db.prepare(`
    UPDATE ai_settings
    SET mode = @mode,
        api_key = @api_key,
        base_url = @base_url,
        model = @model,
        text_mode = @text_mode,
        text_api_key = @text_api_key,
        text_base_url = @text_base_url,
        text_model = @text_model,
        text_updated_at = @text_updated_at,
        updated_at = @updated_at
    WHERE id = 1
  `).run({
    mode: normalizeAiMode(input.mode),
    api_key: nextApiKey,
    base_url: normalizeBaseUrl(input.base_url),
    model: input.model.trim(),
    text_mode: normalizeAiMode(input.text_mode ?? current.text_mode),
    text_api_key: nextTextApiKey,
    text_base_url: normalizeBaseUrl(input.text_base_url ?? current.text_base_url),
    text_model: (input.text_model ?? current.text_model).trim(),
    text_updated_at: now,
    updated_at: now
  });

  return getPublicAiSettings();
}

function normalizeAiMode(mode: string): AiMode {
  if (mode === "openai" || mode === "openai-compatible" || mode === "mock") {
    return mode;
  }

  if (mode === "compatible") {
    return "openai-compatible";
  }

  return "mock";
}

function normalizeBaseUrl(baseUrl: string) {
  const trimmed = baseUrl.trim();
  return trimmed ? trimmed.replace(/\/$/, "") : "https://api.openai.com/v1";
}

export function getFoodItems(foodLogId: number) {
  const db = getDb();
  return db.prepare(`
    SELECT name, estimated_weight_g, calories, protein, carbs, fat
    FROM food_items
    WHERE food_log_id = ?
    ORDER BY id ASC
  `).all(foodLogId) as MealAnalysisItem[];
}

export function getFoodLogs(userId: number, limit = 20) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT *
    FROM food_logs
    WHERE user_id = ?
    ORDER BY date DESC, id DESC
    LIMIT ?
  `).all(userId, limit) as FoodLogRow[];

  return rows.map((row) => ({ ...row, items: getFoodItems(row.id) }));
}

export function createFoodLog(
  userId: number,
  input: {
    date: string;
    meal_type: MealType;
    image_path: string | null;
    total_calories: number;
    total_protein: number;
    total_carbs: number;
    total_fat: number;
    confidence: Confidence;
    note: string;
    items: MealAnalysisItem[];
  }
) {
  const db = getDb();
  const now = new Date().toISOString();

  const insertLog = db.prepare(`
    INSERT INTO food_logs (
      user_id, date, meal_type, image_path, total_calories, total_protein, total_carbs,
      total_fat, confidence, note, created_at
    ) VALUES (
      @user_id, @date, @meal_type, @image_path, @total_calories, @total_protein,
      @total_carbs, @total_fat, @confidence, @note, @created_at
    )
  `);

  const insertItem = db.prepare(`
    INSERT INTO food_items (
      food_log_id, name, estimated_weight_g, calories, protein, carbs, fat
    ) VALUES (
      @food_log_id, @name, @estimated_weight_g, @calories, @protein, @carbs, @fat
    )
  `);

  const transaction = db.transaction(() => {
    const result = insertLog.run({ ...input, user_id: userId, created_at: now });
    const foodLogId = Number(result.lastInsertRowid);

    for (const item of input.items) {
      insertItem.run({
        food_log_id: foodLogId,
        name: item.name.trim() || "未命名食物",
        estimated_weight_g: round1(item.estimated_weight_g),
        calories: round1(item.calories),
        protein: round1(item.protein),
        carbs: round1(item.carbs),
        fat: round1(item.fat)
      });
      upsertFavoriteFoodInTransaction(userId, item, now);
    }

    return foodLogId;
  });

  const foodLogId = transaction();
  return getFoodLog(userId, foodLogId);
}

function upsertFavoriteFoodInTransaction(userId: number, item: MealAnalysisItem, now: string) {
  const db = getDb();
  const name = item.name.trim();
  if (!name) return;

  db.prepare(`
    INSERT INTO favorite_foods (
      user_id, name, estimated_weight_g, calories, protein, carbs, fat,
      times_used, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(user_id, name) DO UPDATE SET
      estimated_weight_g = excluded.estimated_weight_g,
      calories = excluded.calories,
      protein = excluded.protein,
      carbs = excluded.carbs,
      fat = excluded.fat,
      times_used = favorite_foods.times_used + 1,
      updated_at = excluded.updated_at
  `).run(
    userId,
    name,
    round1(item.estimated_weight_g),
    round1(item.calories),
    round1(item.protein),
    round1(item.carbs),
    round1(item.fat),
    now,
    now
  );
}

export function getFavoriteFoods(userId: number, limit = 20) {
  const db = getDb();
  return db.prepare(`
    SELECT id, name, estimated_weight_g, calories, protein, carbs, fat, times_used, created_at, updated_at
    FROM favorite_foods
    WHERE user_id = ?
    ORDER BY times_used DESC, updated_at DESC, id DESC
    LIMIT ?
  `).all(userId, limit) as FavoriteFood[];
}

export function saveFavoriteFood(userId: number, item: MealAnalysisItem) {
  const db = getDb();
  const now = new Date().toISOString();
  const name = item.name.trim();
  if (!name) {
    throw new Error("食物名称不能为空。");
  }

  db.prepare(`
    INSERT INTO favorite_foods (
      user_id, name, estimated_weight_g, calories, protein, carbs, fat,
      times_used, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(user_id, name) DO UPDATE SET
      estimated_weight_g = excluded.estimated_weight_g,
      calories = excluded.calories,
      protein = excluded.protein,
      carbs = excluded.carbs,
      fat = excluded.fat,
      updated_at = excluded.updated_at
  `).run(
    userId,
    name,
    round1(item.estimated_weight_g),
    round1(item.calories),
    round1(item.protein),
    round1(item.carbs),
    round1(item.fat),
    now,
    now
  );

  return getFavoriteFoods(userId, 24).find((food) => food.name === name) ?? null;
}

export function deleteFavoriteFood(userId: number, id: number) {
  const db = getDb();
  const result = db.prepare(`
    DELETE FROM favorite_foods
    WHERE id = ? AND user_id = ?
  `).run(id, userId);

  return result.changes > 0;
}

type FoodLibraryFilters = { q?: string; category?: string; calibration?: string; quality?: string; limit?: number; offset?: number };

function buildFoodLibraryFilterQuery(filters?: FoodLibraryFilters) {
  const where: string[] = [];
  const params: Record<string, string | number> = {};

  const query = filters?.q?.trim();
  if (query) {
    where.push("(name LIKE @q OR aliases LIKE @q)");
    params.q = `%${query}%`;
    params.qExact = query;
    params.qPrefix = `${query}%`;
  }

  if (filters?.category && filters.category !== "全部") {
    where.push("category = @category");
    params.category = filters.category;
  }

  if (filters?.calibration === "priority") {
    where.push(`(
      admin_locked = 0
      AND is_custom = 0
      AND (
        source IN ('prepared_food_estimate', 'builtin_estimate')
        OR category = '家常外卖'
        OR (
          (source IN ('condiment_estimate', 'packaged_average') OR category = '油脂调味')
          AND (default_weight_g >= 350 OR calories_per_100g >= 250 OR fat_per_100g >= 18)
        )
      )
    )`);
  } else if (filters?.calibration === "locked") {
    where.push("(admin_locked = 1 AND is_custom = 0)");
  } else if (filters?.calibration === "custom") {
    where.push("is_custom = 1");
  }

  if (filters?.quality === "high") {
    where.push(`(
      is_custom = 1
      OR admin_locked = 1
      OR (
        (source = 'reference_food_database' OR (source = 'usda_fdc' AND category NOT IN ('家常外卖', '油脂调味')))
        AND default_weight_g < 350
        AND calories_per_100g < 250
        AND fat_per_100g < 18
      )
    )`);
  } else if (filters?.quality === "medium") {
    where.push(`(
      is_custom = 0
      AND admin_locked = 0
      AND (
        source IN ('condiment_estimate', 'packaged_average')
        OR category = '油脂调味'
        OR (
          (source = 'reference_food_database' OR (source = 'usda_fdc' AND category != '家常外卖'))
          AND (default_weight_g >= 350 OR calories_per_100g >= 250 OR fat_per_100g >= 18)
        )
      )
    )`);
  } else if (filters?.quality === "low") {
    where.push(`
      is_custom = 0
      AND admin_locked = 0
      AND source NOT IN ('reference_food_database', 'condiment_estimate', 'packaged_average')
      AND category != '油脂调味'
      AND (source != 'usda_fdc' OR category = '家常外卖')
    `);
  }

  return { where, params };
}

/** 食物库总量已超过 2000（内置 + USDA），全量读取的上限放宽到 5000 */
export const FOOD_LIBRARY_MAX_LIMIT = 5000;

const foodLibraryQueryCache = new Map<string, { items: FoodLibraryItem[]; ts: number }>();
const foodLibraryCountCache = new Map<string, { count: number; ts: number }>();
const exercisesQueryCache = new Map<string, { items: Exercise[]; ts: number }>();
const DICT_CACHE_TTL_MS = 60_000;

export function invalidateFoodLibraryCache() {
  foodLibraryQueryCache.clear();
  foodLibraryCountCache.clear();
}

export function getFoodLibraryItems(filters?: FoodLibraryFilters) {
  const limitVal = Math.max(1, Math.min(FOOD_LIBRARY_MAX_LIMIT, Math.round(filters?.limit ?? 120)));
  const offsetVal = Math.max(0, Math.round(filters?.offset ?? 0));
  const cacheKey = JSON.stringify({
    q: filters?.q?.trim() ?? "",
    category: filters?.category ?? "全部",
    calibration: filters?.calibration ?? "all",
    quality: filters?.quality ?? "all",
    limit: limitVal,
    offset: offsetVal
  });
  const cached = foodLibraryQueryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < DICT_CACHE_TTL_MS) {
    return cached.items;
  }

  const db = getDb();
  const { where, params } = buildFoodLibraryFilterQuery(filters);
  params.limit = limitVal;
  params.offset = offsetVal;
  // 有搜索词时：完全匹配 > 前缀匹配 > 别名完全匹配 > 其他；同档内内置/自定义优先于 USDA 扩展
  const searchRank = params.qExact !== undefined
    ? `CASE
        WHEN name = @qExact THEN 0
        WHEN name LIKE @qPrefix THEN 1
        WHEN (',' || aliases || ',') LIKE ('%,' || @qExact || ',%') THEN 2
        ELSE 3
      END,
      CASE WHEN source = 'usda_fdc' THEN 1 ELSE 0 END,
      LENGTH(name),`
    : "CASE WHEN source = 'usda_fdc' THEN 1 ELSE 0 END,";

  const rows = db.prepare(`
    SELECT
      id, name, category, aliases, image_url, default_weight_g, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g, fiber_per_100g, sugar_per_100g, sodium_mg_per_100g,
      source, source_ref, admin_locked, is_custom
    FROM food_library
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY
      ${searchRank}
      CASE category
        WHEN '主食' THEN 1
        WHEN '蛋奶豆肉' THEN 2
        WHEN '蔬菜' THEN 3
        WHEN '水果' THEN 4
        WHEN '油脂调味' THEN 5
        WHEN '饮品零食' THEN 6
        ELSE 7
      END,
      name ASC
    LIMIT @limit OFFSET @offset
  `).all(params) as FoodLibraryRow[];

  const items = rows.map(foodLibraryRowToItem);
  if (foodLibraryQueryCache.size > 100) foodLibraryQueryCache.clear();
  foodLibraryQueryCache.set(cacheKey, { items, ts: Date.now() });
  return items;
}

export function countFoodLibraryItems(filters?: FoodLibraryFilters) {
  const cacheKey = JSON.stringify({
    q: filters?.q?.trim() ?? "",
    category: filters?.category ?? "全部",
    calibration: filters?.calibration ?? "all",
    quality: filters?.quality ?? "all"
  });
  const cached = foodLibraryCountCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < DICT_CACHE_TTL_MS) {
    return cached.count;
  }

  const db = getDb();
  const { where, params } = buildFoodLibraryFilterQuery(filters);
  const row = db.prepare(`
    SELECT COUNT(*) as total
    FROM food_library
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
  `).get(params) as { total: number } | undefined;

  const count = row?.total ?? 0;
  if (foodLibraryCountCache.size > 100) foodLibraryCountCache.clear();
  foodLibraryCountCache.set(cacheKey, { count, ts: Date.now() });
  return count;
}

export function getFoodLibraryItemById(id: number) {
  const db = getDb();
  const row = db.prepare(`
    SELECT
      id, name, category, aliases, image_url, default_weight_g, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g, fiber_per_100g, sugar_per_100g, sodium_mg_per_100g,
      source, source_ref, admin_locked, is_custom
    FROM food_library
    WHERE id = ?
  `).get(id) as FoodLibraryRow | undefined;

  return row ? foodLibraryRowToItem(row) : null;
}

export function createFoodLibraryItem(input: FoodLibraryInput) {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db.prepare("SELECT id FROM food_library WHERE name = ?").get(input.name) as { id: number } | undefined;
  if (existing) {
    throw new Error("食物名称已存在，请搜索后直接编辑原条目。");
  }

  const result = db.prepare(`
    INSERT INTO food_library (
      name, category, aliases, image_url, default_weight_g, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g, source, admin_locked, is_custom, created_at, updated_at
    ) VALUES (
      @name, @category, @aliases, @image_url, @default_weight_g, @calories_per_100g,
      @protein_per_100g, @carbs_per_100g, @fat_per_100g, @source, 1, 1, @created_at, @updated_at
    )
  `).run({
    name: input.name,
    category: input.category,
    aliases: input.aliases,
    image_url: input.image_url,
    default_weight_g: round1(input.default_weight_g),
    calories_per_100g: round1(input.calories_per_100g),
    protein_per_100g: round1(input.protein_per_100g),
    carbs_per_100g: round1(input.carbs_per_100g),
    fat_per_100g: round1(input.fat_per_100g),
    source: input.source,
    created_at: now,
    updated_at: now
  });

  invalidateFoodLibraryCache();
  return getFoodLibraryItemById(Number(result.lastInsertRowid));
}

export function updateFoodLibraryItem(id: number, input: FoodLibraryInput) {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(`
    UPDATE food_library
    SET
      name = @name,
      category = @category,
      aliases = @aliases,
      image_url = @image_url,
      default_weight_g = @default_weight_g,
      calories_per_100g = @calories_per_100g,
      protein_per_100g = @protein_per_100g,
      carbs_per_100g = @carbs_per_100g,
      fat_per_100g = @fat_per_100g,
      source = @source,
      admin_locked = 1,
      updated_at = @updated_at
    WHERE id = @id
  `).run({
    id,
    name: input.name,
    category: input.category,
    aliases: input.aliases,
    image_url: input.image_url,
    default_weight_g: round1(input.default_weight_g),
    calories_per_100g: round1(input.calories_per_100g),
    protein_per_100g: round1(input.protein_per_100g),
    carbs_per_100g: round1(input.carbs_per_100g),
    fat_per_100g: round1(input.fat_per_100g),
    source: input.source,
    updated_at: now
  });

  if (result.changes === 0) return null;
  invalidateFoodLibraryCache();
  return getFoodLibraryItemById(id);
}

export function deleteFoodLibraryItem(id: number) {
  const db = getDb();
  const result = db.prepare("DELETE FROM food_library WHERE id = ?").run(id);
  invalidateFoodLibraryCache();
  return result.changes > 0;
}

function foodLibraryRowToItem(row: FoodLibraryRow): FoodLibraryItem {
  const multiplier = row.default_weight_g / 100;
  const item = {
    estimated_weight_g: round1(row.default_weight_g),
    calories: round1(row.calories_per_100g * multiplier),
    protein: round1(row.protein_per_100g * multiplier),
    carbs: round1(row.carbs_per_100g * multiplier),
    fat: round1(row.fat_per_100g * multiplier)
  };
  const health = classifyFoodHealth({
    name: row.name,
    category: row.category,
    calories_per_100g: row.calories_per_100g,
    protein_per_100g: row.protein_per_100g,
    carbs_per_100g: row.carbs_per_100g,
    fat_per_100g: row.fat_per_100g
  });
  const quality = evaluateFoodDataQuality({
    category: row.category,
    source: row.source,
    admin_locked: Boolean(row.admin_locked),
    is_custom: Boolean(row.is_custom),
    default_weight_g: row.default_weight_g,
    calories_per_100g: row.calories_per_100g,
    fat_per_100g: row.fat_per_100g
  });

  return {
    ...row,
    ...item,
    ...health,
    ...quality,
    admin_locked: Boolean(row.admin_locked),
    is_custom: Boolean(row.is_custom),
    // 开关打开时所有食物统一用扁平图标；库里原有的照片地址原样保留在 photo_url（管理后台编辑用），文件也未删除。
    image_url: FOOD_ICONS_ENABLED
      ? buildFoodIconUrl({ name: row.name, category: row.category, aliases: row.aliases })
      : row.image_url && !isRemotePlaceholderPhoto(row.image_url)
        ? row.image_url
        : buildFoodPhotoUrl({ id: row.id, name: row.name, category: row.category, health_level: health.health_level }),
    photo_url: row.image_url && !isRemotePlaceholderPhoto(row.image_url) ? row.image_url : ""
  };
}

export function deleteFoodLog(userId: number, id: number) {
  const db = getDb();
  const result = db.prepare("DELETE FROM food_logs WHERE id = ? AND user_id = ?").run(id, userId);
  return result.changes > 0;
}

export function getFoodLog(userId: number, id: number) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM food_logs WHERE id = ? AND user_id = ?").get(id, userId) as FoodLogRow | undefined;
  if (!row) {
    return null;
  }
  return { ...row, items: getFoodItems(row.id) };
}

export function getTrainingLogs(userId: number, limit = 40) {
  const db = getDb();
  return db.prepare(`
    SELECT *
    FROM training_logs
    WHERE user_id = ?
    ORDER BY date DESC, id DESC
    LIMIT ?
  `).all(userId, limit) as TrainingLog[];
}

export function createTrainingLog(
  userId: number,
  input: {
    date: string;
    training_type: TrainingType;
    muscle_group: string;
    exercise_name: string;
    sets: number;
    reps: number;
    weight_kg: number;
    duration_minutes: number;
    note: string;
    save_template?: boolean;
    template_name?: string;
    client_id?: string | null;
  }
): TrainingLog & { deduped?: boolean } {
  const db = getDb();
  ensureTrainingLogClientId(db);
  const now = new Date().toISOString();
  const clientId = input.client_id || null;
  if (clientId) {
    // Offline replay: same client_id → return the row already stored instead of inserting again.
    const existing = db.prepare("SELECT * FROM training_logs WHERE user_id = ? AND client_id = ?").get(userId, clientId) as TrainingLog | undefined;
    if (existing) return { ...existing, deduped: true };
  }
  const transaction = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO training_logs (
        user_id, date, training_type, muscle_group, exercise_name, sets, reps,
        weight_kg, duration_minutes, note, created_at, client_id
      ) VALUES (
        @user_id, @date, @training_type, @muscle_group, @exercise_name, @sets, @reps,
        @weight_kg, @duration_minutes, @note, @created_at, @client_id
      )
    `).run({ ...input, user_id: userId, created_at: now, client_id: clientId });

    if (input.save_template) {
      upsertTrainingTemplateInTransaction(userId, input, now);
    }

    return result.lastInsertRowid;
  });

  const id = transaction();
  return db.prepare("SELECT * FROM training_logs WHERE id = ? AND user_id = ?").get(id, userId) as TrainingLog;
}

export function deleteTrainingLog(userId: number, id: number) {
  const db = getDb();
  return db.prepare("DELETE FROM training_logs WHERE id = ? AND user_id = ? RETURNING date").get(id, userId) as { date: string } | undefined;
}

function upsertTrainingTemplateInTransaction(
  userId: number,
  input: {
    training_type: TrainingType;
    muscle_group: string;
    exercise_name: string;
    sets: number;
    reps: number;
    weight_kg: number;
    duration_minutes: number;
    note: string;
    template_name?: string;
  },
  now: string
) {
  const db = getDb();
  const name = (input.template_name?.trim() || input.exercise_name.trim()).slice(0, 80);
  if (!name) return;

  db.prepare(`
    INSERT INTO training_templates (
      user_id, name, training_type, muscle_group, exercise_name, sets, reps,
      weight_kg, duration_minutes, note, times_used, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(user_id, name) DO UPDATE SET
      training_type = excluded.training_type,
      muscle_group = excluded.muscle_group,
      exercise_name = excluded.exercise_name,
      sets = excluded.sets,
      reps = excluded.reps,
      weight_kg = excluded.weight_kg,
      duration_minutes = excluded.duration_minutes,
      note = excluded.note,
      times_used = training_templates.times_used + 1,
      updated_at = excluded.updated_at
  `).run(
    userId,
    name,
    input.training_type,
    input.muscle_group,
    input.exercise_name.trim(),
    Math.max(0, Math.round(input.sets)),
    Math.max(0, Math.round(input.reps)),
    Math.max(0, round1(input.weight_kg)),
    Math.max(0, input.duration_minutes),
    input.note.trim().slice(0, 500),
    now,
    now
  );
}

export function getTrainingTemplates(userId: number, limit = 20) {
  const db = getDb();
  return db.prepare(`
    SELECT id, name, training_type, muscle_group, exercise_name, sets, reps,
           weight_kg, duration_minutes, note, times_used, created_at, updated_at
    FROM training_templates
    WHERE user_id = ?
    ORDER BY times_used DESC, updated_at DESC, id DESC
    LIMIT ?
  `).all(userId, limit) as TrainingTemplate[];
}

export function deleteTrainingTemplate(userId: number, id: number) {
  const db = getDb();
  const result = db.prepare("DELETE FROM training_templates WHERE id = ? AND user_id = ?").run(id, userId);
  return result.changes > 0;
}

export function getSavedTrainingPlan(userId: number): TrainingPlan | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT id, user_id, title, summary, plan_json, generated_by, model, used_fallback, created_at, updated_at
    FROM training_plans
    WHERE user_id = ?
  `).get(userId) as TrainingPlanRow | undefined;

  if (!row) return null;

  try {
    const parsed = JSON.parse(row.plan_json) as TrainingPlan;
    return {
      ...parsed,
      id: row.id,
      title: row.title || parsed.title,
      summary: row.summary || parsed.summary,
      generated_by: row.generated_by === "ai" ? "ai" : "rules",
      model: row.model || parsed.model || "local-rules",
      used_fallback: Boolean(row.used_fallback),
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  } catch {
    return null;
  }
}

export function saveTrainingPlan(userId: number, plan: TrainingPlan) {
  const db = getDb();
  const now = new Date().toISOString();
  const normalizedPlan: TrainingPlan = {
    ...plan,
    title: (plan.title || `${plan.goal} · 每周 ${plan.training_days_per_week} 天`).slice(0, 120),
    summary: (plan.summary || "根据你的目标和训练记录生成的训练计划。").slice(0, 600),
    generated_by: plan.generated_by === "ai" ? "ai" : "rules",
    model: (plan.model || "local-rules").slice(0, 120),
    used_fallback: Boolean(plan.used_fallback),
    generated_at: plan.generated_at || now
  };

  db.prepare(`
    INSERT INTO training_plans (
      user_id, title, summary, plan_json, generated_by, model, used_fallback, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      title = excluded.title,
      summary = excluded.summary,
      plan_json = excluded.plan_json,
      generated_by = excluded.generated_by,
      model = excluded.model,
      used_fallback = excluded.used_fallback,
      updated_at = excluded.updated_at
  `).run(
    userId,
    normalizedPlan.title,
    normalizedPlan.summary,
    JSON.stringify(normalizedPlan),
    normalizedPlan.generated_by,
    normalizedPlan.model,
    normalizedPlan.used_fallback ? 1 : 0,
    now,
    now
  );

  return getSavedTrainingPlan(userId) ?? normalizedPlan;
}

export function getExercises(filters?: {
  muscle_group?: string;
  training_type?: string;
  equipment?: string;
  q?: string;
}) {
  const cacheKey = JSON.stringify({
    muscle_group: filters?.muscle_group ?? "",
    training_type: filters?.training_type ?? "",
    equipment: filters?.equipment ?? "",
    q: filters?.q?.trim() ?? ""
  });
  const cached = exercisesQueryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < DICT_CACHE_TTL_MS) {
    return cached.items;
  }

  const db = getDb();
  const where: string[] = [];
  const params: Record<string, string> = {};

  if (filters?.muscle_group) {
    if (filters.muscle_group === "手臂") {
      where.push("(muscle_group = @muscle_group OR muscle_group IN ('二头', '三头'))");
      params.muscle_group = filters.muscle_group;
    } else {
      where.push("muscle_group = @muscle_group");
      params.muscle_group = filters.muscle_group;
    }
  }

  if (filters?.training_type) {
    where.push("training_type = @training_type");
    params.training_type = filters.training_type;
  }

  if (filters?.equipment) {
    if (filters.equipment === "固定器械") {
      where.push(`equipment IN (${fixedMachineEquipmentTypes.map((_, index) => `@fixed_equipment_${index}`).join(", ")})`);
      fixedMachineEquipmentTypes.forEach((equipment, index) => {
        params[`fixed_equipment_${index}`] = equipment;
      });
    } else {
      where.push("equipment = @equipment");
      params.equipment = filters.equipment;
    }
  }

  if (filters?.q) {
    const aliasNames = namesMatchingAlias(filters.q);
    aliasNames.forEach((name, i) => { params[`alias_${i}`] = name; });
    const aliasSql = aliasNames.length ? ` OR name IN (${aliasNames.map((_, i) => `@alias_${i}`).join(", ")})` : "";
    where.push(`(name LIKE @q OR secondary_muscles LIKE @q OR tips LIKE @q${aliasSql})`);
    params.q = `%${filters.q}%`;
  }

  const sql = `
    SELECT *
    FROM exercises
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY
      CASE training_type
        WHEN '力量训练' THEN 1
        WHEN '有氧运动' THEN 2
        WHEN '无氧运动' THEN 3
        ELSE 4
      END,
      id ASC
  `;

  const rows = db.prepare(sql).all(params) as Exercise[];
  const items = rows.map((exercise) => ({ ...exercise, demo_media_url: reviewedDemoCard(exercise.name) ?? exercise.demo_media_url }));
  exercisesQueryCache.set(cacheKey, { items, ts: Date.now() });
  return items;
}

export function getQuotaSummary(userId: number): QuotaSummary {
  const db = getDb();
  const now = new Date().toISOString();
  const today = todayLocalDate();
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(userId) as { role: PublicUser["role"] } | undefined;
  const entitlement = db.prepare(`
    SELECT *
    FROM entitlements
    WHERE user_id = ?
      AND status = 'active'
      AND starts_at <= ?
      AND (expires_at IS NULL OR expires_at > ?)
    ORDER BY daily_ai_quota DESC, expires_at DESC
    LIMIT 1
  `).get(userId, now, now) as Entitlement | undefined;

  const dailyQuota = entitlement?.daily_ai_quota ?? (user?.role === "guest" ? GUEST_DAILY_AI_QUOTA : FREE_DAILY_AI_QUOTA);
  const used = db.prepare(`
    SELECT COUNT(*) as count
    FROM ai_usage_logs
    WHERE user_id = ?
      AND date = ?
      AND quota_charged = 1
  `).get(userId, today) as { count: number };

  return {
    plan: entitlement ? "pro" : user?.role === "guest" ? "guest" : "free",
    daily_quota: dailyQuota,
    used_today: used.count,
    remaining_today: Math.max(0, dailyQuota - used.count),
    entitlement_expires_at: entitlement?.expires_at ?? null
  };
}

export function recordAiUsage(input: {
  user_id: number;
  task_type?: "image" | "text" | "advice" | "training_plan";
  image_path: string | null;
  mode: AiMode;
  model: string;
  status: AiUsageStatus;
  quota_charged: boolean;
  error_message?: string;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ai_usage_logs (
      user_id, date, task_type, image_path, mode, model, status, quota_charged, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.user_id,
    todayLocalDate(),
    input.task_type ?? "image",
    input.image_path,
    input.mode,
    input.model,
    input.status,
    input.quota_charged ? 1 : 0,
    (input.error_message ?? "").slice(0, 1000),
    now
  );
}

export function getDashboardData(userId: number, timeZone?: string): DashboardData {
  const db = getDb();
  const today = timeZone ? formatLocalDate(new Date(), timeZone) : todayLocalDate();
  const days = lastNDays(7, timeZone);
  const settings = getSettings(userId);

  const todayFood = db.prepare(`
    SELECT
      COALESCE(SUM(total_calories), 0) as calories,
      COALESCE(SUM(total_protein), 0) as protein,
      COALESCE(SUM(total_carbs), 0) as carbs,
      COALESCE(SUM(total_fat), 0) as fat
    FROM food_logs
    WHERE user_id = ? AND date = ?
  `).get(userId, today) as { calories: number; protein: number; carbs: number; fat: number };

  const todayMealRows = db.prepare(`
    SELECT
      meal_type,
      COALESCE(SUM(total_calories), 0) as calories,
      COALESCE(SUM(total_protein), 0) as protein
    FROM food_logs
    WHERE user_id = ? AND date = ?
    GROUP BY meal_type
  `).all(userId, today) as Array<{ meal_type: MealType; calories: number; protein: number }>;
  const todayMealMap = new Map(todayMealRows.map((row) => [row.meal_type, row]));

  const todayTraining = db.prepare(`
    SELECT
      COUNT(*) as exercise_count,
      COALESCE(SUM(duration_minutes), 0) as training_minutes,
      GROUP_CONCAT(DISTINCT muscle_group) as muscles
    FROM training_logs
    WHERE user_id = ? AND date = ?
  `).get(userId, today) as { exercise_count: number; training_minutes: number; muscles: string | null };

  const workoutSeconds = getWorkoutSessions(userId,today,today).reduce((sum,s) => sum+s.duration_seconds,0);
  const todayTrainingEnergyRows = db.prepare(`
    SELECT training_type, duration_minutes
    FROM training_logs
    WHERE user_id = ? AND date = ?
  `).all(userId, today) as TodayTrainingEnergyRow[];

  const weightRows = db.prepare(`
    SELECT date, weight_kg
    FROM weight_logs
    WHERE user_id = ? AND date >= ?
    ORDER BY date ASC
  `).all(userId, days[0]) as WeightRow[];

  const calorieRows = db.prepare(`
    SELECT date, COALESCE(SUM(total_calories), 0) as calories
    FROM food_logs
    WHERE user_id = ? AND date >= ?
    GROUP BY date
    ORDER BY date ASC
  `).all(userId, days[0]) as CaloriesRow[];

  const weeklyTraining = db.prepare(`
    SELECT muscle_group, COUNT(*) as count
    FROM training_logs
    WHERE user_id = ? AND date >= ?
    GROUP BY muscle_group
    ORDER BY count DESC, muscle_group ASC
  `).all(userId, days[0]) as WeeklyTrainingRow[];
  const weeklyTrainingSessions = (db.prepare(`
    SELECT COUNT(DISTINCT date) as sessions FROM training_logs WHERE user_id = ? AND date >= ?
  `).get(userId, days[0]) as { sessions: number }).sessions;

  const weightMap = new Map(weightRows.map((row) => [row.date, row.weight_kg]));
  const calorieMap = new Map(calorieRows.map((row) => [row.date, row.calories]));
  const bmr = calculateBmr(settings);
  const activityMultiplier = getActivityMultiplier(settings.activity_level);
  const dailyActivityCalories = calculateDailyActivityCalories(settings);
  const lifestyleActivityCalories = Math.max(0, dailyActivityCalories - bmr);
  const exerciseCalories = todayTrainingEnergyRows.reduce(
    (sum, log) =>
      sum +
      estimateTrainingCalories({
        training_type: log.training_type,
        duration_minutes: log.duration_minutes,
        weight_kg: settings.weight_kg
      }),
    0
  );
  const totalBurn = dailyActivityCalories + exerciseCalories;
  const burnRange = estimateBurnRange(totalBurn);
  const dayProgress = getLocalDayProgress(new Date(), timeZone);
  const burnSoFar = dailyActivityCalories * dayProgress + exerciseCalories;
  const calorieBalance = todayFood.calories - totalBurn;
  const calorieDeficit = totalBurn - todayFood.calories;
  const calorieBalanceLow = todayFood.calories - burnRange.high;
  const calorieBalanceHigh = todayFood.calories - burnRange.low;
  const loggedMainMeals = (["早餐", "午餐", "晚餐"] as MealType[]).filter((mealType) => todayMealMap.has(mealType)).length;
  const assessmentStatus = loggedMainMeals >= 3 ? "complete" : "incomplete";
  const mealCompletionPercent = Math.round((loggedMainMeals / 3) * 100);
  const remainingToTarget = settings.target_calories - todayFood.calories;
  const proteinGap = Math.max(0, settings.target_protein - todayFood.protein);

  const dashboardData: DashboardData = {
    settings,
    quota: getQuotaSummary(userId),
    today: {
      calories: round1(todayFood.calories),
      protein: round1(todayFood.protein),
      carbs: round1(todayFood.carbs),
      fat: round1(todayFood.fat),
      meals: mealTypes.map((mealType) => {
        const meal = todayMealMap.get(mealType);
        return {
          meal_type: mealType,
          calories: round1(meal?.calories ?? 0),
          protein: round1(meal?.protein ?? 0),
          logged: Boolean(meal)
        };
      }),
      training_count: todayTraining.exercise_count > 0 || workoutSeconds > 0 ? 1 : 0,
      exercise_count: todayTraining.exercise_count,
      training_minutes: todayTraining.training_minutes,
      workout_seconds: workoutSeconds,
      muscles: todayTraining.muscles ? todayTraining.muscles.split(",") : []
    },
    energy_balance: {
      bmr: round1(bmr),
      activity_multiplier: round1(activityMultiplier),
      lifestyle_activity_calories: round1(lifestyleActivityCalories),
      non_exercise_burn: round1(dailyActivityCalories),
      daily_activity_calories: round1(dailyActivityCalories),
      exercise_calories: round1(exerciseCalories),
      total_burn: round1(totalBurn),
      total_burn_low: round1(burnRange.low),
      total_burn_high: round1(burnRange.high),
      burn_so_far: round1(burnSoFar),
      day_progress: round1(dayProgress),
      calorie_balance: round1(calorieBalance),
      calorie_deficit: round1(calorieDeficit),
      calorie_balance_low: round1(calorieBalanceLow),
      calorie_balance_high: round1(calorieBalanceHigh),
      assessment_status: assessmentStatus,
      logged_main_meals: loggedMainMeals,
      expected_main_meals: 3,
      meal_completion_percent: mealCompletionPercent,
      remaining_to_target: round1(remainingToTarget),
      protein_gap: round1(proteinGap),
      goal_tip: buildDailyGoalTip({
        goal: settings.goal,
        assessmentStatus,
        loggedMainMeals,
        remainingToTarget,
        calorieBalanceLow,
        calorieBalanceHigh,
        proteinGap
      }),
      formula_note: "估算值：基础代谢使用 Mifflin-St Jeor；日常活动量不含单独记录的训练；训练只叠加净消耗。全天总消耗按 ±12% 展示区间。"
    },
    weight_trend: days.flatMap((date) => {
      const weight = weightMap.get(date);
      return weight === undefined ? [] : [{ date, weight_kg: weight }];
    }),
    calorie_trend: days.map((date) => ({
      date,
      calories: round1(calorieMap.get(date) ?? 0)
    })),
    weekly_training: weeklyTraining,
    weekly_training_sessions: weeklyTrainingSessions,
    recent_food_logs: getFoodLogs(userId, 4),
    recent_training_logs: getTrainingLogs(userId, 4),
    instant_advice: {
      title: "",
      summary: "",
      priority_action: "",
      next_meal: "",
      training_focus: "",
      diet_actions: [],
      training_actions: [],
      watchouts: [],
      generated_at: new Date().toISOString(),
      mode: "mock",
      model: "local-rules",
      used_fallback: true
    }
  };

  return {
    ...dashboardData,
    instant_advice: buildInstantCoachAdvice(dashboardData)
  };
}

function buildDailyGoalTip(input: {
  goal: string;
  assessmentStatus: "incomplete" | "complete";
  loggedMainMeals: number;
  remainingToTarget: number;
  calorieBalanceLow: number;
  calorieBalanceHigh: number;
  proteinGap: number;
}) {
  const { goal, assessmentStatus, loggedMainMeals, remainingToTarget, calorieBalanceLow, calorieBalanceHigh, proteinGap } = input;
  const proteinText = proteinGap > 0 ? `蛋白还差约 ${Math.round(proteinGap)}g` : "蛋白目标已基本达成";

  if (assessmentStatus === "incomplete") {
    const calorieText =
      remainingToTarget > 0
        ? `目标内还可摄入约 ${Math.round(remainingToTarget)} kcal`
        : `当前已超过摄入目标约 ${Math.abs(Math.round(remainingToTarget))} kcal`;
    return `已记录 ${loggedMainMeals}/3 顿正餐，${calorieText}，${proteinText}。记录完整后再判断全天热量缺口。`;
  }

  const roundedLow = Math.round(calorieBalanceLow);
  const roundedHigh = Math.round(calorieBalanceHigh);
  const midpoint = Math.round((roundedLow + roundedHigh) / 2);

  if (goal === "增肌") {
    const targetSurplus = 250;
    const calorieGap = Math.max(0, targetSurplus - midpoint);
    if (calorieGap > 0) {
      return `今天距离增肌盈余还差约 ${calorieGap} kcal，${proteinText}，可优先补米饭、土豆、燕麦和鸡胸肉、鱼、豆腐。`;
    }
    return `今天预计已有约 ${midpoint} kcal 热量盈余，${proteinText}，后续以优质蛋白和睡眠恢复为主。`;
  }

  if (goal === "维持") {
    if (roundedLow <= 0 && roundedHigh >= 0) {
      return `今天预计接近维持区间，${proteinText}。单日消耗存在误差，不需要过度补偿。`;
    }
    return midpoint > 0
      ? `今天预计有热量盈余，${proteinText}，后续少加高油零食。`
      : `今天预计有热量缺口，${proteinText}，可按饥饿感少量补充。`;
  }

  if (roundedHigh <= 0) {
    return `今天预计形成约 ${Math.abs(roundedHigh)}–${Math.abs(roundedLow)} kcal 缺口，${proteinText}，优先补充鸡胸肉、鱼、豆腐和蔬菜。`;
  }

  if (roundedLow >= 0) {
    return `今天预计有约 ${roundedLow}–${roundedHigh} kcal 盈余，${proteinText}，后续控制加餐、油脂和含糖饮料。`;
  }

  return `今天预计接近平衡，${proteinText}。继续按目标份量进食，不需要追求单日精确缺口。`;
}

export function createInviteCode(input: {
  label: string;
  intended_email?: string;
  max_redemptions?: number;
  pro_days?: number;
  expires_days?: number;
  created_by_user_id: number;
}) {
  const db = getDb();
  const now = new Date();
  const code = generateInviteCode();
  const expiresAt =
    input.expires_days && input.expires_days > 0
      ? new Date(now.getTime() + input.expires_days * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const result = db.prepare(`
    INSERT INTO invite_codes (
      code_hash, label, intended_email, max_redemptions, redeemed_count,
      pro_days, expires_at, status, created_by_user_id, created_at
    ) VALUES (?, ?, ?, ?, 0, ?, ?, 'active', ?, ?)
  `).run(
    hashInviteCode(code),
    input.label.trim() || "内测邀请",
    input.intended_email ? normalizeEmail(input.intended_email) : "",
    Math.max(1, Math.round(input.max_redemptions ?? 1)),
    Math.max(0, Math.round(input.pro_days ?? 365)),
    expiresAt,
    input.created_by_user_id,
    now.toISOString()
  );

  return {
    code,
    invite: db.prepare("SELECT id, label, intended_email, max_redemptions, redeemed_count, pro_days, expires_at, status, created_at, revoked_at FROM invite_codes WHERE id = ?").get(result.lastInsertRowid) as InviteCode
  };
}

export function listInviteCodes() {
  const db = getDb();
  return db.prepare(`
    SELECT id, label, intended_email, max_redemptions, redeemed_count, pro_days, expires_at, status, created_at, revoked_at
    FROM invite_codes
    ORDER BY created_at DESC, id DESC
    LIMIT 80
  `).all() as InviteCode[];
}

export function revokeInviteCode(id: number) {
  const db = getDb();
  db.prepare(`
    UPDATE invite_codes
    SET status = 'revoked', revoked_at = ?
    WHERE id = ?
  `).run(new Date().toISOString(), id);
}

export function requestPasswordReset(emailInput: string) {
  const db = getDb();
  const email = normalizeEmail(emailInput);
  const user = db.prepare(`
    SELECT id, email
    FROM users
    WHERE email = ? AND role != 'guest' AND status = 'active'
  `).get(email) as { id: number; email: string } | undefined;

  if (!user) return;

  const now = new Date();
  const recentAfter = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
  const recent = db.prepare(`
    SELECT id
    FROM password_reset_requests
    WHERE user_id = ? AND status IN ('pending', 'link_issued') AND requested_at >= ?
    ORDER BY requested_at DESC
    LIMIT 1
  `).get(user.id, recentAfter);

  if (recent) return;

  db.prepare(`
    INSERT INTO password_reset_requests (user_id, email, status, requested_at)
    VALUES (?, ?, 'pending', ?)
  `).run(user.id, user.email, now.toISOString());
}

export function listPasswordResetRequests(limit = 50) {
  const db = getDb();
  return db.prepare(`
    SELECT
      password_reset_requests.id,
      password_reset_requests.user_id,
      password_reset_requests.email,
      users.name AS user_name,
      password_reset_requests.status,
      password_reset_requests.requested_at,
      password_reset_requests.handled_at,
      (
        SELECT MAX(password_reset_tokens.expires_at)
        FROM password_reset_tokens
        WHERE password_reset_tokens.request_id = password_reset_requests.id
          AND password_reset_tokens.used_at IS NULL
      ) AS token_expires_at
    FROM password_reset_requests
    JOIN users ON users.id = password_reset_requests.user_id
    ORDER BY password_reset_requests.requested_at DESC, password_reset_requests.id DESC
    LIMIT ?
  `).all(Math.max(1, Math.min(100, Math.round(limit)))) as PasswordResetRequest[];
}

export function issuePasswordResetToken(requestId: number, adminUserId: number) {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const token = randomBytes(32).toString("base64url");

  const transaction = db.transaction(() => {
    const resetRequest = db.prepare(`
      SELECT password_reset_requests.id, password_reset_requests.user_id
      FROM password_reset_requests
      JOIN users ON users.id = password_reset_requests.user_id
      WHERE password_reset_requests.id = ?
        AND password_reset_requests.status != 'completed'
        AND users.status = 'active'
        AND users.role != 'guest'
    `).get(requestId) as { id: number; user_id: number } | undefined;

    if (!resetRequest) throw new Error("找不到可处理的密码重置申请。");

    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL").run(resetRequest.user_id);
    db.prepare(`
      INSERT INTO password_reset_tokens (
        user_id, request_id, token_hash, expires_at, used_at, created_at, created_by_user_id
      ) VALUES (?, ?, ?, ?, NULL, ?, ?)
    `).run(resetRequest.user_id, resetRequest.id, hashResetToken(token), expiresAt, nowIso, adminUserId);
    db.prepare(`
      UPDATE password_reset_requests
      SET status = 'link_issued', handled_at = ?, handled_by_user_id = ?
      WHERE id = ?
    `).run(nowIso, adminUserId, resetRequest.id);
  });

  transaction();
  return { token, expires_at: expiresAt };
}

export function completePasswordReset(token: string, passwordHash: string) {
  const db = getDb();
  const now = new Date().toISOString();

  const transaction = db.transaction(() => {
    const row = db.prepare(`
      SELECT password_reset_tokens.id, password_reset_tokens.user_id, password_reset_tokens.request_id
      FROM password_reset_tokens
      JOIN users ON users.id = password_reset_tokens.user_id
      WHERE password_reset_tokens.token_hash = ?
        AND password_reset_tokens.used_at IS NULL
        AND password_reset_tokens.expires_at > ?
        AND users.status = 'active'
        AND users.role != 'guest'
    `).get(hashResetToken(token), now) as { id: number; user_id: number; request_id: number | null } | undefined;

    if (!row) throw new Error("重置链接无效或已过期，请重新申请。");

    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash, now, row.user_id);
    db.prepare("UPDATE password_reset_tokens SET used_at = ? WHERE id = ?").run(now, row.id);
    if (row.request_id) {
      db.prepare("UPDATE password_reset_requests SET status = 'completed', handled_at = ? WHERE id = ?").run(now, row.request_id);
    }
    db.prepare("DELETE FROM user_sessions WHERE user_id = ?").run(row.user_id);

    return db.prepare("SELECT * FROM users WHERE id = ?").get(row.user_id) as UserRow;
  });

  return publicUserFromRow(transaction());
}

export function listAdminUsers(): AdminUser[] {
  const db = getDb();
  const users = db.prepare(`
    SELECT id, email, name, role, status, created_at
    FROM users
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  `).all() as PublicUser[];

  return users.map((user) => ({
    ...user,
    quota: getQuotaSummary(user.id),
    entitlements: getEntitlements(user.id)
  }));
}

export function getEntitlements(userId: number) {
  const db = getDb();
  return db.prepare(`
    SELECT *
    FROM entitlements
    WHERE user_id = ?
    ORDER BY created_at DESC, id DESC
  `).all(userId) as Entitlement[];
}

export function grantEntitlement(input: {
  user_id: number;
  days: number;
  source?: EntitlementSource;
  created_by_user_id: number;
}) {
  const now = new Date().toISOString();
  return createEntitlementRow({
    user_id: input.user_id,
    source: input.source ?? "admin_grant",
    daily_ai_quota: PRO_DAILY_AI_QUOTA,
    days: Math.max(0, Math.round(input.days)),
    created_by_user_id: input.created_by_user_id,
    now
  });
}

function createEntitlementRow(input: {
  user_id: number;
  source: EntitlementSource;
  daily_ai_quota: number;
  days: number;
  created_by_user_id?: number;
  now: string;
}) {
  const db = getDb();
  const expiresAt =
    input.days > 0 ? new Date(new Date(input.now).getTime() + input.days * 24 * 60 * 60 * 1000).toISOString() : null;
  const result = db.prepare(`
    INSERT INTO entitlements (
      user_id, plan, source, status, daily_ai_quota, starts_at, expires_at,
      created_at, revoked_at, created_by_user_id
    ) VALUES (?, 'pro', ?, 'active', ?, ?, ?, ?, NULL, ?)
  `).run(input.user_id, input.source, input.daily_ai_quota, input.now, expiresAt, input.now, input.created_by_user_id ?? null);

  return db.prepare("SELECT * FROM entitlements WHERE id = ?").get(result.lastInsertRowid) as Entitlement;
}

export function revokeEntitlement(id: number) {
  const db = getDb();
  db.prepare(`
    UPDATE entitlements
    SET status = 'revoked', revoked_at = ?
    WHERE id = ?
  `).run(new Date().toISOString(), id);
}

export function listAiUsageLogs(limit = 100) {
  const db = getDb();
  return db.prepare(`
    SELECT
      ai_usage_logs.id,
      ai_usage_logs.user_id,
      users.email as user_email,
      ai_usage_logs.date,
      ai_usage_logs.task_type,
      ai_usage_logs.image_path,
      ai_usage_logs.mode,
      ai_usage_logs.model,
      ai_usage_logs.status,
      ai_usage_logs.quota_charged,
      ai_usage_logs.error_message,
      ai_usage_logs.created_at
    FROM ai_usage_logs
    JOIN users ON users.id = ai_usage_logs.user_id
    ORDER BY ai_usage_logs.created_at DESC, ai_usage_logs.id DESC
    LIMIT ?
  `).all(limit) as AiUsageLog[];
}

export function getAdminOverview(): AdminOverview {
  const db = getDb();
  const today = todayLocalDate();
  const days = lastNDays(7);
  const firstDay = days[0];
  const now = new Date().toISOString();

  const userTotal = db.prepare("SELECT COUNT(*) as count FROM users").get() as CountRow;
  const activeToday = db.prepare("SELECT COUNT(DISTINCT user_id) as count FROM user_sessions WHERE last_seen_at >= ?").get(today) as CountRow;
  const registered7d = db.prepare("SELECT COUNT(*) as count FROM users WHERE created_at >= ?").get(firstDay) as CountRow;
  const proActive = db.prepare(`
    SELECT COUNT(DISTINCT user_id) as count
    FROM entitlements
    WHERE status = 'active'
      AND starts_at <= ?
      AND (expires_at IS NULL OR expires_at > ?)
  `).get(now, now) as CountRow;

  const foodToday = db.prepare("SELECT COUNT(*) as count FROM food_logs WHERE date = ?").get(today) as CountRow;
  const trainingToday = db.prepare("SELECT COUNT(*) as count FROM training_logs WHERE date = ?").get(today) as CountRow;
  const food7d = db.prepare("SELECT COUNT(*) as count FROM food_logs WHERE date >= ?").get(firstDay) as CountRow;
  const training7d = db.prepare("SELECT COUNT(*) as count FROM training_logs WHERE date >= ?").get(firstDay) as CountRow;

  const aiRows = db.prepare(`
    SELECT date, status, COUNT(*) as count, COALESCE(SUM(quota_charged), 0) as charged
    FROM ai_usage_logs
    WHERE date >= ?
    GROUP BY date, status
  `).all(firstDay) as Array<{ date: string; status: AiUsageStatus; count: number; charged: number }>;

  const aiByDate = new Map(
    days.map((date) => [
      date,
      {
        date,
        total: 0,
        charged: 0,
        success: 0,
        fallback: 0,
        failed: 0,
        quota_denied: 0
      }
    ])
  );

  for (const row of aiRows) {
    const bucket = aiByDate.get(row.date);
    if (!bucket) continue;
    bucket.total += row.count;
    bucket.charged += row.charged;
    if (row.status === "success") bucket.success += row.count;
    if (row.status === "fallback") bucket.fallback += row.count;
    if (row.status === "failed") bucket.failed += row.count;
    if (row.status === "quota_denied") bucket.quota_denied += row.count;
  }

  const todayAi = aiByDate.get(today) ?? {
    date: today,
    total: 0,
    charged: 0,
    success: 0,
    fallback: 0,
    failed: 0,
    quota_denied: 0
  };
  const costPerRecognitionCny = normalizeCostPerRecognition();
  const charged7d = days.reduce((sum, date) => sum + (aiByDate.get(date)?.charged ?? 0), 0);

  const latestBackup = db.prepare(`
    SELECT status, created_at
    FROM system_backups
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  `).get() as { status: string; created_at: string } | undefined;

  let databaseOk = true;
  try {
    db.prepare("SELECT 1").get();
  } catch {
    databaseOk = false;
  }

  return {
    users: {
      total: userTotal.count,
      active_today: activeToday.count,
      registered_7d: registered7d.count,
      pro_active: proActive.count
    },
    records: {
      food_today: foodToday.count,
      training_today: trainingToday.count,
      food_7d: food7d.count,
      training_7d: training7d.count
    },
    ai: {
      today_total: todayAi.total,
      today_charged: todayAi.charged,
      today_success: todayAi.success,
      today_fallback: todayAi.fallback,
      today_failed: todayAi.failed,
      today_quota_denied: todayAi.quota_denied,
      cost_per_recognition_cny: costPerRecognitionCny,
      estimated_cost_cny_today: roundMoney(todayAi.charged * costPerRecognitionCny),
      estimated_cost_cny_7d: roundMoney(charged7d * costPerRecognitionCny),
      last_7d: days.map((date) => aiByDate.get(date)!)
    },
    system: {
      database_ok: databaseOk,
      latest_backup_at: latestBackup?.created_at ?? null,
      latest_backup_status: latestBackup?.status ?? null
    }
  };
}

function normalizeCostPerRecognition() {
  const configured = Number(process.env.FITLOG_AI_COST_PER_RECOGNITION_CNY);
  return Number.isFinite(configured) && configured >= 0 ? configured : 0.03;
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function listSystemBackups(limit = 20) {
  const db = getDb();
  return db.prepare(`
    SELECT id, file_name, file_size, status, error_message, created_at
    FROM system_backups
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `).all(limit) as SystemBackup[];
}

export function recordSystemBackup(input: {
  file_name: string;
  file_path: string;
  file_size: number;
  status: "success" | "failed";
  error_message?: string;
  created_by_user_id: number;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO system_backups (
      file_name, file_path, file_size, status, error_message, created_by_user_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.file_name,
    input.file_path,
    Math.max(0, Math.round(input.file_size)),
    input.status,
    (input.error_message ?? "").slice(0, 1000),
    input.created_by_user_id,
    now
  );

  return db.prepare(`
    SELECT id, file_name, file_size, status, error_message, created_at
    FROM system_backups
    WHERE id = ?
  `).get(result.lastInsertRowid) as SystemBackup;
}

export function getPublicUserByEmail(email: string) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as UserRow | undefined;
  return row ? publicUserFromRow(row) : null;
}

function hashInviteCode(code: string) {
  return createHash("sha256").update(normalizeInviteCode(code)).digest("hex");
}

function hashResetToken(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

function normalizeInviteCode(code: string) {
  return code.trim().replace(/\s+/g, "").toUpperCase();
}

function generateInviteCode() {
  return `FIT-${randomBytes(4).toString("hex").toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}
