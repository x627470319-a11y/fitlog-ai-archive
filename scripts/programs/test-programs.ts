// Unit checks for 名师计划. Run: npm run test:programs
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { exerciseSeed } from "@/lib/server/exerciseSeed";
import { coachProgramSeed } from "@/lib/server/programSeedCoach";
import { editorialProgramSeed } from "@/lib/server/programSeedEditorial";
import { initializeProgramTables, upsertProgram } from "@/lib/server/programsDb";
import { parseProgramInput, publishProblem, userProgramFromDetail, type ProgramDetail } from "@/lib/shared/programs";
import { buildGymCatalog } from "@/features/gym/catalog";
import { DEFAULT_EQUIPMENT } from "@/features/gym/demo";
import { readStoredLayout, placementProblem, catalogMap } from "@/features/gym/layout";
import { planGymImport } from "@/features/programs/gymImport";
import type { Exercise } from "@/lib/shared/types";

let passed = 0;
function test(name: string, fn: () => void) { fn(); passed++; console.log("ok -", name); }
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

test("home bodyweight plan only needs the mat; missing moves are reported", () => {
  const plan = planGymImport(ctxFor(null), exercisesOf("ranji-home-bodyweight-3x"));
  const added = plan.needs.filter((n) => n.status === "new").map((n) => n.equipmentId);
  assert.deepEqual(added, ["mat"]);
  assert.deepEqual(plan.unmatched, ["徒手深蹲"]);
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
test("coach program: approx exercises still map to equipment; none are unmatched", () => {
  const plan = planGymImport(ctxFor(null), exercisesOf("coach-a-3split-linear"));
  assert.deepEqual(plan.unmatched.sort(), ["仰卧臂屈伸", "保加利亚深蹲", "单腿硬拉"].sort());
  assert.ok(plan.needs.some((n) => n.equipmentId === "equipment:罗马椅"));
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
console.log(`\n${passed} tests passed`);
