// Unit checks for 名师计划. Run: npm run test:programs
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { homeProgramSeed } from "@/lib/server/programSeedHome";
import { exerciseSeed } from "@/lib/server/exerciseSeed";
import { coachProgramSeed } from "@/lib/server/programSeedCoach";
import { editorialProgramSeed } from "@/lib/server/programSeedEditorial";
import { initializeProgramTables, upsertProgram } from "@/lib/server/programsDb";
import { parseProgramInput, publishProblem, userProgramFromDetail, type ProgramDetail } from "@/lib/shared/programs";
import { buildGymCatalog } from "@/features/gym/catalog";
import { DEFAULT_EQUIPMENT } from "@/features/gym/demo";
import { readStoredLayout, placementProblem, catalogMap } from "@/features/gym/layout";
import { layoutLimitProblem, planGymImport } from "@/features/programs/gymImport";
import { getAvailableCoachDemoUrl, getGeneratedExerciseMediaUrl } from "@/lib/server/exerciseMedia";
import { sanitizeMediaUrlForTier } from "@/lib/server/exerciseMedia";
import { coachMediaFilePath, parseByteRange, safeCoachMediaFile, toGatedCoachMediaUrl } from "@/lib/server/coachMedia";
import { COACH_VIDEOS, posterUrlFor, resolveCoachVideo } from "@/lib/shared/coachVideo";
import sizes from "@/lib/shared/exerciseMediaSizes.json";
import type { Exercise } from "@/lib/shared/types";
import { HOME_PROGRAM_SLUGS, ONBOARDING_PROGRAMS, buildOnboardingAiContext, normalizeOnboardingAnswers, onboardingConstraints, onboardingDays, onboardingGoals, onboardingLocations, onboardingMinutes, recommendPrograms, programDaysPerWeek } from "@/lib/shared/onboarding";
import { buildOnboardingTip, tipFrequencyConflicts } from "@/lib/shared/coachAdvice";
import { estimateDailyTargets } from "@/lib/shared/targetPlanner";
import { defaultAmountForMode } from "@/lib/shared/trainingMode";
import { readFileSync } from "node:fs";

/** Coach real-person clips live in private-media/coach-a and are served via /api/coach-media/<file>. */
function mediaDiskPath(u: string) {
  return u.startsWith("/api/coach-media/") ? `private-media/coach-a/${u.slice("/api/coach-media/".length)}` : `public${u}`;
}

let passed = 0;
const pending: Promise<void>[] = [];
function test(name: string, fn: () => void | Promise<void>) {
  const r = fn();
  if (r instanceof Promise) pending.push(r.then(() => { passed++; console.log("ok -", name); }));
  else { passed++; console.log("ok -", name); }
}
const names = new Set(exerciseSeed.map((e) => e.name));
const all = [...coachProgramSeed, ...editorialProgramSeed];

test("every seed program parses and round-trips through parseProgramInput", () => {
  for (const p of all) {
    const parsed = parseProgramInput(JSON.parse(JSON.stringify(p)));
    assert.equal(parsed.slug, p.slug);
    assert.equal(parsed.days.length, p.days.length);
    assert.deepEqual(parsed.schedule, p.schedule);
  }
});
test("seed exercises reference the library or are flagged none", () => {
  for (const p of all) for (const d of p.days) for (const e of d.exercises) {
    if (e.match === "none") assert.equal(e.exercise_name, "", `${p.slug}/${e.display_name}`);
    else assert.ok(names.has(e.exercise_name), `${p.slug}: ${e.exercise_name} not in library`);
  }
});
test("schedule only references existing day indexes", () => {
  for (const p of all) { const idx = p.days.map((d) => d.day_index); for (const s of p.schedule) assert.ok(s === null || idx.includes(s), p.slug); assert.equal(p.schedule.length, 7); }
});
test("no real coach names in seed content", () => {
  const text = JSON.stringify(all);
  for (const n of ["谭成义", "谭指导", "凯圣王", "谭×凯"]) assert.ok(!text.includes(n), n);
});
test("licence rules: editorial=original, coach=authorized, published only if cleared", () => {
  for (const p of editorialProgramSeed) { assert.equal(p.license_status, "original"); assert.equal(p.coach_slug, "ranji-editorial"); }
  for (const p of coachProgramSeed) assert.equal(p.license_status, "authorized");
  assert.equal(publishProblem({ status: "published", license_status: "pending" }, null) !== null, true);
  assert.equal(publishProblem({ status: "published", license_status: "authorized" }, { license_status: "pending", is_editorial: false }) !== null, true);
  assert.equal(publishProblem({ status: "published", license_status: "authorized" }, { license_status: "authorized", is_editorial: false }), null);
  assert.equal(publishProblem({ status: "draft", license_status: "pending" }, { license_status: "pending", is_editorial: false }), null);
  assert.equal(publishProblem({ status: "published", license_status: "original" }, { license_status: "original", is_editorial: true }), null);
});
test("parseProgramInput rejects bad input", () => {
  assert.throws(() => parseProgramInput({ slug: "Bad Slug", title: "x", days: [] }));
  assert.throws(() => parseProgramInput({ slug: "ok-slug", title: "x", days: [] }));
  assert.throws(() => parseProgramInput({ slug: "ok-slug", title: "x", days: [{ day_index: 1, exercises: [] }] }));
  assert.throws(() => parseProgramInput({ slug: "ok-slug", title: "x", days: [{ day_index: 1, exercises: [{ display_name: "a" }] }, { day_index: 1, exercises: [{ display_name: "b" }] }] }));
  const p = parseProgramInput({ slug: "ok-slug", title: "x", days: [{ exercises: [{ display_name: "a", sets: 99 }] }], schedule: [1, 5, null] });
  assert.equal(p.days[0].exercises[0].sets, 20); assert.equal(p.days[0].exercises[0].match, "none");
  assert.deepEqual(p.schedule, [1, null, null, null, null, null, null]); assert.equal(p.license_status, "pending"); assert.equal(p.status, "draft");
});
test("migration is idempotent; seeds do not overwrite admin-locked programs", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY)");
  initializeProgramTables(db); initializeProgramTables(db);
  const count = (db.prepare("SELECT COUNT(*) AS n FROM programs").get() as { n: number }).n;
  assert.equal(count, all.length);
  assert.equal((db.prepare("SELECT version FROM programs WHERE slug='ranji-ppl-6x'").get() as { version: number }).version, 1);
  const edited = { ...editorialProgramSeed[0], title: "改过的标题" };
  upsertProgram(db, edited, { lock: true });
  initializeProgramTables(db);
  const row = db.prepare("SELECT title, admin_locked, version FROM programs WHERE slug = ?").get(edited.slug) as { title: string; admin_locked: number; version: number };
  assert.equal(row.title, "改过的标题"); assert.equal(row.admin_locked, 1); assert.equal(row.version, 2);
  const coaches = db.prepare("SELECT slug, license_status, visibility FROM coaches ORDER BY sort_order").all() as { slug: string; license_status: string; visibility: string }[];
  assert.deepEqual(coaches.map((c) => c.slug), ["coach-a", "coach-b", "ranji-editorial"]);
  assert.equal(coaches[1].visibility, "hidden");
  const exCount = (db.prepare("SELECT COUNT(*) AS n FROM program_exercises").get() as { n: number }).n;
  assert.equal(exCount, all.reduce((s, p) => s + p.days.reduce((t, d) => t + d.exercises.length, 0), 0));
});

