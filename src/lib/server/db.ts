import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { ensureStorageDirs, DATA_DIR, DB_PATH } from "@/lib/server/paths";
import { exerciseSeed } from "@/lib/server/exerciseSeed";
import { generatedExerciseMediaTargets, getAvailableGeneratedExerciseMediaUrl } from "@/lib/server/exerciseMedia";
import { foodLibrarySeed } from "@/lib/server/foodLibrarySeed";
import usdaFoodData from "@/lib/server/data/usdaFoods.json";
import { getDefaultExerciseDemoMedia } from "@/lib/shared/exerciseDemo";
import { applyCoachRenames, initializeProgramTables } from "@/lib/server/programsDb";
import { applyHomeMoves } from "@/lib/server/homeMovesDb";

type DbGlobal = typeof globalThis & {
  fitlogDb?: Database.Database;
};

const globalForDb = globalThis as DbGlobal;
const migrationMarkerPath = path.join(DATA_DIR, ".multiuser-migrated");
const seedMarkerPath = path.join(DATA_DIR, ".db-seed-v4");

export function getDb() {
  if (!globalForDb.fitlogDb) {
    ensureStorageDirs();
    backupBeforeMultiuserMigration();
    const db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
    db.pragma("temp_store = MEMORY");
    db.pragma("cache_size = -20000");
    db.pragma("mmap_size = 268435456");
    db.pragma("foreign_keys = ON");
    initializeDb(db);
    markMultiuserMigrationComplete();
    globalForDb.fitlogDb = db;
  }

  return globalForDb.fitlogDb;
}

