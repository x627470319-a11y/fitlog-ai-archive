import { createHash } from "node:crypto";
import { reviewedDemoCard } from "@/lib/shared/exerciseDemo";
import type { NextRequest } from "next/server";
import { AuthError, hashSessionToken, requireCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { getAvailableCoachDemoUrl, sanitizeMediaUrlForTier } from "@/lib/server/exerciseMedia";
import { upsertProgram } from "@/lib/server/programsDb";
import { buildGymCatalog } from "@/features/gym/catalog";
import {
  MAX_USER_PROGRAM_DAYS, MAX_USER_PROGRAM_EXERCISES, PROGRAMS_FEATURE, normalizeSchedule, parseProgramInput, publishProblem, userProgramFromDetail,
  type CoachAdmin, type CoachPublic, type ExerciseMatch, type ProgramAdminRow, type ProgramDetail, type ProgramExerciseResolved,
  type ProgramInput, type ProgramLicenseStatus, type ProgramSummary, type ProgramVisibility, type UserProgram, type UserProgramData,
  licenseStatuses, visibilities
} from "@/lib/shared/programs";
import { muscleGroups, trainingTypes, type Exercise, type PublicUser, type TrainingType } from "@/lib/shared/types";
import { TRAINING_LIMITS, TRAINING_TEXT_LIMITS } from "@/lib/shared/limits";

// ---------------------------------------------------------------------------
// Feature flag: 燃记教练计划 is internal-test only. Admins + an admin-managed allowlist.
// FITLOG_PROGRAMS=off disables it for everyone (including admins).
// ---------------------------------------------------------------------------
export function programsFeatureDisabled() {
  return (process.env.FITLOG_PROGRAMS ?? "").trim().toLowerCase() === "off";
}
/**
 * Scheme A: Training plans (三分化、五分化、臀腿计划、饮食计算器) are open to all logged-in users!
 * Only when FITLOG_PROGRAMS=off is the feature disabled.
 */
export function canUsePrograms(user: PublicUser | null): boolean {
  if (!user || programsFeatureDisabled()) return false;
  return true;
}

/**
 * Only Internal Beta (feature_access allowlist), Invited Users (invite_redemptions), and Admins
 * can view Coach A (谭成义) real-person demonstration videos.
 * Regular users see 3D anatomical muscle-highlight standard demonstration videos across all exercises.
 */
export function canViewCoachRealVideo(user: PublicUser | null): boolean {
  if (!user || programsFeatureDisabled()) return false;
  if (user.role === "admin") return true;
  const db = getDb();
  const inBeta = Boolean(
    db.prepare("SELECT 1 FROM feature_access WHERE feature = ? AND user_id = ?").get(PROGRAMS_FEATURE, user.id)
  );
  if (inBeta) return true;
  return Boolean(
    db.prepare("SELECT 1 FROM invite_redemptions WHERE user_id = ? LIMIT 1").get(user.id)
  );
}

export function canUserIdViewCoachRealVideo(userId: number): boolean {
  if (!userId || programsFeatureDisabled()) return false;
  return Boolean(
    getDb()
      .prepare(
        `SELECT 1 FROM users u
         WHERE u.id = ? AND u.status = 'active' AND (
           u.role = 'admin'
           OR EXISTS (SELECT 1 FROM feature_access fa WHERE fa.feature = ? AND fa.user_id = u.id)
           OR EXISTS (SELECT 1 FROM invite_redemptions ir WHERE ir.user_id = u.id)
         )`
      )
      .get(userId, PROGRAMS_FEATURE)
  );
}
/** Users outside the test group get a plain 404 so the feature is not discoverable. */
export function requireProgramsAccess(request: NextRequest) {
  const user = requireCurrentUser(request);
  if (!canUsePrograms(user)) throw new AuthError("Not found", 404);
  return user;
}

export function listFeatureAccess() {
  return getDb().prepare(`SELECT fa.user_id, fa.note, fa.created_at, u.email, u.name, u.role FROM feature_access fa
    JOIN users u ON u.id = fa.user_id WHERE fa.feature = ? ORDER BY fa.created_at DESC`).all(PROGRAMS_FEATURE) as
    Array<{ user_id: number; note: string; created_at: string; email: string; name: string; role: string }>;
}
export function grantFeatureAccess(userId: number, note: string, grantedBy: number) {
  const db = getDb();
  if (!db.prepare("SELECT 1 FROM users WHERE id = ?").get(userId)) throw new Error(`用户 #${userId} 不存在。`);
  db.prepare(`INSERT INTO feature_access (feature, user_id, note, granted_by_user_id, created_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(feature, user_id) DO UPDATE SET note = excluded.note`).run(PROGRAMS_FEATURE, userId, note.slice(0, 120), grantedBy, new Date().toISOString());
}
export function revokeFeatureAccess(userId: number) {
  getDb().prepare("DELETE FROM feature_access WHERE feature = ? AND user_id = ?").run(PROGRAMS_FEATURE, userId);
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------
type CoachRow = { id: number; slug: string; display_name: string; title: string; avatar_url: string; bio: string; is_editorial: number;
  license_status: ProgramLicenseStatus; license_note: string; visibility: ProgramVisibility; sort_order: number; created_at: string; updated_at: string };
type ProgramRow = { id: number; slug: string; coach_id: number | null; title: string; subtitle: string; summary: string; goal: string; level: string;
  days_per_week: number; duration_weeks: number | null; session_minutes: number | null; tags_json: string; schedule_json: string; schedule_note: string;
  phases_json: string; rules_json: string; sources_json: string; attribution: string; license_status: string; license_note: string; visibility: string;
  status: string; sort_order: number; is_builtin: number; admin_locked: number; version: number; updated_at: string };
type DayRow = { id: number; program_id: number; day_index: number; title: string; focus: string; warmup: string; notes: string };
type ExerciseRow = { id: number; day_id: number; position: number; display_name: string; exercise_name: string; match_level: string; sets: number; reps: number;
  reps_label: string; rest_seconds: number; rest_label: string; rpe: number | null; weight_kg: number | null; note: string; key_points_json: string; regression: string; sources_json: string };

const parse = <T,>(raw: string, fallback: T): T => { try { return JSON.parse(raw) as T; } catch { return fallback; } };
const coachPublic = (c: CoachRow): CoachPublic => ({ id: c.id, slug: c.slug, display_name: c.display_name, title: c.title, avatar_url: c.avatar_url, bio: c.bio });

function exerciseLibrary() {
  const rows = getDb().prepare("SELECT * FROM exercises").all() as Exercise[];
  return { rows, byName: new Map(rows.map((e) => [e.name, e])) };
}

/** Test users see: published, visibility internal/public, licence cleared, and coach not hidden/unlicensed. */
function visibleToTesters(p: ProgramRow, coach: CoachRow | undefined) {
  if (p.status !== "published" || p.visibility === "hidden") return false;
  if (p.license_status !== "original" && p.license_status !== "authorized") return false;
  if (coach) {
    if (coach.visibility === "hidden") return false;
    if (!coach.is_editorial && coach.license_status !== "authorized") return false;
  }
  return true;
}

function loadAll() {
  const db = getDb();
  const coaches = new Map((db.prepare("SELECT * FROM coaches").all() as CoachRow[]).map((c) => [c.id, c]));
  const programs = db.prepare("SELECT * FROM programs ORDER BY sort_order, id").all() as ProgramRow[];
  return { coaches, programs };
}

function resolveDays(
  programId: number,
  library: ReturnType<typeof exerciseLibrary>,
  useCoachDemo = true,
  allowCoachRealVideo = true
) {
  const db = getDb();
  const days = db.prepare("SELECT * FROM program_days WHERE program_id = ? ORDER BY day_index").all(programId) as DayRow[];
  const exStmt = db.prepare("SELECT * FROM program_exercises WHERE day_id = ? ORDER BY position");
  return days.map((d) => ({
    day_index: d.day_index, title: d.title, focus: d.focus, warmup: d.warmup, notes: d.notes,
    exercises: (exStmt.all(d.id) as ExerciseRow[]).map((e): ProgramExerciseResolved => {
      const lib = e.exercise_name ? library.byName.get(e.exercise_name) : undefined;
      const coachDemo = useCoachDemo ? getAvailableCoachDemoUrl(e.display_name, e.exercise_name, allowCoachRealVideo) : "";
      const reviewedCard = reviewedDemoCard(e.display_name);
      const cardUrl = sanitizeMediaUrlForTier(reviewedCard ?? lib?.demo_media_url ?? "", allowCoachRealVideo);
      const demoUrl = sanitizeMediaUrlForTier(reviewedCard ?? (coachDemo || cardUrl), allowCoachRealVideo);
      return {
        position: e.position, display_name: e.display_name, exercise_name: lib ? e.exercise_name : "",
        match: (lib ? e.match_level : "none") as ExerciseMatch, sets: e.sets, reps: e.reps, reps_label: e.reps_label, rest_seconds: e.rest_seconds, rest_label: e.rest_label ?? "",
        rpe: e.rpe, weight_kg: e.weight_kg, note: e.note, key_points: parse(e.key_points_json, []), regression: e.regression, sources: parse(e.sources_json, []),
        exercise_id: lib?.id ?? null, muscle_group: lib?.muscle_group ?? "", training_type: lib?.training_type ?? "", equipment: lib?.equipment ?? "",
        demo_media_url: demoUrl,
        card_media_url: cardUrl
      };
    })
  }));
}

/** Gym equipment names a program needs (via the same mapping as the gym library). */
function equipmentFor(days: ReturnType<typeof resolveDays>, library: ReturnType<typeof exerciseLibrary>) {
  const ids = new Set(days.flatMap((d) => d.exercises.map((e) => e.exercise_id)).filter((v): v is number => v !== null));
  const catalog = buildGymCatalog(library.rows.filter((e) => ids.has(e.id)));
  const art = catalog.find((g) => !["bench", "generic"].includes(g.kind)) ?? catalog[0];
  return { names: catalog.map((g) => g.name), art_kind: art?.kind ?? "mat" };
}

function toSummary(p: ProgramRow, coach: CoachRow | undefined, days: ReturnType<typeof resolveDays>, library: ReturnType<typeof exerciseLibrary>): ProgramSummary {
  const all = days.flatMap((d) => d.exercises);
  const linked = all.filter((e) => e.exercise_id !== null);
  const equipment = equipmentFor(days, library);
  return {
    id: p.id, slug: p.slug, title: p.title, subtitle: p.subtitle, summary: p.summary, goal: p.goal as ProgramSummary["goal"], level: p.level as ProgramSummary["level"],
    days_per_week: p.days_per_week, duration_weeks: p.duration_weeks, session_minutes: p.session_minutes, tags: parse(p.tags_json, []),
    equipment: equipment.names, art_kind: equipment.art_kind, bodyweight_only: linked.length > 0 && linked.every((e) => e.equipment === "自重"),
    exercise_count: all.length, missing_count: all.length - linked.length, coach: coach ? coachPublic(coach) : null,
    license_status: p.license_status as ProgramLicenseStatus, visibility: p.visibility as ProgramVisibility, status: p.status as ProgramSummary["status"],
    attribution: p.attribution, version: p.version, updated_at: p.updated_at
  };
}

function toDetail(
  p: ProgramRow,
  coach: CoachRow | undefined,
  library: ReturnType<typeof exerciseLibrary>,
  allowCoachRealVideo = true
): ProgramDetail {
  const days = resolveDays(
    p.id,
    library,
    coach?.slug === "coach-a" || p.slug.startsWith("coach-a-"),
    allowCoachRealVideo
  );
  return {
    ...toSummary(p, coach, days, library), schedule: normalizeSchedule(parse(p.schedule_json, []), days.map((d) => d.day_index)),
    schedule_note: p.schedule_note, phases: parse(p.phases_json, []), rules: parse(p.rules_json, []), sources: parse(p.sources_json, []), days
  };
}

// ---------------------------------------------------------------------------
// Tester-facing reads
// ---------------------------------------------------------------------------
export function listVisiblePrograms(): { programs: ProgramSummary[]; coaches: (CoachPublic & { program_count: number })[] } {
  const { coaches, programs } = loadAll();
  const library = exerciseLibrary();
  const visible = programs.filter((p) => visibleToTesters(p, p.coach_id ? coaches.get(p.coach_id) : undefined));
  const summaries = visible.map((p) => toSummary(p, p.coach_id ? coaches.get(p.coach_id) : undefined, resolveDays(p.id, library), library));
  const coachList = [...coaches.values()].filter((c) => summaries.some((s) => s.coach?.id === c.id)).sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => ({ ...coachPublic(c), program_count: summaries.filter((s) => s.coach?.id === c.id).length }));
  return { programs: summaries, coaches: coachList };
}

/** Admins may preview drafts; testers only see visible programs. */
export function getProgramDetail(slug: string, user: PublicUser): ProgramDetail | null {
  const db = getDb();
  const p = db.prepare("SELECT * FROM programs WHERE slug = ?").get(slug) as ProgramRow | undefined;
  if (!p) return null;
  const coach = p.coach_id ? db.prepare("SELECT * FROM coaches WHERE id = ?").get(p.coach_id) as CoachRow | undefined : undefined;
  if (user.role !== "admin" && !visibleToTesters(p, coach)) return null;
  return toDetail(p, coach, exerciseLibrary(), canViewCoachRealVideo(user));
}

// ---------------------------------------------------------------------------
// User copies
// ---------------------------------------------------------------------------
type UserProgramRow = { id: number; user_id: number; program_id: number | null; program_slug: string; program_version: number; title: string; source_title: string;
  coach_display_name: string; data_json: string; customized: number; gym_imported_at: string | null; created_at: string; updated_at: string };
function toUserProgram(r: UserProgramRow): UserProgram {
  const raw = parse<UserProgramData>(r.data_json, { schedule: [], days: [] });
  const library = exerciseLibrary();
  const byId = new Map(library.rows.map((e) => [e.id, e]));
  const isCoachA = r.program_slug.startsWith("coach-a-") || (r.coach_display_name.includes("燃记教练") || r.coach_display_name.includes("燃记教练"));
  const allowCoachRealVideo = canUserIdViewCoachRealVideo(r.user_id);
  const data: UserProgramData = {
    schedule: Array.isArray(raw.schedule) ? raw.schedule : [],
    days: (Array.isArray(raw.days) ? raw.days : []).map((d) => ({
      ...d,
      exercises: (Array.isArray(d.exercises) ? d.exercises : []).map((e) => {
        const custom = e.exercise_id === null && e.match === "none" && Boolean(e.training_type && e.exercise_name);
        const lib = byId.get(e.exercise_id ?? 0) ?? (!custom && e.exercise_name ? library.byName.get(e.exercise_name) : undefined);
        const coachDemo = isCoachA && !custom ? getAvailableCoachDemoUrl(e.display_name, e.exercise_name || lib?.name || "", allowCoachRealVideo) : "";
        const reviewedCard = custom ? undefined : reviewedDemoCard(e.display_name);
        const cardUrl = sanitizeMediaUrlForTier(reviewedCard ?? lib?.demo_media_url ?? e.card_media_url ?? "", allowCoachRealVideo);
        const fallbackDemo = sanitizeMediaUrlForTier(e.demo_media_url || "", allowCoachRealVideo);
        const demoUrl = sanitizeMediaUrlForTier(reviewedCard ?? (coachDemo || cardUrl || fallbackDemo || ""), allowCoachRealVideo);
        const keyPoints = Array.isArray(e.key_points) && e.key_points.length ? e.key_points : (lib?.steps ? [lib.steps] : []);
        return {
          ...e,
          ...(lib?.training_type && trainingTypes.includes(lib.training_type as TrainingType) ? { training_type: lib.training_type as TrainingType } : {}),
          ...(lib?.muscle_group ? { muscle_group: lib.muscle_group } : {}),
          demo_media_url: demoUrl,
          card_media_url: cardUrl,
          key_points: keyPoints
        };
      })
    }))
  };
  return {
    id: r.id, program_id: r.program_id, program_slug: r.program_slug, program_version: r.program_version, title: r.title, source_title: r.source_title,
    coach_display_name: r.coach_display_name, data, customized: Boolean(r.customized),
    gym_imported_at: r.gym_imported_at, created_at: r.created_at, updated_at: r.updated_at
  };
}

export function listUserPrograms(userId: number) {
  return (getDb().prepare("SELECT * FROM user_programs WHERE user_id = ? ORDER BY updated_at DESC, id DESC").all(userId) as UserProgramRow[]).map(toUserProgram);
}
function savedProgramId(userId: number): number | null {
  const row = getDb().prepare("SELECT program_id FROM user_program_selection WHERE user_id = ?").get(userId) as { program_id: number } | undefined;
  return row?.program_id ?? null;
}

export function userProgramList(userId: number) {
  return getDb().transaction(() => {
    const programs = listUserPrograms(userId);
    const saved = savedProgramId(userId);
    return { user_id: userId, programs, active_program_id: saved ?? programs[0]?.id ?? null, has_active_selection: saved !== null };
  })();
}

/** Check the small plan index before resolving exercise media in a full list. */
export function readUserPrograms(userId: number, previousTag: string | null) {
  const db = getDb();
  return db.transaction(() => {
    const versions = db.prepare("SELECT id, updated_at FROM user_programs WHERE user_id = ? ORDER BY id").all(userId);
    const index = [userId, savedProgramId(userId), canUserIdViewCoachRealVideo(userId), versions];
    const tag = '"' + createHash("sha256").update(JSON.stringify(index)).digest("base64url") + '"';
    return { tag, data: tag === previousTag ? null : userProgramList(userId) };
  })();
}

export function selectUserProgram(userId: number, id: number, onlyIfUnset = false) {
  const db = getDb();
  if (!Number.isSafeInteger(id) || id <= 0) throw new AuthError("请选择有效的计划。", 400);
  return db.transaction(() => {
    if (!db.prepare("SELECT 1 FROM user_programs WHERE id = ? AND user_id = ?").get(id, userId)) throw new AuthError("计划不存在。", 404);
    const conflict = onlyIfUnset ? "DO NOTHING" : "DO UPDATE SET program_id = excluded.program_id";
    db.prepare(`INSERT INTO user_program_selection (user_id, program_id) VALUES (?, ?) ON CONFLICT(user_id) ${conflict}`).run(userId, id);
    return { user_id: userId, active_program_id: savedProgramId(userId)! };
  }).immediate();
}

export function getUserProgram(userId: number, id: number) {
  const row = getDb().prepare("SELECT * FROM user_programs WHERE id = ? AND user_id = ?").get(id, userId) as UserProgramRow | undefined;
  return row ? toUserProgram(row) : null;
}
export function copyProgramToUser(user: PublicUser, slug: string, force = false) {
  const detail = getProgramDetail(slug, user);
  if (!detail) throw new AuthError("Not found", 404);
  const db = getDb();
  return db.transaction(() => {
    if (!force) {
      const existing = db.prepare("SELECT * FROM user_programs WHERE user_id = ? AND program_id = ? ORDER BY (id = (SELECT program_id FROM user_program_selection WHERE user_id = ?)) DESC, id DESC LIMIT 1").get(user.id, detail.id, user.id) as UserProgramRow | undefined;
      if (existing) return { program: toUserProgram(existing), existed: true };
    }
    const first = !db.prepare("SELECT 1 FROM user_programs WHERE user_id = ? LIMIT 1").get(user.id);
    const now = new Date().toISOString();
    const data = userProgramFromDetail(detail);
    const id = Number(db.prepare(`INSERT INTO user_programs (user_id, program_id, program_slug, program_version, title, source_title, coach_display_name, data_json, customized, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(user.id, detail.id, detail.slug, detail.version, detail.title, detail.title,
      detail.coach?.display_name ?? "", JSON.stringify(data), now, now).lastInsertRowid);
    if (first) selectUserProgram(user.id, id);
    return { program: getUserProgram(user.id, id)!, existed: false };
  }).immediate();
}

/** Validates an edited copy. Exercises may be swapped to any library exercise (by id) or kept as free text. */
export function updateUserProgram(userId: number, id: number, body: { title?: unknown; data?: unknown; gym_imported?: unknown; make_active?: unknown; base_updated_at?: unknown }) {
  const stored = getDb().prepare("SELECT * FROM user_programs WHERE user_id = ? AND id = ?").get(userId, id) as UserProgramRow | undefined;
  if (!stored) throw new AuthError("Not found", 404);
  const current = toUserProgram(stored);
  const library = exerciseLibrary();
  const byId = new Map(library.rows.map((e) => [e.id, e]));
  let data: UserProgramData = current.data;
  if (body.data !== undefined) {
    const raw = body.data as Partial<UserProgramData>;
    if (!raw || !Array.isArray(raw.days) || !raw.days.length) throw new Error("计划里至少要有 1 个训练日。");
    let n = 0;
    if (raw.days.length > MAX_USER_PROGRAM_DAYS) throw new Error(`一份计划最多可保存 ${MAX_USER_PROGRAM_DAYS} 个训练日，请合并或移除多余的训练日。`);
    // A weekday clone keeps the source exercise UID. Read coaching from the saved copy,
    // including its original media, instead of accepting guidance from the editing client.
    const previous = parse<Partial<UserProgramData>>(stored.data_json, {});
    const previousDays = Array.isArray(previous?.days) ? previous.days : [];
    const previousExercises = previousDays.flatMap(day => day.exercises ?? []);
    const days = raw.days.map((d, i) => {
      const exercises = Array.isArray(d?.exercises) ? d.exercises : [];
      if (exercises.length > MAX_USER_PROGRAM_EXERCISES) throw new Error(`第 ${i + 1} 个训练日最多可保存 ${MAX_USER_PROGRAM_EXERCISES} 个动作，请移除多余的动作。`);
      return {
        day_index: Number.isInteger(d?.day_index) ? d.day_index : i + 1,
        title: String(d?.title ?? `训练日 ${i + 1}`).slice(0, 40), focus: String(d?.focus ?? "").slice(0, 80),
        exercises: exercises.map((e) => {
          const lib = typeof e?.exercise_id === "number" ? byId.get(e.exercise_id) ?? library.byName.get(e.exercise_name) : undefined;
          const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fb);
          const name = String(e?.display_name ?? "").trim() || lib?.name || "";
          if (!name) throw new Error("动作名称不能为空。");
          if (name.length > TRAINING_TEXT_LIMITS.exercise_name) throw new Error(`动作名称最多 ${TRAINING_TEXT_LIMITS.exercise_name} 个字。`);
          const type = lib?.training_type ?? e.training_type;
          if (type !== undefined && !trainingTypes.includes(type as TrainingType)) throw new Error("请选择有效的训练类型。");
          const muscle = lib?.muscle_group ?? e.muscle_group;
          if (!lib && muscle !== undefined && !muscleGroups.includes(muscle)) throw new Error("请选择有效的训练部位。");
          const minutes = e.duration_minutes;
          if (minutes !== undefined && (!Number.isFinite(minutes) || minutes < 1 || minutes > TRAINING_LIMITS.duration_minutes.max)) {
            throw new Error(`计划时长须在 1 到 ${TRAINING_LIMITS.duration_minutes.max} 分钟之间。`);
          }
          const uid = String(e?.uid || `e${++n}`).slice(0, 20);
          const sameExercise = (previous: typeof e) => previous.uid === uid && previous.display_name === name &&
            previous.exercise_id === (lib?.id ?? null) && (lib !== undefined || (previous.training_type === type && previous.muscle_group === muscle));
          const original = previousDays.find(day => day.day_index === d.day_index)?.exercises?.find(sameExercise)
            ?? previousExercises.find(sameExercise);
          return {
            uid, display_name: name, exercise_name: lib?.name ?? (type ? name : ""), exercise_id: lib?.id ?? null,
            match: (lib ? (e?.match && e.match !== "none" ? e.match : "exact") : "none") as ExerciseMatch,
            sets: Math.round(num(e?.sets, 1, 20, 3)), reps: Math.round(num(e?.reps, 0, 200, 10)), reps_label: String(e?.reps_label ?? "").slice(0, 120),
            weight_kg: e?.weight_kg === null || e?.weight_kg === undefined ? null : num(e.weight_kg, 0, 500, 0),
            rest_seconds: Math.round(num(e?.rest_seconds, 0, 900, 0)), note: String(e?.note ?? "").slice(0, 300),
            ...(original ? {
              key_points: original.key_points, regression: original.regression,
              demo_media_url: original.demo_media_url, card_media_url: original.card_media_url
            } : {}),
            ...(type ? { training_type: type as TrainingType } : {}),
            ...(muscle ? { muscle_group: muscle } : {}),
            ...(minutes !== undefined && (type === "有氧运动" || type === "无氧运动") ? { duration_minutes: minutes } : {}),
            ...(typeof e?.gym_equipment_id === "string" && e.gym_equipment_id ? { gym_equipment_id: e.gym_equipment_id.slice(0, 80) } : {})
          };
        })
      };
    });
    const indexes = days.map(d => d.day_index);
    if (new Set(indexes).size !== indexes.length) throw new Error("训练日编号重复，请刷新后重试。");
    data = { schedule: normalizeSchedule(raw.schedule, indexes), days };
  }
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 40) : current.title;
  const now = new Date(Math.max(Date.now(), Date.parse(current.updated_at) + 1)).toISOString();
  const strip = (d: UserProgramData) => JSON.stringify({ ...d, days: d.days.map((x) => ({ ...x, exercises: x.exercises.map(({ gym_equipment_id: _g, demo_media_url: _d, card_media_url: _c, key_points: _k, regression: _r, ...e }) => e) })) });
  const changed = strip(data) !== strip(current.data) || title !== current.title;
  return getDb().transaction(() => {
    const updated = getDb().prepare(`UPDATE user_programs SET title = ?, data_json = ?, customized = CASE WHEN ? THEN 1 ELSE customized END,
      gym_imported_at = CASE WHEN ? THEN ? ELSE gym_imported_at END, updated_at = ? WHERE id = ? AND user_id = ? AND updated_at = ?`)
      .run(title, JSON.stringify(data), changed ? 1 : 0, body.gym_imported ? 1 : 0, now, now, id, userId, body.base_updated_at ?? current.updated_at);
    if (!updated.changes) throw new AuthError("这份计划已在别处修改，请刷新后再保存。", 409);
    if (body.make_active === true) selectUserProgram(userId, id);
    return getUserProgram(userId, id)!;
  }).immediate();
}
export function deleteUserProgram(userId: number, id: number) {
  const db = getDb();
  return db.transaction(() => {
    const active = savedProgramId(userId);
    const r = db.prepare("DELETE FROM user_programs WHERE id = ? AND user_id = ?").run(id, userId);
    if (!r.changes) throw new AuthError("Not found", 404);
    if (active !== null && active !== id) return active;
    const next = db.prepare("SELECT id FROM user_programs WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1").get(userId) as { id: number } | undefined;
    if (active === id && next) selectUserProgram(userId, next.id);
    return next?.id ?? null;
  }).immediate();
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
export function adminListCoaches(): CoachAdmin[] {
  const db = getDb();
  return (db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM programs p WHERE p.coach_id = c.id) AS program_count FROM coaches c ORDER BY c.sort_order, c.id`).all() as (CoachRow & { program_count: number })[])
    .map((c) => ({ ...coachPublic(c), license_status: c.license_status, license_note: c.license_note, visibility: c.visibility, sort_order: c.sort_order,
      program_count: c.program_count, created_at: c.created_at, updated_at: c.updated_at, is_editorial: Boolean(c.is_editorial) } as CoachAdmin & { is_editorial: boolean }));
}

export function adminSaveCoach(input: Record<string, unknown>, id?: number) {
  const db = getDb();
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const slug = str(input.slug, 60);
  const display_name = str(input.display_name, 30);
  if (!display_name) throw new Error("请填写展示名。");
  const license_status = licenseStatuses.includes(input.license_status as ProgramLicenseStatus) ? input.license_status as ProgramLicenseStatus : "pending";
  const visibility = visibilities.includes(input.visibility as ProgramVisibility) ? input.visibility as ProgramVisibility : "hidden";
  const avatar = str(input.avatar_url, 300);
  if (avatar && !/^(https:\/\/|\/)/.test(avatar)) throw new Error("头像地址需要以 https:// 或 / 开头。");
  const row = { display_name, title: str(input.title, 40), avatar_url: avatar, bio: str(input.bio, 600), license_status,
    license_note: str(input.license_note, 600), visibility, sort_order: Number.isFinite(Number(input.sort_order)) ? Math.round(Number(input.sort_order)) : 100, now: new Date().toISOString() };
  if (id) {
    const r = db.prepare(`UPDATE coaches SET display_name=@display_name, title=@title, avatar_url=@avatar_url, bio=@bio, license_status=@license_status,
      license_note=@license_note, visibility=@visibility, sort_order=@sort_order, updated_at=@now WHERE id=@id`).run({ ...row, id });
    if (!r.changes) throw new AuthError("Not found", 404);
    if (license_status !== "authorized") {
      // Losing authorisation unpublishes that coach's programs immediately.
      db.prepare("UPDATE programs SET status = 'draft', updated_at = ? WHERE coach_id = ? AND status = 'published' AND coach_id NOT IN (SELECT id FROM coaches WHERE is_editorial = 1)").run(row.now, id);
    }
    return id;
  }
  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(slug)) throw new Error("slug 只能用小写字母、数字和短横线。");
  if (db.prepare("SELECT 1 FROM coaches WHERE slug = ?").get(slug)) throw new Error("这个 slug 已经存在。");
  return Number(db.prepare(`INSERT INTO coaches (slug, display_name, title, avatar_url, bio, is_editorial, license_status, license_note, visibility, sort_order, created_at, updated_at)
    VALUES (@slug, @display_name, @title, @avatar_url, @bio, 0, @license_status, @license_note, @visibility, @sort_order, @now, @now)`).run({ ...row, slug }).lastInsertRowid);
}

export function adminListPrograms(): ProgramAdminRow[] {
  const { coaches, programs } = loadAll();
  const library = exerciseLibrary();
  return programs.map((p) => {
    const coach = p.coach_id ? coaches.get(p.coach_id) : undefined;
    return { ...toSummary(p, coach, resolveDays(p.id, library), library), coach_slug: coach?.slug ?? null, license_note: p.license_note,
      sort_order: p.sort_order, is_builtin: Boolean(p.is_builtin), admin_locked: Boolean(p.admin_locked) };
  });
}

/** Export a program in the same JSON shape the admin import accepts. */
export function adminExportProgram(id: number): ProgramInput | null {
  const db = getDb();
  const p = db.prepare("SELECT * FROM programs WHERE id = ?").get(id) as ProgramRow | undefined;
  if (!p) return null;
  const coach = p.coach_id ? db.prepare("SELECT * FROM coaches WHERE id = ?").get(p.coach_id) as CoachRow | undefined : undefined;
  const days = resolveDays(p.id, exerciseLibrary());
  const raw = (db.prepare("SELECT d.day_index, e.exercise_name FROM program_exercises e JOIN program_days d ON d.id = e.day_id WHERE d.program_id = ? ORDER BY d.day_index, e.position").all(id) as { exercise_name: string }[]);
  let k = 0;
  return {
    slug: p.slug, coach_slug: coach?.slug ?? null, title: p.title, subtitle: p.subtitle, summary: p.summary, goal: p.goal as ProgramInput["goal"], level: p.level as ProgramInput["level"],
    days_per_week: p.days_per_week, duration_weeks: p.duration_weeks, session_minutes: p.session_minutes, tags: parse(p.tags_json, []), schedule: parse(p.schedule_json, []),
    schedule_note: p.schedule_note, phases: parse(p.phases_json, []), rules: parse(p.rules_json, []), sources: parse(p.sources_json, []), attribution: p.attribution,
    license_status: p.license_status as ProgramLicenseStatus, license_note: p.license_note, visibility: p.visibility as ProgramVisibility, status: p.status as ProgramInput["status"],
    sort_order: p.sort_order,
    days: days.map((d) => ({ ...d, exercises: d.exercises.map(({ exercise_id: _a, muscle_group: _b, training_type: _c, equipment: _d, demo_media_url: _e, ...e }) => ({ ...e, exercise_name: raw[k++]?.exercise_name ?? e.exercise_name })) }))
  };
}

/** Creates or replaces a program from admin JSON. Enforces the licence/publish rule. Returns warnings for unknown exercises. */
export function adminSaveProgram(raw: unknown) {
  const program = parseProgramInput(raw);
  const db = getDb();
  const coach = program.coach_slug ? db.prepare("SELECT * FROM coaches WHERE slug = ?").get(program.coach_slug) as CoachRow | undefined : undefined;
  if (program.coach_slug && !coach) throw new Error(`找不到教练 ${program.coach_slug}。`);
  const problem = publishProblem(program, coach ? { license_status: coach.license_status, is_editorial: Boolean(coach.is_editorial) } : null);
  if (problem) throw new Error(problem);
  const library = exerciseLibrary();
  const missing = program.days.flatMap((d) => d.exercises.filter((e) => e.exercise_name && !library.byName.has(e.exercise_name)).map((e) => `${d.title} · ${e.display_name}（${e.exercise_name}）`));
  const id = upsertProgram(db, program, { lock: true });
  return { id, warnings: missing.length ? [`以下动作在动作库里找不到，会标记为「动作库暂无」：${missing.join("、")}`] : [] };
}

export function adminSetProgramStatus(id: number, patch: { status?: unknown; visibility?: unknown }) {
  const exported = adminExportProgram(id);
  if (!exported) throw new AuthError("Not found", 404);
  return adminSaveProgram({ ...exported, ...(patch.status ? { status: patch.status } : {}), ...(patch.visibility ? { visibility: patch.visibility } : {}) });
}

/** Built-in programs are archived (and locked) instead of deleted, so the seed does not bring them back. */
export function adminDeleteProgram(id: number) {
  const db = getDb();
  const row = db.prepare("SELECT is_builtin FROM programs WHERE id = ?").get(id) as { is_builtin: number } | undefined;
  if (!row) throw new AuthError("Not found", 404);
  if (row.is_builtin) db.prepare("UPDATE programs SET status = 'archived', admin_locked = 1, updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  else db.prepare("DELETE FROM programs WHERE id = ?").run(id);
}

/** Session lookup for server components (layouts) that only have the cookie value. */
export function userFromSessionToken(token: string | undefined): PublicUser | null {
  if (!token) return null;
  return (getDb().prepare(`SELECT users.id, users.email, users.name, users.role, users.status, users.created_at FROM user_sessions
    JOIN users ON users.id = user_sessions.user_id WHERE user_sessions.token_hash = ? AND user_sessions.expires_at > ? AND users.status = 'active'`)
    .get(hashSessionToken(token), new Date().toISOString()) as PublicUser | undefined) ?? null;
}
