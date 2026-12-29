// 燃记教练计划（program library）shared types + pure helpers. No server / DOM imports.
import { defaultAmountForMode, trainingLogMode } from "./trainingMode";
import { trainingTypes, type Exercise, type TrainingLog, type TrainingType } from "./types";

export type ProgramLicenseStatus = "original" | "authorized" | "pending" | "revoked";
export type ProgramVisibility = "hidden" | "internal" | "public";
export type ProgramStatus = "draft" | "published" | "archived";
export type ProgramGoal = "增肌" | "减脂" | "力量" | "综合";
export type ProgramLevel = "新手" | "有基础" | "进阶";
/** How a program exercise maps onto the in-app exercise library. */
export type ExerciseMatch = "exact" | "variant" | "approx" | "none";

export const programGoals: ProgramGoal[] = ["增肌", "减脂", "力量", "综合"];
export const programLevels: ProgramLevel[] = ["新手", "有基础", "进阶"];
export const licenseStatuses: ProgramLicenseStatus[] = ["original", "authorized", "pending", "revoked"];
export const visibilities: ProgramVisibility[] = ["hidden", "internal", "public"];
export const programStatuses: ProgramStatus[] = ["draft", "published", "archived"];
export const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];
export const LICENSE_LABELS: Record<ProgramLicenseStatus, string> = { original: "燃记原创", authorized: "已授权", pending: "待授权", revoked: "已撤销" };
export const VISIBILITY_LABELS: Record<ProgramVisibility, string> = { hidden: "隐藏", internal: "内测可见", public: "公开" };
export const STATUS_LABELS: Record<ProgramStatus, string> = { draft: "草稿", published: "已发布", archived: "已下架" };
export const MATCH_LABELS: Record<ExerciseMatch, string> = { exact: "动作库同款", variant: "动作库变式", approx: "动作库近似", none: "动作库暂无" };
export const PROGRAMS_FEATURE = "programs";

export type SourceRef = { label: string; ref?: string; evidence?: string };

export type CoachPublic = { id: number; slug: string; display_name: string; title: string; avatar_url: string; bio: string };
export type CoachAdmin = CoachPublic & {
  license_status: ProgramLicenseStatus; license_note: string; visibility: ProgramVisibility; sort_order: number;
  program_count: number; created_at: string; updated_at: string;
};

export type ProgramExercise = {
  position: number;
  display_name: string;
  /** Library exercise name (stable across databases); '' when the library has nothing usable. */
  exercise_name: string;
  match: ExerciseMatch;
  sets: number;
  reps: number;
  reps_label: string;
  rest_seconds: number;
  /** Human rest guidance from the source (e.g. 30 秒–3 分钟); rest_seconds is only the timer default. */
  rest_label?: string;
  rpe: number | null;
  weight_kg: number | null;
  note: string;
  key_points: string[];
  regression: string;
  sources: SourceRef[];
};
export type ProgramExerciseResolved = ProgramExercise & {
  exercise_id: number | null; muscle_group: string; training_type: string; equipment: string; demo_media_url: string; card_media_url?: string;
};
export type ProgramDay = { day_index: number; title: string; focus: string; warmup: string; notes: string; exercises: ProgramExercise[] };
export type ProgramPhase = { weeks: string; name: string; rule: string };

/** Everything an admin can author / import as JSON. */
export type ProgramInput = {
  slug: string;
  coach_slug: string | null;
  title: string;
  subtitle: string;
  summary: string;
  goal: ProgramGoal;
  level: ProgramLevel;
  days_per_week: number;
  duration_weeks: number | null;
  session_minutes: number | null;
  tags: string[];
  /** 7 entries Mon..Sun; each is a day_index of `days` or null for rest. */
  schedule: (number | null)[];
  schedule_note: string;
  phases: ProgramPhase[];
  rules: string[];
  sources: SourceRef[];
  attribution: string;
  license_status: ProgramLicenseStatus;
  license_note: string;
  visibility: ProgramVisibility;
  status: ProgramStatus;
  sort_order: number;
  days: ProgramDay[];
};