// Gym import against the real library + default layout.
const library: Exercise[] = exerciseSeed.map((e, i) => ({ ...e, id: i + 1, demo_media_url: "" }));
const byName = new Map(library.map((e) => [e.name, e]));
const catalog = buildGymCatalog(library);
function ctxFor(raw: string | null) { return { catalog, layout: readStoredLayout(raw, catalog, DEFAULT_EQUIPMENT).layout, userId: 1, hadSaved: raw !== null, unreadable: false }; }
function exercisesOf(slug: string) { const p = all.find((x) => x.slug === slug)!; return p.days.flatMap((d) => d.exercises.map((e) => ({ id: e.exercise_name ? byName.get(e.exercise_name)!.id : null, name: e.display_name }))); }

test("home bodyweight plan only needs the mat; every move is in the library", () => {
  const plan = planGymImport(ctxFor(null), exercisesOf("ranji-home-bodyweight-3x"));
  const added = plan.needs.filter((n) => n.status === "new").map((n) => n.equipmentId);
  assert.deepEqual(added, ["mat"]);
  assert.deepEqual(plan.unmatched, []);
  assert.equal(plan.limitProblem, null);
  assert.equal(plan.after.items.length, plan.before.items.length + 1);
});
test("PPL adds the pull-up station and links 引体向上 to it; placements are valid", () => {
  const plan = planGymImport(ctxFor(null), exercisesOf("ranji-ppl-6x"));
  const pull = byName.get("引体向上")!.id;
  assert.equal(plan.links[pull], "pullup");
  assert.ok(plan.needs.some((n) => n.equipmentId === "pullup" && n.status === "new"));
  const map = catalogMap(catalog);
  for (const item of plan.after.items) assert.equal(placementProblem(item, plan.after, map), null, item.id);
  // Bench press needs the bench too, but its primary link is the barbell rack.
  assert.equal(plan.links[byName.get("杠铃卧推")!.id], "squat");
});
test("coach programs: every exercise maps to the library and to equipment (no missing moves)", () => {
  for (const slug of ["coach-a-3split-linear", "coach-a-3split-beginner", "coach-a-fatloss-40d"]) {
    const plan = planGymImport(ctxFor(null), exercisesOf(slug));
    assert.deepEqual(plan.unmatched, [], slug);
    for (const id of ["lat", "row", "cable", "dumbbells", "squat"]) assert.ok(plan.needs.some((n) => n.equipmentId === id), `${slug} needs ${id}`);
    assert.ok(plan.needs.some((n) => n.equipmentId === "equipment:罗马椅"), slug);
    assert.ok(plan.needs.some((n) => n.equipmentId === "bench"), slug);
  }
  for (const p of all) for (const d of p.days) for (const e of d.exercises) assert.notEqual(e.match, "none", `${p.slug}/${e.display_name}`);
});
test("new library exercises have media cards (PNG + WebP twin) and coach programs have GIF + WebP demos", async () => {
  const fs = await import("node:fs");
  const sizeMap = sizes as unknown as Record<string, [number, number]>;
  for (const n of [
    "仰卧臂屈伸", "单腿硬拉", "保加利亚深蹲", "徒手深蹲", "罗马尼亚硬拉", "颈前深蹲",
    "哑铃上斜卧推", "单臂绳索下拉", "对握高位下拉", "单臂器械划船", "开肘坐姿划船", "绳索弯举", "Y字侧平举", "高脚杯深蹲"
  ]) {
    assert.ok(byName.has(n), n);
    const url = getGeneratedExerciseMediaUrl(n);
    assert.ok(url, n);
    assert.ok(sizeMap[url], `missing size entry for ${url}`);
    for (const f of [url, url.replace(/\.png$/, ".webp")]) assert.ok(fs.existsSync(`public${f}`), f);
  }
  for (const p of coachProgramSeed) {
    const requireCoachGif = p.slug === "coach-a-3split-linear";
    for (const d of p.days) {
      for (const e of d.exercises) {
        const gif = getAvailableCoachDemoUrl(e.display_name, e.exercise_name);
        if (requireCoachGif) {
          assert.ok(gif.startsWith("/api/coach-media/") && gif.endsWith(".gif"), `${p.slug}/${e.display_name} -> ${gif}`);
        }
        if (gif) {
          assert.ok(sizeMap[gif.replace("/api/coach-media/", "/exercise-media/coach-a/")], `missing size entry for ${gif}`);
          for (const f of [gif, gif.replace(/\.gif$/, ".webp")]) assert.ok(fs.existsSync(mediaDiskPath(f)), f);
        }
      }
    }
  }
  const gobletGif = getAvailableCoachDemoUrl("高脚杯深蹲");
  assert.equal(gobletGif, "/api/coach-media/goblet-squat.gif");
  assert.ok(fs.existsSync(mediaDiskPath(gobletGif)) && fs.existsSync(mediaDiskPath(gobletGif.replace(/\.gif$/, ".webp"))));
  assert.equal(COACH_VIDEOS.length, 132); // 87 + 45 home B-style
  for (const cv of COACH_VIDEOS) {
    assert.ok(cv.sourceType === "coach-a" ? cv.durationSec >= 38 : cv.durationSec >= (cv.badgeLabel ? 2 : 10), `${cv.slug} duration`);
    // Self-generated B demos are seamless loops of ONE real rep (wall-ball ≈2.3 s); the declared
    // duration is the real rep length, not a padded 4 s minimum.
    for (const u of [cv.mp4Url, cv.gifUrl, cv.webpUrl]) {
      assert.ok(fs.existsSync(mediaDiskPath(u)), `missing ${u}`);
      assert.ok(fs.statSync(mediaDiskPath(u)).size > 20_000, `too small ${u}`);
    }
    // QA 1107: every clip has a static poster ≤200KB (posters used to be the animated webp).
    const poster = mediaDiskPath(posterUrlFor(cv));
    assert.ok(fs.existsSync(poster), `missing poster ${poster}`);
    assert.ok(fs.statSync(poster).size <= 200_000, `poster too big ${poster}`);
  }
  for (const p of coachProgramSeed.filter((x) => x.slug === "coach-a-3split-linear")) {
    for (const d of p.days) {
      for (const e of d.exercises) {
        const resolved = resolveCoachVideo(e.display_name, e.exercise_name);
        assert.ok(resolved, `resolveCoachVideo failed for ${e.display_name}`);
      }
    }
  }
});
const userFacing = (p: (typeof coachProgramSeed)[number]) => JSON.stringify({ ...p, license_note: "", sources: [], days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, sources: [] })) })) });
test("名师A content review: no internal notes / bare refs in user-facing text; rest + RPE 10 filled", () => {
  for (const p of coachProgramSeed) {
    const text = userFacing(p);
    for (const bad of ["待核对", "转写", "待名师确认", "regression 字段", "目录#", "库内", "预览片", "存疑", "（或退阶）"]) assert.ok(!text.includes(bad), `${p.slug}: ${bad}`);
    assert.ok(!/#\d{3}/.test(text), `${p.slug}: bare #ref`);
    assert.equal(p.duration_weeks, null); assert.equal(p.session_minutes, null);
    for (const d of p.days) for (const e of d.exercises) assert.ok(e.rest_label && e.rest_seconds > 0, `${p.slug}/${e.display_name} rest`);
  }
  const linear = coachProgramSeed.find((p) => p.slug === "coach-a-3split-linear")!;
  const ex = new Map(linear.days.flatMap((d) => d.exercises.map((e) => [e.display_name, e] as const)));
  assert.match(ex.get("单手钢线下拉")!.reps_label, /^3 组 × 12（RPE 8）\+ 1 组休息暂停.*RPE 10/);
  assert.match(ex.get("单手器械划船")!.note, /第 2 周 2 \+ 2，第 3 周 1 \+ 3；第 4 周回到 2 组 × 10/);
  assert.match(ex.get("杠铃卧推")!.note, /15 \/ 12 \/ 10 \/ 8 → 15 \/ 12 \/ 8 \/ 8 → 15 \/ 8 \/ 8 \/ 8/);
  assert.equal(ex.get("Y字侧平举")!.rpe, 10);
  assert.equal(ex.get("颈前深蹲")!.regression, "高脚杯深蹲"); assert.ok(names.has("高脚杯深蹲"));
  assert.ok(!ex.get("杠铃卧推")!.key_points.length && !ex.get("钢线弯举")!.key_points.length, "borrowed cues removed");
  for (const e of ex.values()) assert.equal(e.match, "exact", e.display_name);
  assert.match(linear.schedule_note, /练三天歇一天，再练两天歇一天/); assert.ok(!linear.schedule_note.includes("练四休一"));
});
test("新手版 (已归档): 3 sets, RPE 6, short notes, rules + #056 source, regressions never repeat a move of the same day", () => {
  const beg = coachProgramSeed.find((p) => p.slug === "coach-a-3split-beginner")!;
  assert.equal(beg.status, "archived"); assert.equal(beg.visibility, "hidden"); assert.ok(beg.rules.length >= 3);
  assert.ok(beg.sources.some((s) => s.ref === "目录#056"));
  for (const d of beg.days) {
    const sameDay = new Set(d.exercises.flatMap((e) => [e.display_name, e.exercise_name]));
    for (const e of d.exercises) {
      assert.equal(e.sets, 3, e.display_name); assert.equal(e.rpe, 6, e.display_name);
      assert.ok(!/力竭|组/.test(e.reps_label), e.reps_label);
      assert.match(e.note, /^第 1–2 周 3 组 × [\d–]+、RPE 6–7、不力竭；第 3 周起按原版。$/);
      const reg = e.regression.replace("（燃记建议）", "");
      assert.ok(!reg || !sameDay.has(reg), `${e.display_name} → ${reg}`);
    }
  }
});
test("减脂计划 reuses the 三分化 days; nutrition targets follow the whiteboard tables", async () => {
  const { MACRO_TABLE, FATLOSS_PHASES, dietTargets, bandForSessions, phaseTarget, gramsLabel } = await import("@/lib/shared/coachNutrition");
  const fat = coachProgramSeed.find((p) => p.slug === "coach-a-fatloss-40d")!;
  const linear = coachProgramSeed.find((p) => p.slug === "coach-a-3split-linear")!;
  assert.deepEqual(fat.days, linear.days); assert.equal(fat.goal, "减脂");
  assert.deepEqual(MACRO_TABLE.map((b) => [b.carbs.easyGain, b.carbs.easyLean, b.protein, b.fat]), [
    [[2.5, 2.5], [3, 3], [1.2, 1.5], [0.4, 0.6]], [[3, 3], [4, 4], [1.4, 1.6], [0.5, 0.6]], [[5, 5], [5, 5.5], [1.6, 2.0], [0.5, 0.7]]]);
  assert.equal(bandForSessions(5).key, "5-6"); assert.equal(bandForSessions(3).key, "3-4"); assert.equal(bandForSessions(1).key, "1-2");
  assert.equal(gramsLabel([1.4, 1.6], 80), "112–128 g");
  assert.deepEqual(dietTargets({ carbs: [3, 3], protein: [1.4, 1.6], fat: [0.5, 0.6] }, 80), { target_protein: 120, target_calories: 1840 });
  assert.deepEqual(FATLOSS_PHASES.map((p) => [p.carbs, p.protein, ...p.fat]), [[3, 1.4, 0.4, 0.5], [5, 1.0, 0.4, 0.5], [2.5, 1.6, 0.5, 0.6], [6, 1.2, 0.5, 0.6], [2, 1.8, 0.5, 0.6], [6, 1.2, 0.5, 0.6], [2, 1.8, 0.5, 0.6]]);
  assert.equal(gramsLabel(phaseTarget(FATLOSS_PHASES[0], false).carbs, 80), "240 g");
});
test("old internal-beta DBs get the rest_label column added (additive)", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); CREATE TABLE program_exercises (id INTEGER PRIMARY KEY AUTOINCREMENT, day_id INTEGER NOT NULL, position INTEGER NOT NULL, display_name TEXT NOT NULL, exercise_name TEXT NOT NULL DEFAULT '', match_level TEXT NOT NULL DEFAULT 'exact', sets INTEGER NOT NULL DEFAULT 3, reps INTEGER NOT NULL DEFAULT 10, reps_label TEXT NOT NULL DEFAULT '', rest_seconds INTEGER NOT NULL DEFAULT 0, rpe REAL, weight_kg REAL, note TEXT NOT NULL DEFAULT '', key_points_json TEXT NOT NULL DEFAULT '[]', regression TEXT NOT NULL DEFAULT '', sources_json TEXT NOT NULL DEFAULT '[]')");
  initializeProgramTables(db);
  const row = db.prepare("SELECT rest_label FROM program_exercises pe JOIN program_days d ON d.id = pe.day_id JOIN programs p ON p.id = d.program_id WHERE p.slug = 'coach-a-3split-linear' AND pe.position = 1 AND d.day_index = 1").get() as { rest_label: string };
  assert.equal(row.rest_label, "30 秒–3 分钟");
});
test("gym layout limits: overflow is explained before saving", () => {
  const big = JSON.stringify({ version: 2, length: 30, items: Array.from({ length: 201 }, (_, i) => ({ id: `mat#${i}`, col: 0, row: 0, rot: 0 })) });
  assert.match(layoutLimitProblem(big) ?? "", /200 件/);
  assert.equal(layoutLimitProblem(JSON.stringify({ version: 2, length: 30, items: [] })), null);
});
test("importing twice adds nothing the second time", () => {
  const first = planGymImport(ctxFor(null), exercisesOf("ranji-upper-lower-4x"));
  const raw = JSON.stringify({ version: 2, length: first.after.length, items: first.after.items });
  const second = planGymImport(ctxFor(raw), exercisesOf("ranji-upper-lower-4x"));
  assert.equal(second.needs.filter((n) => n.status === "new").length, 0);
  assert.equal(second.after.items.length, first.after.items.length);
});
test("user copy keeps schedule and flags unresolved exercises", () => {
  const detail = { schedule: [1, null, 2, null, 1, null, null], days: [{ day_index: 1, title: "A", focus: "", warmup: "", notes: "", exercises: [{ display_name: "x", exercise_name: "", exercise_id: null, match: "exact", sets: 3, reps: 5, reps_label: "", weight_kg: null, rest_seconds: 0, note: "" }] }] } as unknown as ProgramDetail;
  const copy = userProgramFromDetail(detail);
  assert.equal(copy.days[0].exercises[0].match, "none"); assert.deepEqual(copy.schedule, detail.schedule);
});
test("Seed exercises and gym stations retain matching videos or reviewed alternatives", async () => {
  const { reviewedDemoCard } = await import("@/lib/shared/exerciseDemo");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { COACH_VIDEOS, findCoachVideoForExercise, resolveCoachVideo } = await import("@/lib/shared/coachVideo");
  const { buildGymCatalog } = await import("@/features/gym/catalog");

  const coachAClips = COACH_VIDEOS.filter((v) => v.sourceType === "coach-a");
  const stdClips = COACH_VIDEOS.filter((v) => v.sourceType === "standard-demo");
  assert.equal(coachAClips.length, 45, "45 Coach A clips");
  assert.equal(stdClips.length, 87, "87 Standard Demo clips (42 + 45 home B-style)");

  for (const clip of COACH_VIDEOS) {
    for (const url of [clip.mp4Url, clip.webpUrl, clip.gifUrl]) {
      const diskPath = path.join(process.cwd(), mediaDiskPath(url));
      assert.ok(fs.existsSync(diskPath), `Missing file on disk: ${url}`);
    }
    if (clip.sourceType === "standard-demo") {
      assert.equal(clip.hasAudio, false);
      assert.match(clip.badgeLabel, /^(标准动作示范|AI 生成示范|动作图解 · Everkinetic)/);
    } else {
      assert.equal(clip.hasAudio, true);
    }
  }

  for (const ex of exerciseSeed) {
    const resolved = findCoachVideoForExercise(ex.name, ex.demo_media_url);
    const card = reviewedDemoCard(ex.name);
    if (card === undefined) {
      assert.ok(resolved, `Unexpected loss of video: ${ex.name}`);
    } else {
      assert.equal(resolved, null, `Mismatched video for ${ex.name}`);
      if (card) assert.ok(fs.existsSync(path.join("public", card)), card);
      else assert.ok(ex.steps.trim(), `No instructions for ${ex.name}`);
    }
  }

  const catalog = buildGymCatalog(exerciseSeed.map((e, i) => ({ ...e, id: i + 1, is_custom: 0 as const, demo_media_url: e.demo_media_url ?? "" })));
  assert.equal(catalog.length, 44, "44 gym stations");
  for (const machine of catalog) {
    const hasVid = machine.actions.some((a) => resolveCoachVideo(a.name) !== null);
    const hasGuide = machine.actions.some((action) => reviewedDemoCard(action.name) !== undefined && (action.image || action.steps));
    assert.ok(hasVid || hasGuide, `Gym station left without instruction: ${machine.name}`);
  }
});
test("Old plan media cannot turn a barbell or cable exercise into a machine exercise", async () => {
  const { resolveCoachVideoForTier } = await import("@/lib/shared/coachVideo");
  const { reviewedDemoCard } = await import("@/lib/shared/exerciseDemo");
  for (const coachAccess of [true, false]) {
    for (const [exercise, machineSlug, machineName] of [
      ["上斜卧推", "incline-machine-press", "上斜器械胸推"],
      ["杠铃上斜卧推", "incline-machine-press", "上斜器械胸推"],
      ["夹胸", "pec-deck-fly", "蝴蝶机夹胸"],
      ["绳索夹胸", "pec-deck-fly", "蝴蝶机夹胸"]
    ]) {
      const oldUrl = `/exercise-media/coach-a/${machineSlug}.gif`;
      assert.equal(resolveCoachVideoForTier(coachAccess, exercise, machineName, oldUrl), null);
      assert.equal(resolveCoachVideoForTier(coachAccess, oldUrl, exercise), null);
      assert.equal(resolveCoachVideoForTier(coachAccess, machineName)?.slug, machineSlug);
    }
    assert.equal(resolveCoachVideoForTier(coachAccess, "上斜哑铃卧推")?.slug, "incline-dumbbell-press");
  }
  assert.equal(reviewedDemoCard("上斜卧推"), "/exercise-media/chest/incline-bench-press.png");
  assert.equal(reviewedDemoCard("夹胸"), "");
});

