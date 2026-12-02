// 燃记教练计划 tables: coaches → programs → program_days → program_exercises, user copies, and the
// feature allowlist. Called from initializeDb(); idempotent (CREATE IF NOT EXISTS + slug upserts).
import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import type { ProgramInput } from "@/lib/shared/programs";
import { coachProgramSeed } from "@/lib/server/programSeedCoach";
import { editorialProgramSeed } from "@/lib/server/programSeedEditorial";

export function initializeProgramTables(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS coaches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      is_editorial INTEGER NOT NULL DEFAULT 0,
      license_status TEXT NOT NULL DEFAULT 'pending',
      license_note TEXT NOT NULL DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'hidden',
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      coach_id INTEGER,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      goal TEXT NOT NULL DEFAULT '综合',
      level TEXT NOT NULL DEFAULT '新手',
      days_per_week INTEGER NOT NULL DEFAULT 3,
      duration_weeks INTEGER,
      session_minutes INTEGER,
      tags_json TEXT NOT NULL DEFAULT '[]',
      schedule_json TEXT NOT NULL DEFAULT '[]',
      schedule_note TEXT NOT NULL DEFAULT '',
      phases_json TEXT NOT NULL DEFAULT '[]',
      rules_json TEXT NOT NULL DEFAULT '[]',
      sources_json TEXT NOT NULL DEFAULT '[]',
      attribution TEXT NOT NULL DEFAULT '',
      license_status TEXT NOT NULL DEFAULT 'pending',
      license_note TEXT NOT NULL DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'internal',
      status TEXT NOT NULL DEFAULT 'draft',
      sort_order INTEGER NOT NULL DEFAULT 100,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      admin_locked INTEGER NOT NULL DEFAULT 0,
      content_hash TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS program_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL,
      day_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      focus TEXT NOT NULL DEFAULT '',
      warmup TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      UNIQUE(program_id, day_index),
      FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS program_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      display_name TEXT NOT NULL,
      exercise_name TEXT NOT NULL DEFAULT '',
      match_level TEXT NOT NULL DEFAULT 'exact',
      sets INTEGER NOT NULL DEFAULT 3,
      reps INTEGER NOT NULL DEFAULT 10,
      reps_label TEXT NOT NULL DEFAULT '',
      rest_seconds INTEGER NOT NULL DEFAULT 0,
      rest_label TEXT NOT NULL DEFAULT '',
      rpe REAL,
      weight_kg REAL,
      note TEXT NOT NULL DEFAULT '',
      key_points_json TEXT NOT NULL DEFAULT '[]',
      regression TEXT NOT NULL DEFAULT '',
      sources_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (day_id) REFERENCES program_days(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      program_id INTEGER,
      program_slug TEXT NOT NULL DEFAULT '',
      program_version INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      source_title TEXT NOT NULL DEFAULT '',
      coach_display_name TEXT NOT NULL DEFAULT '',
      data_json TEXT NOT NULL,
      customized INTEGER NOT NULL DEFAULT 0,
      gym_imported_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS user_program_selection (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      program_id INTEGER NOT NULL REFERENCES user_programs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feature_access (
      feature TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      granted_by_user_id INTEGER,
      created_at TEXT NOT NULL,
      PRIMARY KEY (feature, user_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (granted_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_programs_status ON programs(status, visibility, sort_order);
    CREATE INDEX IF NOT EXISTS idx_programs_coach ON programs(coach_id);
    CREATE INDEX IF NOT EXISTS idx_program_days_program ON program_days(program_id, day_index);
    CREATE INDEX IF NOT EXISTS idx_program_exercises_day ON program_exercises(day_id, position);
    CREATE INDEX IF NOT EXISTS idx_user_programs_user ON user_programs(user_id, updated_at DESC);
  `);
  // Internal-beta DBs created before rest_label existed (additive, idempotent).
  const peCols = (db.prepare("PRAGMA table_info(program_exercises)").all() as { name: string }[]).map((c) => c.name);
  if (!peCols.includes("rest_label")) db.exec("ALTER TABLE program_exercises ADD COLUMN rest_label TEXT NOT NULL DEFAULT ''");
  seedCoaches(db);
  for (const program of [...coachProgramSeed, ...editorialProgramSeed]) upsertProgram(db, program, { builtin: true });
}

const SEED_COACHES = [
  { slug: "ranji-editorial", display_name: "燃记编辑部", title: "燃记原创计划", bio: "燃记编辑部按通用训练结构编写的计划，适合作为入门和参考。", is_editorial: 1, license_status: "original", license_note: "燃记原创", visibility: "internal", sort_order: 90 },
  { slug: "coach-a", display_name: "燃记教练", title: "健身教练 · 首位入驻", bio: "首位授权入驻的教练（内测期间用占位名展示）。计划内容整理自教练本人授权的视频素材，每个动作都标注了来源。", is_editorial: 0, license_status: "authorized", license_note: "用户告知：已获燃记教练本人授权（2026-10-19）。授权书待归档。", visibility: "internal", sort_order: 10 },
  { slug: "coach-b", display_name: "燃记教练 B", title: "待入驻", bio: "预留的燃记教练入驻位。授权完成前不展示，也不能发布署名计划。", is_editorial: 0, license_status: "pending", license_note: "尚未签约。", visibility: "hidden", sort_order: 20 }
];

function seedCoaches(db: Database.Database) {
  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO coaches (slug, display_name, title, avatar_url, bio, is_editorial, license_status, license_note, visibility, sort_order, created_at, updated_at)
    VALUES (@slug, @display_name, @title, '', @bio, @is_editorial, @license_status, @license_note, @visibility, @sort_order, @now, @now)
    ON CONFLICT(slug) DO NOTHING
  `);
  for (const coach of SEED_COACHES) insert.run({ ...coach, now });
  applyCoachRenames(db);
}

/** Idempotent data fixes for coach credits; runs on every startup (not only on first seed). */
export function applyCoachRenames(db: Database.Database) {
  const now = new Date().toISOString();
  // 2026-11-02: placeholder credit 「名师 A」 renamed to 「燃记教练」 on existing databases.
  try { db.prepare(`UPDATE coaches SET display_name = '燃记教练', updated_at = ? WHERE slug = 'coach-a' AND display_name = '名师 A'`).run(now); } catch { /* table missing */ }
  try { db.prepare(`UPDATE user_programs SET coach_display_name = '燃记教练' WHERE coach_display_name = '名师 A'`).run(); } catch { /* table missing */ }
  // 2026-11-04: seeded coach-a bio still said 「名师」.
  try { db.prepare(`UPDATE coaches SET bio = REPLACE(bio, '名师', '教练'), updated_at = ? WHERE slug = 'coach-a' AND bio LIKE '%名师%'`).run(now); } catch { /* table missing */ }
  // 2026-11-04: 「名师」 → 「燃记教练」 across the program/coach/venue text this app wrote (not users' own notes).
  // Idempotent: only rows that still contain 名师 are touched. Runs at every startup (db.ts).
  const fix = (col: string) => `${col} = REPLACE(REPLACE(REPLACE(${col}, '名师 A', '燃记教练'), '名师A', '燃记教练'), '名师', '燃记教练')`;
  const targets: Array<[string, string[]]> = [
    ["coaches", ["display_name", "title", "bio", "license_note"]],
    ["programs", ["title", "subtitle", "summary", "phases_json", "rules_json", "schedule_note", "license_note", "attribution"]],
    ["program_days", ["title", "focus", "note", "notes"]],
    ["program_exercises", ["note", "notes", "cue", "key_points_json"]],
    ["user_programs", ["title", "source_title", "coach_display_name", "data_json"]],
  ];
  for (const [table, cols] of targets) {
    let have: Set<string>;
    try { have = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name)); } catch { continue; }
    for (const col of cols) {
      if (!have.has(col)) continue;
      try { db.prepare(`UPDATE ${table} SET ${fix(col)} WHERE ${col} LIKE '%名师%'`).run(); } catch { /* ignore */ }
    }
  }
  // Venue preset 3 default name: 名师专属房 / 教练专属房 → 燃记教练专属房 (user-renamed slots untouched).
  try { db.prepare(`UPDATE user_gym_presets SET name = '燃记教练专属房' WHERE slot = 3 AND name IN ('名师专属房', '教练专属房')`).run(); } catch { /* table missing */ }
  try { db.prepare(`UPDATE user_gym_presets SET ${fix("name")} WHERE name LIKE '%名师%'`).run(); } catch { /* table missing */ }
}

function hashProgram(program: ProgramInput) {
  return createHash("sha256").update(JSON.stringify(program)).digest("hex").slice(0, 16);
}

/**
 * Inserts or replaces a program (by slug). Seeds never overwrite programs an admin edited (admin_locked).
 * Returns the program id.
 */
export function upsertProgram(db: Database.Database, program: ProgramInput, options: { builtin?: boolean; lock?: boolean } = {}) {
  const now = new Date().toISOString();
  const hash = hashProgram(program);
  const existing = db.prepare("SELECT id, admin_locked, content_hash, version FROM programs WHERE slug = ?").get(program.slug) as
    { id: number; admin_locked: number; content_hash: string; version: number } | undefined;
  if (existing && options.builtin && (existing.admin_locked || existing.content_hash === hash)) return existing.id;
  if (existing && !options.builtin && existing.content_hash === hash) {
    if (options.lock) db.prepare("UPDATE programs SET admin_locked = 1 WHERE id = ?").run(existing.id);
    return existing.id;
  }
  const coach = program.coach_slug ? db.prepare("SELECT id FROM coaches WHERE slug = ?").get(program.coach_slug) as { id: number } | undefined : undefined;
  if (program.coach_slug && !coach) throw new Error(`找不到教练 ${program.coach_slug}，请先创建教练。`);
  const row = {
    slug: program.slug, coach_id: coach?.id ?? null, title: program.title, subtitle: program.subtitle, summary: program.summary,
    goal: program.goal, level: program.level, days_per_week: program.days_per_week, duration_weeks: program.duration_weeks, session_minutes: program.session_minutes,
    tags_json: JSON.stringify(program.tags), schedule_json: JSON.stringify(program.schedule), schedule_note: program.schedule_note,
    phases_json: JSON.stringify(program.phases), rules_json: JSON.stringify(program.rules), sources_json: JSON.stringify(program.sources),
    attribution: program.attribution, license_status: program.license_status, license_note: program.license_note, visibility: program.visibility,
    status: program.status, sort_order: program.sort_order, is_builtin: options.builtin ? 1 : 0, admin_locked: options.lock ? 1 : 0,
    content_hash: hash, now
  };
  const write = db.transaction(() => {
    let id: number;
    if (existing) {
      db.prepare(`UPDATE programs SET coach_id=@coach_id, title=@title, subtitle=@subtitle, summary=@summary, goal=@goal, level=@level,
        days_per_week=@days_per_week, duration_weeks=@duration_weeks, session_minutes=@session_minutes, tags_json=@tags_json,
        schedule_json=@schedule_json, schedule_note=@schedule_note, phases_json=@phases_json, rules_json=@rules_json, sources_json=@sources_json,
        attribution=@attribution, license_status=@license_status, license_note=@license_note, visibility=@visibility, status=@status,
        sort_order=@sort_order, admin_locked=MAX(admin_locked, @admin_locked), content_hash=@content_hash, version=version+1, updated_at=@now
        WHERE id=@id`).run({ ...row, id: existing.id });
      id = existing.id;
      db.prepare("DELETE FROM program_days WHERE program_id = ?").run(id);
    } else {
      id = Number(db.prepare(`INSERT INTO programs (slug, coach_id, title, subtitle, summary, goal, level, days_per_week, duration_weeks, session_minutes,
        tags_json, schedule_json, schedule_note, phases_json, rules_json, sources_json, attribution, license_status, license_note, visibility, status,
        sort_order, is_builtin, admin_locked, content_hash, version, created_at, updated_at)
        VALUES (@slug, @coach_id, @title, @subtitle, @summary, @goal, @level, @days_per_week, @duration_weeks, @session_minutes,
        @tags_json, @schedule_json, @schedule_note, @phases_json, @rules_json, @sources_json, @attribution, @license_status, @license_note, @visibility, @status,
        @sort_order, @is_builtin, @admin_locked, @content_hash, 1, @now, @now)`).run(row).lastInsertRowid);
    }
    const insertDay = db.prepare("INSERT INTO program_days (program_id, day_index, title, focus, warmup, notes) VALUES (?, ?, ?, ?, ?, ?)");
    const insertExercise = db.prepare(`INSERT INTO program_exercises (day_id, position, display_name, exercise_name, match_level, sets, reps, reps_label,
      rest_seconds, rest_label, rpe, weight_kg, note, key_points_json, regression, sources_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const day of program.days) {
      const dayId = Number(insertDay.run(id, day.day_index, day.title, day.focus, day.warmup, day.notes).lastInsertRowid);
      for (const e of day.exercises) {
        insertExercise.run(dayId, e.position, e.display_name, e.exercise_name, e.match, e.sets, e.reps, e.reps_label, e.rest_seconds, e.rest_label ?? "", e.rpe, e.weight_kg,
          e.note, JSON.stringify(e.key_points), e.regression, JSON.stringify(e.sources));
      }
    }
    return id;
  });
  return write();
}