export type ProgramSummary = {
  id: number; slug: string; title: string; subtitle: string; summary: string;
  goal: ProgramGoal; level: ProgramLevel; days_per_week: number; duration_weeks: number | null; session_minutes: number | null;
  tags: string[]; equipment: string[]; art_kind: string; bodyweight_only: boolean; exercise_count: number; missing_count: number;
  coach: CoachPublic | null; license_status: ProgramLicenseStatus; visibility: ProgramVisibility; status: ProgramStatus;
  attribution: string; version: number; updated_at: string;
};
export type ProgramDetail = ProgramSummary & {
  schedule: (number | null)[]; schedule_note: string; phases: ProgramPhase[]; rules: string[]; sources: SourceRef[];
  days: (Omit<ProgramDay, "exercises"> & { exercises: ProgramExerciseResolved[] })[];
};
export type ProgramAdminRow = ProgramSummary & { coach_slug: string | null; license_note: string; sort_order: number; is_builtin: boolean; admin_locked: boolean };

// ---------- user copy ----------
export const MAX_USER_PROGRAM_DAYS = 14;
export const MAX_USER_PROGRAM_EXERCISES = 20;

export type UserProgramExercise = {
  uid: string;
  display_name: string;
  exercise_name: string;
  exercise_id: number | null;
  training_type?: TrainingType;
  muscle_group?: string;
  duration_minutes?: number;
  match: ExerciseMatch;
  sets: number;
  reps: number;
  reps_label: string;
  weight_kg: number | null;
  rest_seconds: number;
  note: string;
  demo_media_url?: string;
  card_media_url?: string;
  key_points?: string[];
  regression?: string;
  /** Gym equipment placement id linked by 一键加入场馆 (e.g. "lat", "mat"). */
  gym_equipment_id?: string;
};
export type UserProgramDay = { day_index: number; title: string; focus: string; exercises: UserProgramExercise[] };
export type UserProgramData = { schedule: (number | null)[]; days: UserProgramDay[] };
export type UserProgram = {
  id: number; program_id: number | null; program_slug: string; program_version: number;
  title: string; source_title: string; coach_display_name: string;
  data: UserProgramData; customized: boolean; gym_imported_at: string | null;
  created_at: string; updated_at: string;
};

/** Monday-first weekday index (0 = 周一). */
export function weekdayIndex(date = new Date()) { return (date.getDay() + 6) % 7; }

export function scheduledProgramDay<Day extends { day_index: number }>(
  data: { days: Day[]; schedule: (number | null)[] }, weekday = weekdayIndex()
) {
  return data.days.find(day => day.day_index === data.schedule[weekday]) ?? null;
}

export function programGymHref(id: number) {
  return `/training/gym?mode=program&programId=${id}`;
}

export function programExerciseMatchesLog(
  e: Pick<UserProgramExercise, "exercise_name" | "display_name" | "training_type" | "muscle_group" | "match">,
  log: Pick<TrainingLog, "exercise_name" | "training_type" | "muscle_group">,
) {
  return (log.exercise_name === e.exercise_name || log.exercise_name === e.display_name) &&
    (!e.training_type || e.training_type === log.training_type) &&
    (e.match !== "none" || !e.muscle_group || e.muscle_group === log.muscle_group);
}

type ExercisePrescription = Pick<UserProgramExercise, "reps" | "reps_label" | "training_type" | "duration_minutes">;
type PrescriptionLibraryExercise = Pick<Exercise, "training_type" | "suggested_reps" | "equipment">;

// Match a dose, never an incidental rest interval inside a coach's instructions.
function durationLabel(label = "") {
  return /^(?:每侧|每边|约)?\s*(\d+(?:\.\d+)?)(?:\s*[-–—~至到]\s*\d+(?:\.\d+)?)?\s*(分钟|秒)/.exec(label.trim());
}

export function programExerciseType(e: ExercisePrescription, libraryExercise?: Pick<Exercise, "training_type"> | null): TrainingType {
  const type = e.training_type ?? libraryExercise?.training_type;
  if (trainingTypes.includes(type as TrainingType)) return type as TrainingType;
  const unit = durationLabel(e.reps_label)?.[2];
  if (e.duration_minutes || unit === "分钟") return "有氧运动";
  return unit === "秒" ? "拉伸" : "力量训练";
}

export function programExerciseMode(e: ExercisePrescription, libraryExercise?: PrescriptionLibraryExercise | null) {
  const type = programExerciseType(e, libraryExercise);
  if (type === "力量训练" && durationLabel(e.reps_label)?.[2] === "秒") return "hold";
  return trainingLogMode(type, libraryExercise);
}