test("Scheme A two-tier videos: matching exercise and coach clips have standard-demo twins for regular users", async () => {
  const { reviewedDemoCard } = await import("@/lib/shared/exerciseDemo");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { STANDARD_DEMO_VIDEOS, resolveStandardDemoVideo, toStandardDemoVideo, resolveCoachVideo } = await import("@/lib/shared/coachVideo");
  assert.equal(STANDARD_DEMO_VIDEOS.length, 131, "All 131 slugs (86 + 45 home B-style) have a standard-demo video");
  for (const clip of STANDARD_DEMO_VIDEOS) {
    assert.equal(clip.sourceType, "standard-demo");
    assert.equal(clip.hasAudio, false);
    assert.ok(clip.mp4Url.startsWith("/exercise-media/standard-demo/"), clip.mp4Url);
    for (const url of [clip.mp4Url, clip.webpUrl, clip.gifUrl]) {
      const diskPath = path.join(process.cwd(), mediaDiskPath(url));
      assert.ok(fs.existsSync(diskPath), `Missing standard-demo file on disk: ${url}`);
      assert.ok(fs.statSync(diskPath).size > 20_000, `Standard-demo file too small: ${url}`);
    }
  }
  for (const ex of exerciseSeed) {
    const std = resolveStandardDemoVideo(ex.name, ex.demo_media_url);
    if (reviewedDemoCard(ex.name) !== undefined) {
      assert.equal(std, null, `Regular user saw an unrelated demo for ${ex.name}`);
      continue;
    }
    assert.ok(std, `Regular user standard-demo missing for ${ex.name}`);
    assert.equal(std.sourceType, "standard-demo");
    assert.ok(!std.mp4Url.includes("coach-a"), std.mp4Url);
  }
  for (const p of coachProgramSeed) {
    const requireAllCoachA = p.slug === "coach-a-3split-linear";
    for (const d of p.days) {
      for (const e of d.exercises) {
        const coachGif = getAvailableCoachDemoUrl(e.display_name, e.exercise_name, true);
        const stdGif = getAvailableCoachDemoUrl(e.display_name, e.exercise_name, false);
        assert.ok(!stdGif.includes("/exercise-media/coach-a/"), `Regular user leaked coach-a gif -> ${stdGif}`);
        if (requireAllCoachA || coachGif) {
          assert.ok(stdGif.startsWith("/exercise-media/standard-demo/") && stdGif.endsWith(".gif"), `Regular user program demo -> ${stdGif}`);
        }
        const betaVideo = resolveCoachVideo(e.display_name, e.exercise_name);
        if (requireAllCoachA) {
          assert.ok(betaVideo, `Missing coach video for ${e.display_name}`);
          assert.equal(betaVideo.sourceType, "coach-a");
        }
        if (betaVideo) {
          const regVideo = toStandardDemoVideo(betaVideo);
          assert.equal(regVideo.sourceType, "standard-demo");
          assert.ok(regVideo.mp4Url.startsWith("/exercise-media/standard-demo/"));
        }
      }
    }
  }
});
test("onboarding: every answer combo maps to a seeded program; all 12 programs reachable; AI context desensitized", () => {
  const seeded = new Set([...coachProgramSeed, ...editorialProgramSeed, ...homeProgramSeed].map((p) => p.slug));
  assert.equal(Object.keys(ONBOARDING_PROGRAMS).length, 12);
  for (const slug of Object.keys(ONBOARDING_PROGRAMS)) assert.ok(seeded.has(slug), `onboarding program not seeded: ${slug}`);
  const reached = new Set<string>();
  for (const goal of onboardingGoals) for (const experience of ["新手", "有基础", "进阶"]) for (const days_per_week of onboardingDays)
    for (const session_minutes of onboardingMinutes) for (const location of onboardingLocations) for (const constraints of [[], ["腰"], ["肩", "膝"]]) {
      const a = normalizeOnboardingAnswers({ goal, experience, days_per_week, session_minutes, location, constraints, gender: "女", age: 33, height_cm: 163, weight_kg: 58, activity_level: "久坐" });
      const { slugs, reasons } = recommendPrograms(a);
      assert.ok(slugs.length >= 2 && reasons.length >= 1);
      for (const s of slugs) assert.ok(ONBOARDING_PROGRAMS[s], s);
      assert.equal(new Set(slugs).size, slugs.length);
      if (location === "家里") for (const h of HOME_PROGRAM_SLUGS) assert.ok(slugs.includes(h), `${goal}: home plan ${h} not recommended`);
      if (constraints.includes("腰")) assert.notEqual(slugs[0], "ranji-5x5-strength");
      reached.add(slugs[0]);
    }
  assert.equal(reached.size, 12, `unreached: ${Object.keys(ONBOARDING_PROGRAMS).filter((s) => !reached.has(s))}`);
  const a = normalizeOnboardingAnswers({ goal: "减脂", age: 37, height_cm: 171.4, weight_kg: 83.6, constraints: ["膝", "bogus"], name: "张三", email: "x@y.z" });
  assert.deepEqual(a.constraints, ["膝"]);
  const t = estimateDailyTargets({ ...a, goal: "减脂" });
  const ctx = buildOnboardingAiContext(a, "减脂循环", t.target_calories, t.target_protein);
  const json = JSON.stringify(ctx);
  assert.ok(!json.includes("张三") && !json.includes("@"));
  assert.equal(ctx.weight_kg_approx, 85); assert.equal(ctx.height_cm_approx, 170); assert.equal(ctx.age_range, "30多岁");
  assert.equal(ctx.target_calories_approx % 50, 0);
  assert.ok(buildOnboardingTip({ goal: "减脂", experience: "新手", days_per_week: 3, constraints: ["膝"], target_protein: 151 }).includes("150g"));
  assert.ok(onboardingConstraints.length === 6);
});
test("onboarding: tip frequency matches the recommended program (2 days chosen → 3-day plan)", () => {
  for (const slug of Object.keys(ONBOARDING_PROGRAMS)) assert.ok(programDaysPerWeek(slug), `no days for ${slug}`);
  assert.equal(programDaysPerWeek("ranji-fullbody-3x"), 3);
  for (const goal of onboardingGoals) for (const d of onboardingDays) {
    const a = normalizeOnboardingAnswers({ goal, experience: "新手", days_per_week: d, session_minutes: 50, location: "健身房", age: 30, height_cm: 175, weight_kg: 75 });
    const plan = programDaysPerWeek(recommendPrograms(a).slugs[0])!;
    const tip = buildOnboardingTip({ goal, experience: "新手", days_per_week: d, constraints: [], target_protein: 140, program_days_per_week: plan });
    assert.ok(!tipFrequencyConflicts(tip, [plan, d]), `${goal}/${d}: ${tip}`);
    if (d < plan) assert.ok(tip.includes(`每周 ${plan} 练`) && tip.includes("不用补练"), tip);
    const ctx = buildOnboardingAiContext(a, "x", 2000, 140, plan);
    assert.equal(ctx.program_days_per_week, plan); assert.equal(ctx.available_days_per_week, d);
  }
  assert.ok(tipFrequencyConflicts("每周 2 次全身训练", [3]));
  assert.ok(!tipFrequencyConflicts("每周 3 练，每次 50 分钟", [3, 2]));
});
test("gated coach media: files out of public, path safety, range parsing, SW never caches", async () => {
  const fsx = await import("node:fs");
  assert.ok(!fsx.existsSync("public/exercise-media/coach-a"), "coach-a must not be under public/");
  const files = fsx.readdirSync("private-media/coach-a");
  assert.ok(files.length >= 180, `private coach media count ${files.length}`);
  assert.ok(files.includes("barbell-bench-press.mp4") && files.includes("barbell-bench-press.poster.webp"));

  for (const ok of ["barbell-bench-press.mp4", "barbell-bench-press.gif", "barbell-bench-press.webp", "barbell-bench-press.poster.webp"]) {
    assert.equal(safeCoachMediaFile([ok]), ok);
  }
  const bad: (string[] | undefined)[] = [
    undefined, [], [".."], ["../barbell-bench-press.mp4"], ["..%2fbarbell-bench-press.mp4"], ["%2e%2e"],
    ["coach-a", "barbell-bench-press.mp4"], ["a/b.mp4"], ["a\\b.mp4"], [".hidden.mp4"], ["x.txt"], ["x.mp4.exe"], [""]
  ];
  for (const parts of bad) assert.equal(safeCoachMediaFile(parts), null, JSON.stringify(parts));
  assert.ok(coachMediaFilePath("barbell-bench-press.mp4")!.endsWith("/private-media/coach-a/barbell-bench-press.mp4"));
  assert.equal(coachMediaFilePath("../secret.mp4"), null);

  assert.equal(parseByteRange(null, 100), null);
  assert.deepEqual(parseByteRange("bytes=0-9", 100), { start: 0, end: 9 });
  assert.deepEqual(parseByteRange("bytes=90-", 100), { start: 90, end: 99 });
  assert.deepEqual(parseByteRange("bytes=-10", 100), { start: 90, end: 99 });
  assert.deepEqual(parseByteRange("bytes=0-500", 100), { start: 0, end: 99 });
  assert.equal(parseByteRange("bytes=100-", 100), "unsatisfiable");
  assert.equal(parseByteRange("bytes=5-2", 100), "unsatisfiable");
  assert.equal(parseByteRange("bytes=-0", 100), "unsatisfiable");
  assert.equal(parseByteRange("bytes=0-1,5-6", 100), null);

  assert.equal(toGatedCoachMediaUrl("/exercise-media/coach-a/x.gif"), "/api/coach-media/x.gif");
  assert.equal(sanitizeMediaUrlForTier("/exercise-media/coach-a/barbell-bench-press.gif", true), "/api/coach-media/barbell-bench-press.gif");
  assert.equal(sanitizeMediaUrlForTier("/api/coach-media/barbell-bench-press.gif", true), "/api/coach-media/barbell-bench-press.gif");
  assert.ok(!sanitizeMediaUrlForTier("/api/coach-media/barbell-bench-press.gif", false).includes("coach-media"));

  const sw = readFileSync("public/sw.js", "utf8");
  assert.match(sw, /NEVER = \[[^\]]*\/api\\\/coach-media/);
  assert.match(sw, /startsWith\("\/exercise-media\/coach-a\/"\)/);
  assert.ok(!/MEDIA_RE = [^;]*coach-media/.test(sw), "gated route must not be in the media cache matcher");
});
Promise.all(pending).then(() => console.log(`\n${passed} tests passed`)).catch((e) => { console.error(e); process.exit(1); });