function backupBeforeMultiuserMigration() {
  if (!fs.existsSync(DB_PATH) || fs.existsSync(migrationMarkerPath)) {
    return;
  }

  const backupsDir = path.join(DATA_DIR, "backups");
  fs.mkdirSync(backupsDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-");

  for (const suffix of ["", "-wal", "-shm"]) {
    const source = `${DB_PATH}${suffix}`;
    if (!fs.existsSync(source)) continue;
    const target = path.join(backupsDir, `fitlog.sqlite${suffix}.before-multiuser-${stamp}`);
    fs.copyFileSync(source, target);
  }
}

function markMultiuserMigrationComplete() {
  if (!fs.existsSync(migrationMarkerPath)) {
    fs.writeFileSync(migrationMarkerPath, new Date().toISOString());
  }
}

function initializeDb(db: Database.Database) {
  clearLegacyPersonalData(db);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guest_devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      height_cm REAL NOT NULL,
      weight_kg REAL NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      goal TEXT NOT NULL,
      goal_detail TEXT NOT NULL DEFAULT '',
      target_weight_kg REAL NOT NULL DEFAULT 0,
      activity_level TEXT NOT NULL DEFAULT '轻度活动',
      training_experience TEXT NOT NULL DEFAULT '新手',
      training_days_per_week INTEGER NOT NULL DEFAULT 3,
      dietary_preference TEXT NOT NULL DEFAULT '',
      injury_note TEXT NOT NULL DEFAULT '',
      target_calories INTEGER NOT NULL,
      target_protein INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weight_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS food_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      image_path TEXT,
      total_calories REAL NOT NULL,
      total_protein REAL NOT NULL,
      total_carbs REAL NOT NULL,
      total_fat REAL NOT NULL,
      confidence TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS food_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      food_log_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      estimated_weight_g REAL NOT NULL,
      calories REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      FOREIGN KEY (food_log_id) REFERENCES food_logs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorite_foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      estimated_weight_g REAL NOT NULL,
      calories REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      times_used INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, name),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS food_library (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      aliases TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      default_weight_g REAL NOT NULL,
      calories_per_100g REAL NOT NULL,
      protein_per_100g REAL NOT NULL,
      carbs_per_100g REAL NOT NULL,
      fat_per_100g REAL NOT NULL,
      source TEXT NOT NULL DEFAULT 'builtin_estimate',
      admin_locked INTEGER NOT NULL DEFAULT 0,
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS training_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      training_type TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      exercise_name TEXT NOT NULL,
      sets INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      weight_kg REAL NOT NULL,
      duration_minutes INTEGER NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS training_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      training_type TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      exercise_name TEXT NOT NULL,
      sets INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      weight_kg REAL NOT NULL,
      duration_minutes INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      times_used INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, name),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS training_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      plan_json TEXT NOT NULL,
      generated_by TEXT NOT NULL DEFAULT 'rules',
      model TEXT NOT NULL DEFAULT 'local-rules',
      used_fallback INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      secondary_muscles TEXT NOT NULL,
      equipment TEXT NOT NULL,
      training_type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      steps TEXT NOT NULL,
      common_mistakes TEXT NOT NULL,
      tips TEXT NOT NULL,
      suggested_sets TEXT NOT NULL DEFAULT '',
      suggested_reps TEXT NOT NULL DEFAULT '',
      suitable_for TEXT NOT NULL DEFAULT '',
      precautions TEXT NOT NULL DEFAULT '',
      demo_media_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      mode TEXT NOT NULL,
      api_key TEXT NOT NULL DEFAULT '',
      base_url TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      text_mode TEXT NOT NULL DEFAULT 'mock',
      text_api_key TEXT NOT NULL DEFAULT '',
      text_base_url TEXT NOT NULL DEFAULT 'https://api.deepseek.com',
      text_model TEXT NOT NULL DEFAULT 'deepseek-chat',
      text_updated_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      task_type TEXT NOT NULL DEFAULT 'image',
      image_path TEXT,
      mode TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      quota_charged INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invite_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code_hash TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL DEFAULT '',
      intended_email TEXT NOT NULL DEFAULT '',
      max_redemptions INTEGER NOT NULL DEFAULT 1,
      redeemed_count INTEGER NOT NULL DEFAULT 0,
      pro_days INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_by_user_id INTEGER,
      created_at TEXT NOT NULL,
      revoked_at TEXT,
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS invite_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invite_code_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      redeemed_at TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (invite_code_id) REFERENCES invite_codes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      requested_at TEXT NOT NULL,
      handled_at TEXT,
      handled_by_user_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (handled_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      request_id INTEGER,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      created_by_user_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (request_id) REFERENCES password_reset_requests(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS entitlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan TEXT NOT NULL DEFAULT 'pro',
      source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      daily_ai_quota INTEGER NOT NULL DEFAULT 30,
      starts_at TEXT NOT NULL,
      expires_at TEXT,
      created_at TEXT NOT NULL,
      revoked_at TEXT,
      created_by_user_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS system_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      error_message TEXT NOT NULL DEFAULT '',
      created_by_user_id INTEGER,
      created_at TEXT NOT NULL,
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS user_program_selection (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      program_id INTEGER NOT NULL REFERENCES user_programs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_theme_preferences (
      user_id INTEGER PRIMARY KEY,
      palette TEXT NOT NULL DEFAULT 'dawn',
      skin TEXT NOT NULL DEFAULT 'soft',
      custom_color TEXT NOT NULL DEFAULT '',
      muscle_style TEXT NOT NULL DEFAULT 'theme',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_onboarding (
      user_id INTEGER PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'pending',
      answers_json TEXT NOT NULL DEFAULT '{}',
      result_json TEXT NOT NULL DEFAULT '{}',
      program_slug TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_gym_layouts (
      user_id INTEGER PRIMARY KEY,
      layout_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_food_logs_user_date ON food_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_food_items_log_id ON food_items(food_log_id);
    CREATE INDEX IF NOT EXISTS idx_food_library_source_cat ON food_library(source, category);
    CREATE INDEX IF NOT EXISTS idx_exercises_muscle_group ON exercises(muscle_group, id);
    CREATE INDEX IF NOT EXISTS idx_favorite_foods_user_used ON favorite_foods(user_id, times_used DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_food_library_category ON food_library(category, name);
    CREATE INDEX IF NOT EXISTS idx_food_library_name ON food_library(name);
    CREATE INDEX IF NOT EXISTS idx_training_logs_user_date ON training_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_training_templates_user_used ON training_templates(user_id, times_used DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_training_plans_user_updated ON training_plans(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON weight_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_ai_usage_user_date ON ai_usage_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_guest_devices_user ON guest_devices(user_id);
    CREATE INDEX IF NOT EXISTS idx_entitlements_user_status ON entitlements(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_password_reset_requests_status ON password_reset_requests(status, requested_at DESC);
    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens(user_id, expires_at DESC);
    CREATE INDEX IF NOT EXISTS idx_system_backups_created ON system_backups(created_at DESC);
  `);

  ensureColumn(db, "exercises", "demo_media_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "ai_settings", "text_mode", "TEXT NOT NULL DEFAULT 'mock'");
  ensureColumn(db, "ai_settings", "text_api_key", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "ai_settings", "text_base_url", "TEXT NOT NULL DEFAULT 'https://api.deepseek.com'");
  ensureColumn(db, "ai_settings", "text_model", "TEXT NOT NULL DEFAULT 'deepseek-chat'");
  ensureColumn(db, "ai_settings", "text_updated_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "ai_usage_logs", "task_type", "TEXT NOT NULL DEFAULT 'image'");
  ensureColumn(db, "user_theme_preferences", "muscle_style", "TEXT NOT NULL DEFAULT 'theme'");
  ensureColumn(db, "user_settings", "goal_detail", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "user_settings", "target_weight_kg", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "user_settings", "training_experience", "TEXT NOT NULL DEFAULT '新手'");
  ensureColumn(db, "user_settings", "training_days_per_week", "INTEGER NOT NULL DEFAULT 3");
  ensureColumn(db, "user_settings", "dietary_preference", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "user_settings", "injury_note", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "food_library", "image_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "food_library", "admin_locked", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "food_library", "is_custom", "INTEGER NOT NULL DEFAULT 0");
  // 扩展营养字段：可空，老数据保持 NULL（界面显示「暂无」）
  ensureColumn(db, "food_library", "fiber_per_100g", "REAL");
  ensureColumn(db, "food_library", "sugar_per_100g", "REAL");
  ensureColumn(db, "food_library", "sodium_mg_per_100g", "REAL");
  ensureColumn(db, "food_library", "source_ref", "TEXT NOT NULL DEFAULT ''");
  seedAiSettings(db);
  const foodCount = (db.prepare("SELECT COUNT(*) as c FROM food_library").get() as { c: number }).c;
  const exerciseCount = (db.prepare("SELECT COUNT(*) as c FROM exercises").get() as { c: number }).c;
  const hasProgramsTable = Boolean(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'programs'").get()
  );
  const expectedMinFoodCount = foodLibrarySeed.length + (usdaFoodData.foods?.length ?? 0) - 50;
  const alreadySeeded =
    fs.existsSync(seedMarkerPath) &&
    foodCount >= expectedMinFoodCount &&
    exerciseCount >= exerciseSeed.length &&
    hasProgramsTable;

  if (!alreadySeeded) {
    backfillUserSettingsQuestionnaire(db);
    seedFoodLibrary(db);
    seedUsdaFoods(db);
    seedExercises(db);
    backfillExerciseDemoMedia(db);
    refreshBuiltinDemoMedia(db);
    initializeProgramTables(db);
    try {
      fs.writeFileSync(seedMarkerPath, new Date().toISOString());
    } catch {
      // ignore read-only fs errors
    }
  }
  // Runs every startup so already-seeded databases also get credit renames.
  applyCoachRenames(db);
  applyHomeMoves(db);
  applyStretchCovers(db);
}

/**
 * 2026-11-03: the 14 warm-up / stretch / yoga exercises shipped with the generic stretch.svg.
 * Point them at their own cover frame (public/exercise-media/stretch/<slug>.webp).
 * Idempotent: only rows still on the generic placeholder are touched, so admin edits survive.
 */
export const STRETCH_COVERS: ReadonlyArray<readonly [string, string]> = [
  ["四足胸椎旋转", "thoracic-rotation-quadruped"],
  ["股四头肌拉伸", "quad-stretch"],
  ["俯卧股四头肌拉伸", "lying-quad-stretch"],
  ["蝴蝶式拉伸", "butterfly-stretch"],
  ["跪姿背阔肌拉伸", "kneeling-lat-stretch"],
  ["颈侧拉伸", "neck-side-stretch"],
  ["手腕绕环", "wrist-circles"],
  ["前臂拉伸", "forearm-stretch"],
  ["踝关节绕环", "ankle-circles"],
  ["坐姿前屈", "seated-forward-bend"],
  ["瑜伽桥式", "yoga-bridge-pose"],
  ["普拉提百次拍击", "pilates-hundred"],
  ["普拉提单腿伸展", "pilates-single-leg-stretch"],
  ["普拉提剪刀腿", "pilates-scissors"],
];

function applyStretchCovers(db: Database.Database) {
  try {
    const update = db.prepare("UPDATE exercises SET demo_media_url = ? WHERE name = ? AND (demo_media_url = '' OR demo_media_url = '/exercise-demos/stretch.svg')");
    db.transaction(() => {
      for (const [name, slug] of STRETCH_COVERS) update.run(`/exercise-media/stretch/${slug}.webp`, name);
    })();
  } catch { /* table missing */ }
}

function seedFoodLibrary(db: Database.Database) {
  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO food_library (
      name, category, aliases, image_url, default_weight_g, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g, source, admin_locked, is_custom, created_at, updated_at
    ) VALUES (
      @name, @category, @aliases, @image_url, @default_weight_g, @calories_per_100g,
      @protein_per_100g, @carbs_per_100g, @fat_per_100g, @source, 0, 0, @created_at, @updated_at
    )
    ON CONFLICT(name) DO UPDATE SET
      category = CASE WHEN food_library.admin_locked = 1 THEN food_library.category ELSE excluded.category END,
      aliases = CASE WHEN food_library.admin_locked = 1 THEN food_library.aliases ELSE excluded.aliases END,
      image_url = CASE
        WHEN food_library.admin_locked = 1 THEN food_library.image_url
        WHEN excluded.image_url != '' THEN excluded.image_url
        ELSE food_library.image_url
      END,
      default_weight_g = CASE WHEN food_library.admin_locked = 1 THEN food_library.default_weight_g ELSE excluded.default_weight_g END,
      calories_per_100g = CASE WHEN food_library.admin_locked = 1 THEN food_library.calories_per_100g ELSE excluded.calories_per_100g END,
      protein_per_100g = CASE WHEN food_library.admin_locked = 1 THEN food_library.protein_per_100g ELSE excluded.protein_per_100g END,
      carbs_per_100g = CASE WHEN food_library.admin_locked = 1 THEN food_library.carbs_per_100g ELSE excluded.carbs_per_100g END,
      fat_per_100g = CASE WHEN food_library.admin_locked = 1 THEN food_library.fat_per_100g ELSE excluded.fat_per_100g END,
      source = CASE WHEN food_library.admin_locked = 1 THEN food_library.source ELSE excluded.source END,
      updated_at = CASE WHEN food_library.admin_locked = 1 THEN food_library.updated_at ELSE excluded.updated_at END,
      admin_locked = food_library.admin_locked,
      is_custom = food_library.is_custom
  `);

  const transaction = db.transaction(() => {
    for (const food of foodLibrarySeed) {
      insert.run({ ...food, image_url: food.image_url ?? "", created_at: now, updated_at: now });
    }
  });

  transaction();
}

type UsdaFoodSeed = {
  name: string;
  category: string;
  aliases: string;
  default_weight_g: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number | null;
  sugar_per_100g: number | null;
  sodium_mg_per_100g: number | null;
  source_ref: string;
};

/**
 * USDA FoodData Central 扩展库（CC0）。幂等：
 * - 名称已存在且不是 usda_fdc 来源（内置 / 用户自定义 / 管理员改过）→ 完全不动；
 * - 已存在的 usda_fdc 行只有在 admin_locked = 0 且 is_custom = 0 时才刷新数值。
 */
function seedUsdaFoods(db: Database.Database) {
  const foods = (usdaFoodData as { foods: UsdaFoodSeed[] }).foods;
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO food_library (
      name, category, aliases, image_url, default_weight_g, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g, fiber_per_100g, sugar_per_100g, sodium_mg_per_100g,
      source, source_ref, admin_locked, is_custom, created_at, updated_at
    ) VALUES (
      @name, @category, @aliases, '', @default_weight_g, @calories_per_100g,
      @protein_per_100g, @carbs_per_100g, @fat_per_100g, @fiber_per_100g, @sugar_per_100g, @sodium_mg_per_100g,
      'usda_fdc', @source_ref, 0, 0, @now, @now
    )
    ON CONFLICT(name) DO UPDATE SET
      category = excluded.category,
      aliases = excluded.aliases,
      default_weight_g = excluded.default_weight_g,
      calories_per_100g = excluded.calories_per_100g,
      protein_per_100g = excluded.protein_per_100g,
      carbs_per_100g = excluded.carbs_per_100g,
      fat_per_100g = excluded.fat_per_100g,
      fiber_per_100g = excluded.fiber_per_100g,
      sugar_per_100g = excluded.sugar_per_100g,
      sodium_mg_per_100g = excluded.sodium_mg_per_100g,
      source_ref = excluded.source_ref,
      updated_at = excluded.updated_at
    WHERE food_library.source = 'usda_fdc' AND food_library.admin_locked = 0 AND food_library.is_custom = 0
      AND (
        food_library.source_ref != excluded.source_ref
        OR food_library.calories_per_100g != excluded.calories_per_100g
        OR food_library.aliases != excluded.aliases
        OR food_library.category != excluded.category
        OR food_library.default_weight_g != excluded.default_weight_g
        OR food_library.fiber_per_100g IS NOT excluded.fiber_per_100g
        OR food_library.sugar_per_100g IS NOT excluded.sugar_per_100g
        OR food_library.sodium_mg_per_100g IS NOT excluded.sodium_mg_per_100g
      )
  `);

  db.transaction(() => {
    for (const food of foods) {
      upsert.run({
        name: food.name,
        category: food.category,
        aliases: food.aliases ?? "",
        default_weight_g: food.default_weight_g,
        calories_per_100g: food.calories_per_100g,
        protein_per_100g: food.protein_per_100g,
        carbs_per_100g: food.carbs_per_100g,
        fat_per_100g: food.fat_per_100g,
        source_ref: food.source_ref,
        fiber_per_100g: food.fiber_per_100g ?? null,
        sugar_per_100g: food.sugar_per_100g ?? null,
        sodium_mg_per_100g: food.sodium_mg_per_100g ?? null,
        now
      });
    }
  })();
}

function clearLegacyPersonalData(db: Database.Database) {
  if (!tableExists(db, "food_logs") || hasColumn(db, "food_logs", "user_id")) {
    return;
  }

  db.exec(`
    DROP TABLE IF EXISTS food_items;
    DROP TABLE IF EXISTS food_logs;
    DROP TABLE IF EXISTS training_logs;
    DROP TABLE IF EXISTS weight_logs;
    DROP TABLE IF EXISTS user_settings;
  `);
}

function tableExists(db: Database.Database, tableName: string) {
  const row = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(tableName);
  return Boolean(row);
}

function hasColumn(db: Database.Database, tableName: string, columnName: string) {
  if (!tableExists(db, tableName)) return false;
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return columns.some((column) => column.name === columnName);
}

function ensureColumn(db: Database.Database, tableName: string, columnName: string, definition: string) {
  if (!hasColumn(db, tableName, columnName)) {
    db.prepare(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`).run();
  }
}

function backfillUserSettingsQuestionnaire(db: Database.Database) {
  db.prepare(`
    UPDATE user_settings
    SET target_weight_kg = weight_kg
    WHERE target_weight_kg IS NULL OR target_weight_kg <= 0
  `).run();
}

function seedAiSettings(db: Database.Database) {
  const now = new Date().toISOString();
  const existing = db.prepare("SELECT id FROM ai_settings WHERE id = 1").get();

  if (existing) {
    return;
  }

  db.prepare(`
    INSERT INTO ai_settings (id, mode, api_key, base_url, model, updated_at)
    VALUES (1, @mode, @api_key, @base_url, @model, @updated_at)
  `).run({
    mode: normalizeAiMode(process.env.FITLOG_AI_MODE),
    api_key: process.env.OPENAI_API_KEY || "",
    base_url: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    model: process.env.OPENAI_MODEL || "",
    updated_at: now
  });
}

function normalizeAiMode(mode: string | undefined) {
  if (mode === "openai" || mode === "openai-compatible" || mode === "compatible" || mode === "mock") {
    return mode === "compatible" ? "openai-compatible" : mode;
  }

  return "mock";
}

function seedExercises(db: Database.Database) {
  const existingNames = new Set(
    (db.prepare("SELECT name FROM exercises").all() as Array<{ name: string }>).map((row) => row.name)
  );

  const insert = db.prepare(`
    INSERT INTO exercises (
      name, muscle_group, secondary_muscles, equipment, training_type,
      difficulty, steps, common_mistakes, tips, suggested_sets,
      suggested_reps, suitable_for, precautions, demo_media_url
    ) VALUES (
      @name, @muscle_group, @secondary_muscles, @equipment, @training_type,
      @difficulty, @steps, @common_mistakes, @tips, @suggested_sets,
      @suggested_reps, @suitable_for, @precautions, @demo_media_url
    )
  `);

  const transaction = db.transaction(() => {
    for (const exercise of exerciseSeed) {
      if (existingNames.has(exercise.name)) continue;
      insert.run({
        ...exercise,
        demo_media_url:
          exercise.demo_media_url ??
          (getAvailableGeneratedExerciseMediaUrl(exercise.name) || getDefaultExerciseDemoMedia(exercise))
      });
    }
  });

  transaction();
}

function backfillExerciseDemoMedia(db: Database.Database) {
  const rows = db.prepare(`
    SELECT id, muscle_group, training_type
    FROM exercises
    WHERE demo_media_url = ''
  `).all() as Array<{ id: number; muscle_group: string; training_type: string }>;

  if (!rows.length) return;

  const update = db.prepare("UPDATE exercises SET demo_media_url = ? WHERE id = ?");
  const transaction = db.transaction(() => {
    for (const row of rows) {
      update.run(getDefaultExerciseDemoMedia(row), row.id);
    }
  });

  transaction();
}

function refreshBuiltinDemoMedia(db: Database.Database) {
  db.prepare(`
    UPDATE exercises
    SET demo_media_url = '/exercise-demos/anaerobic.svg'
    WHERE training_type = '无氧运动'
      AND demo_media_url = '/exercise-demos/strength-push.svg'
  `).run();

  const update = db.prepare("UPDATE exercises SET demo_media_url = ? WHERE name = ? AND demo_media_url != ?");
  const transaction = db.transaction(() => {
    for (const target of generatedExerciseMediaTargets) {
      const availableUrl = getAvailableGeneratedExerciseMediaUrl(target.name);
      if (!availableUrl) continue;
      update.run(availableUrl, target.name, availableUrl);
    }
  });

  transaction();
}