export function programExerciseAmount(e: ExercisePrescription, libraryExercise?: PrescriptionLibraryExercise | null) {
  const mode = programExerciseMode(e, libraryExercise);
  if (mode === "timed" && e.duration_minutes && e.duration_minutes > 0) return e.duration_minutes;
  const label = durationLabel(e.reps_label);
  if (label && (mode === "timed" || mode === "hold")) {
    const seconds = Number(label[1]) * (label[2] === "分钟" ? 60 : 1);
    if (seconds > 0) return mode === "timed" ? seconds / 60 : seconds;
  }
  return defaultAmountForMode(mode, e.reps);
}

/** Readable 「组 × 次」: labels that already describe their own sets (e.g. 「3 组 × 12 + 1 组休息暂停…」) are shown as-is. */
function rawDoseLabel(e: { sets: number; reps: number; reps_label?: string; training_type?: string; duration_minutes?: number }) {
  const label = (e.reps_label ?? "").trim();
  const numericLabel = /^[\d–\-]+$/.test(label || String(e.reps));
  if (e.duration_minutes || ((e.training_type === "有氧运动" || e.training_type === "无氧运动") && numericLabel)) {
    const amount = e.duration_minutes || label || defaultAmountForMode("timed", e.reps);
    return `${e.sets > 1 ? e.sets + " 组 × " : ""}${amount} 分钟`;
  }
  if (label && /组/.test(label)) return label;
  const unit = numericLabel ? (e.training_type === "拉伸" ? " 秒" : " 次") : "";
  return `${e.sets} 组 × ${label || e.reps}${unit}`;
}