test("timed/hold moves start the focus dial at the plan target (开合跳热身 30 秒, not 10)", () => {
  assert.equal(defaultAmountForMode("hold", 30), 30);
  assert.equal(defaultAmountForMode("hold", 10), 10);
  assert.equal(defaultAmountForMode("hold", null), 30);
  assert.equal(defaultAmountForMode("timed", 20), 20);
  assert.equal(defaultAmountForMode("reps", 15), 15);
  assert.equal(defaultAmountForMode("load", 8), 8);
  assert.equal(defaultAmountForMode("reps", null), 10);
  let checked = 0;
  for (const p of all) for (const d of p.days) for (const ex of d.exercises) {
    if (!/秒/.test(ex.reps_label || "") || !ex.reps) continue;
    assert.equal(defaultAmountForMode("hold", ex.reps), ex.reps, `${p.slug} ${ex.display_name}`);
    checked++;
  }
  assert.ok(checked > 0);
  const jj = all.flatMap((p) => p.days.flatMap((d) => d.exercises)).find((e) => e.display_name === "开合跳热身");
  assert.equal(defaultAmountForMode("hold", jj?.reps), 30);
  // The gym view must re-sync the dials when the step changes, not only on manual taps.
  const src = readFileSync("src/features/gym/GymPrototype.tsx", "utf8");
  assert.match(src, /useEffect\(\(\) => \{\s*if \(!currentMinimalStep\) return;\s*setMinimalWeight\(currentMinimalStep\.defaultWeight\);\s*setMinimalReps\(currentMinimalStep\.defaultReps\);/);
});
test("home program moves resolve the self-generated B-style standard demo", async () => {
  const { HOME_DEMO_VIDEOS } = await import("@/lib/shared/homeDemoVideos");
  const { resolveStandardDemoVideo } = await import("@/lib/shared/coachVideo");
  assert.equal(HOME_DEMO_VIDEOS.length, 45);
  for (const v of HOME_DEMO_VIDEOS) {
    const std = resolveStandardDemoVideo(v.title, `/exercise-media/home/${v.slug}.webp`);
    assert.ok(std, `home move without demo: ${v.title}`);
    assert.equal(std.slug, v.slug, `home move ${v.title} resolved to ${std.slug}`);
    assert.equal(std.badgeLabel, "AI 生成示范 · 自有");
  }
});


test("2026 top 5 coach plans: seeded, visible, mapped to library & equipment, sources retained", () => {
  const newSlugs = [
    "coach-a-3split-hypertrophy-2026",
    "coach-a-fatloss-40d-2026",
    "coach-a-4split-beginner",
    "coach-a-3split-ppl-2026",
    "coach-a-pt-sessions",
  ];
  for (const slug of newSlugs) {
    const p = coachProgramSeed.find((x) => x.slug === slug);
    assert.ok(p, `missing seed ${slug}`);
    assert.equal(p.status, "published", slug);
    assert.equal(p.visibility, "internal", slug);
    assert.ok(p.sources.length > 0, `${slug} missing sources`);
    for (const d of p.days) {
      for (const e of d.exercises) {
        assert.ok(byName.has(e.exercise_name), `${slug}/${e.display_name} -> ${e.exercise_name} not in library`);
        assert.notEqual(e.match, "none", `${slug}/${e.display_name} match=none`);
        assert.ok(e.sources.length > 0, `${slug}/${e.display_name} missing sources`);
      }
    }
    const plan = planGymImport(ctxFor(null), exercisesOf(slug));
    assert.deepEqual(plan.unmatched, [], `${slug} has unmatched gym exercises`);
  }
  const pt = coachProgramSeed.find((x) => x.slug === "coach-a-pt-sessions")!;
  assert.equal(pt.days.length, 7);
  assert.equal(pt.days_per_week, 0);
  assert.ok(pt.schedule.every((v) => v === null));
});

test("deduplication & video tier gating (server + client): archived plans hidden; existing joined users safe; regular users never get coach-a URLs", async () => {
  const os = await import("node:os");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fitlog-tier-test-"));
  const prevDataDir = process.env.FITLOG_DATA_DIR;
  process.env.FITLOG_DATA_DIR = tmpDir;
  try {
    const { getDb } = await import("@/lib/server/db");
    const {
      canViewCoachRealVideo,
      getProgramDetail,
      getUserProgram,
      listUserPrograms,
      listVisiblePrograms,
      readUserPrograms,
      updateUserProgram,
    } = await import("@/lib/server/programRepository");
    const { resolveCoachVideoForTier } = await import("@/lib/shared/coachVideo");

    const db = getDb();
    const now = new Date().toISOString();
    const insUser = db.prepare(
      "INSERT INTO users (email, password_hash, name, role, status, created_at, updated_at) VALUES (?, 'x', ?, ?, 'active', ?, ?)"
    );
    const regularId = Number(insUser.run("reg@test.local", "普通用户", "user", now, now).lastInsertRowid);
    const invitedId = Number(insUser.run("inv@test.local", "特邀用户", "user", now, now).lastInsertRowid);
    const inviteCodeId = Number(
      db.prepare("INSERT INTO invite_codes (code_hash, label, max_redemptions, redeemed_count, pro_days, status, created_at) VALUES ('hash-test', 'test', 5, 1, 30, 'active', ?)").run(now).lastInsertRowid
    );
    db.prepare("INSERT INTO invite_redemptions (invite_code_id, user_id, redeemed_at, ip_address, user_agent) VALUES (?, ?, ?, '127.0.0.1', 'test')").run(inviteCodeId, invitedId, now);

    const regularUser = { id: regularId, email: "reg@test.local", name: "普通用户", role: "user" as const, status: "active", created_at: now };
    const invitedUser = { id: invitedId, email: "inv@test.local", name: "特邀用户", role: "user" as const, status: "active", created_at: now };

    // 1. Deduplication in catalog
    const visibleSlugs = listVisiblePrograms().programs.map((p) => p.slug);
    assert.ok(visibleSlugs.includes("coach-a-3split-linear"), "linear should remain visible");
    assert.ok(visibleSlugs.includes("coach-a-3split-hypertrophy-2026"));
    assert.ok(visibleSlugs.includes("coach-a-fatloss-40d-2026"));
    assert.ok(visibleSlugs.includes("coach-a-4split-beginner"));
    assert.ok(visibleSlugs.includes("coach-a-3split-ppl-2026"));
    assert.ok(visibleSlugs.includes("coach-a-pt-sessions"));
    assert.ok(!visibleSlugs.includes("coach-a-3split-beginner"), "old beginner duplicate must be hidden");
    assert.ok(!visibleSlugs.includes("coach-a-fatloss-40d"), "old fatloss duplicate must be hidden");
    assert.equal(getProgramDetail("coach-a-3split-beginner", regularUser), null);
    assert.equal(getProgramDetail("coach-a-fatloss-40d", regularUser), null);

    // 2. Existing user who already joined archived plan keeps data without error & gets sanitized URLs
    const oldProgRow = db.prepare("SELECT id, slug, title FROM programs WHERE slug = 'coach-a-3split-beginner'").get() as { id: number; slug: string; title: string };
    assert.ok(oldProgRow, "archived program row must still exist in DB");
    const legacyData = {
      schedule: [1, null, null, null, null, null, null],
      days: [{
        day_index: 1, title: "推", focus: "胸",
        exercises: [{
          uid: "u1", display_name: "杠铃卧推", exercise_name: "杠铃卧推", exercise_id: null,
          match: "exact", sets: 3, reps: 12, reps_label: "12", weight_kg: null, rest_seconds: 120, note: "",
          demo_media_url: "/exercise-media/coach-a/barbell-bench-press.gif",
          card_media_url: "/exercise-media/coach-a/barbell-bench-press.gif",
        }],
      }],
    };
    const upId = Number(db.prepare(
      "INSERT INTO user_programs (user_id, program_id, program_slug, program_version, title, source_title, coach_display_name, data_json, customized, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, '燃记教练', ?, 0, ?, ?)"
    ).run(regularId, oldProgRow.id, oldProgRow.slug, "我的旧新手版", oldProgRow.title, JSON.stringify(legacyData), now, now).lastInsertRowid);

    const mine = listUserPrograms(regularId);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].title, "我的旧新手版");
    const got = getUserProgram(regularId, upId)!;
    assert.ok(got && !JSON.stringify(got).includes("/exercise-media/coach-a/"), "regular user copy must strip legacy coach-a URLs");
    const updated = updateUserProgram(regularId, upId, { title: "我的旧新手版-续练" });
    assert.equal(updated.title, "我的旧新手版-续练");

    // 3. Server-side video tier gating
    assert.equal(canViewCoachRealVideo(regularUser), false);
    assert.equal(canViewCoachRealVideo(invitedUser), true);

    for (const slug of ["coach-a-3split-linear", "coach-a-3split-hypertrophy-2026", "coach-a-fatloss-40d-2026", "coach-a-4split-beginner", "coach-a-3split-ppl-2026", "coach-a-pt-sessions"]) {
      const regDetail = getProgramDetail(slug, regularUser)!;
      assert.ok(regDetail, slug);
      assert.ok(!JSON.stringify(regDetail).includes("/exercise-media/coach-a/") && !JSON.stringify(regDetail).includes("/api/coach-media/"), `regular user leaked coach-a URL in ${slug}`);
    }
    const invLinear = getProgramDetail("coach-a-3split-linear", invitedUser)!;
    assert.ok(JSON.stringify(invLinear).includes("/api/coach-media/"), "invited user should receive gated coach-a URLs");
    assert.ok(!JSON.stringify(invLinear).includes("/exercise-media/coach-a/"), "invited user must not receive the old public coach-a path");

    // 4. ETag invalidates when user gains invite access
    const tagBefore = readUserPrograms(regularId, null).tag;
    db.prepare("INSERT INTO invite_redemptions (invite_code_id, user_id, redeemed_at, ip_address, user_agent) VALUES (?, ?, ?, '127.0.0.1', 'test')").run(inviteCodeId, regularId, now);
    const tagAfter = readUserPrograms(regularId, tagBefore).tag;
    assert.notEqual(tagBefore, tagAfter, "ETag must change when coach video access changes");

    // 5. Client-side resolver never returns coach-a for regular users
    for (const p of coachProgramSeed) {
      for (const d of p.days) {
        for (const e of d.exercises) {
          const std = resolveCoachVideoForTier(false, e.display_name, e.exercise_name);
          if (std) assert.equal(std.sourceType, "standard-demo", `${p.slug}/${e.display_name} leaked coach-a`);
        }
      }
    }
  } finally {
    if (prevDataDir === undefined) delete process.env.FITLOG_DATA_DIR;
    else process.env.FITLOG_DATA_DIR = prevDataDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