export function doseLabel(e: Parameters<typeof rawDoseLabel>[0]) {
  // Also normalize wording saved in existing user programs.
  if ((e.reps_label ?? "").startsWith("按自身（持续不长时间中断）")) return rawDoseLabel(e);
  return rawDoseLabel(e)
    .replace(/\s*×\s*(?:按自身|次数自定)(?=$|[（(])/g, " · 次数自定")
    .replace(/×\s*按自身/, "× 次数自定");
}

export function restDisplayLabel(e: { rest_label?: string; rest_seconds?: number }) {
  if (e.rest_label === "按自身恢复" || e.rest_label === "组间休息自定") return "组间休息自定";
  if (e.rest_label) return `休 ${e.rest_label}`;
  return e.rest_seconds ? `休 ${e.rest_seconds}s` : "";
}

export function normalizeSchedule(value: unknown, dayIndexes: number[]): (number | null)[] {
  const list = Array.isArray(value) ? value : [];
  return Array.from({ length: 7 }, (_, i) => {
    const v = list[i];
    return typeof v === "number" && dayIndexes.includes(v) ? v : null;
  });
}

export function trainingDaysPerWeek(schedule: (number | null)[]) {
  return schedule.filter((v) => v !== null).length;
}

/** Validates/normalises an admin JSON import. Throws Error with a Chinese message. */
export function parseProgramInput(raw: unknown): ProgramInput {
  if (!raw || typeof raw !== "object") throw new Error("计划数据必须是 JSON 对象。");
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const num = (v: unknown, fallback: number | null) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
  const strList = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 300)).filter(Boolean) : []);
  const sources = (v: unknown): SourceRef[] => (Array.isArray(v) ? v.flatMap((s) => {
    if (typeof s === "string") return s.trim() ? [{ label: s.trim().slice(0, 300) }] : [];
    if (!s || typeof s !== "object") return [];
    const o = s as Record<string, unknown>;
    const label = str(o.label, 300); if (!label) return [];
    return [{ label, ref: str(o.ref, 200) || undefined, evidence: str(o.evidence, 60) || undefined }];
  }) : []);
  const slug = str(r.slug, 80);
  if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug)) throw new Error("slug 只能用小写字母、数字和短横线，2–80 位。");
  const title = str(r.title, 60); if (!title) throw new Error("请填写计划名称。");
  const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T) => (list.includes(v as T) ? (v as T) : fallback);
  if (!Array.isArray(r.days) || !r.days.length) throw new Error("至少需要 1 个训练日。");
  const days: ProgramDay[] = r.days.map((d, i) => {
    const o = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
    const dayIndex = Math.round(num(o.day_index, i + 1) ?? i + 1);
    const exercises = Array.isArray(o.exercises) ? o.exercises : [];
    if (!exercises.length) throw new Error(`第 ${dayIndex} 个训练日没有动作。`);
    return {
      day_index: dayIndex, title: str(o.title, 60) || `训练日 ${dayIndex}`, focus: str(o.focus, 120), warmup: str(o.warmup, 1500), notes: str(o.notes, 1500),
      exercises: exercises.map((e, j) => {
        const x = (e && typeof e === "object" ? e : {}) as Record<string, unknown>;
        const display = str(x.display_name, 60) || str(x.exercise_name, 60);
        if (!display) throw new Error(`第 ${dayIndex} 天第 ${j + 1} 个动作没有名称。`);
        const exerciseName = str(x.exercise_name, 60);
        return {
          position: j + 1, display_name: display, exercise_name: exerciseName,
          match: exerciseName ? pick(x.match, ["exact", "variant", "approx", "none"] as const, "exact") : "none",
          sets: Math.max(1, Math.min(20, Math.round(num(x.sets, 3) ?? 3))),
          reps: Math.max(0, Math.min(200, Math.round(num(x.reps, 10) ?? 10))),
          reps_label: str(x.reps_label, 120), rest_label: str(x.rest_label, 40), rest_seconds: Math.max(0, Math.min(900, Math.round(num(x.rest_seconds, 0) ?? 0))),
          rpe: num(x.rpe, null), weight_kg: num(x.weight_kg, null), note: str(x.note, 600),
          key_points: strList(x.key_points), regression: str(x.regression, 60), sources: sources(x.sources)
        };
      })
    };
  });
  const dayIndexes = days.map((d) => d.day_index);
  if (new Set(dayIndexes).size !== dayIndexes.length) throw new Error("训练日 day_index 不能重复。");
  const schedule = normalizeSchedule(r.schedule, dayIndexes);
  return {
    slug, coach_slug: str(r.coach_slug, 80) || null, title, subtitle: str(r.subtitle, 80), summary: str(r.summary, 1000),
    goal: pick(r.goal, programGoals, "综合"), level: pick(r.level, programLevels, "新手"),
    days_per_week: trainingDaysPerWeek(schedule) || days.length,
    duration_weeks: num(r.duration_weeks, null), session_minutes: num(r.session_minutes, null),
    tags: strList(r.tags), schedule, schedule_note: str(r.schedule_note, 300), phases: Array.isArray(r.phases) ? r.phases.flatMap((p) => {
      const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
      return str(o.name, 60) ? [{ weeks: str(o.weeks, 30), name: str(o.name, 60), rule: str(o.rule, 300) }] : [];
    }) : [],
    rules: strList(r.rules), sources: sources(r.sources), attribution: str(r.attribution, 300),
    license_status: pick(r.license_status, licenseStatuses, "pending"), license_note: str(r.license_note, 600),
    visibility: pick(r.visibility, visibilities, "internal"), status: pick(r.status, programStatuses, "draft"),
    sort_order: Math.round(num(r.sort_order, 100) ?? 100), days
  };
}

/** A program may only be published when its content (and coach, if any) is cleared for use. */
export function publishProblem(program: Pick<ProgramInput, "license_status" | "status">, coach: { license_status: ProgramLicenseStatus; is_editorial: boolean } | null) {
  if (program.status !== "published") return null;
  if (program.license_status === "pending" || program.license_status === "revoked") return "内容授权状态为「待授权/已撤销」，不能发布。";
  if (coach && !coach.is_editorial && coach.license_status !== "authorized") return "燃记教练本人尚未完成授权，不能发布署名计划。";
  if (program.license_status === "original" && coach && !coach.is_editorial) return "署名燃记教练的计划请把授权状态设为「已授权」。";
  return null;
}

export function userProgramFromDetail(detail: ProgramDetail): UserProgramData {
  let n = 0;
  return {
    schedule: [...detail.schedule],
    days: detail.days.map((day) => ({
      day_index: day.day_index, title: day.title, focus: day.focus,
      exercises: day.exercises.map((e) => ({
        uid: `e${++n}`, display_name: e.display_name, exercise_name: e.exercise_name, exercise_id: e.exercise_id, match: e.exercise_id ? e.match : "none",
        sets: e.sets, reps: e.reps, reps_label: e.reps_label, weight_kg: e.weight_kg, rest_seconds: e.rest_seconds, note: e.note,
        demo_media_url: e.demo_media_url, card_media_url: e.card_media_url, key_points: e.key_points, regression: e.regression
      }))
    }))
  };
}
