import assert from "node:assert/strict";
import { setsForExercise } from "../../src/features/gym/completedSets";

const all = [
  { setNum: 1, mode: "load" as const, weight: 60, reps: 8, timeLabel: "09:00", exerciseName: "杠铃卧推" },
  { setNum: 2, mode: "load" as const, weight: 60, reps: 8, timeLabel: "09:03", exerciseName: "杠铃卧推" },
  { setNum: 3, mode: "timed" as const, weight: 0, reps: 30, timeLabel: "09:10", exerciseName: "开合跳热身" },
  { setNum: 4, mode: "load" as const, weight: 62.5, reps: 6, timeLabel: "09:12", exerciseName: "杠铃卧推" },
];

const jj = setsForExercise(all, "开合跳热身");
assert.equal(jj.length, 1, "only the 开合跳热身 set");
assert.equal(jj[0].setNum, 1, "renumbered from 1");
assert.equal(jj[0].reps, 30);

const bench = setsForExercise(all, "杠铃卧推");
assert.deepEqual(bench.map((s) => s.setNum), [1, 2, 3]);
assert.deepEqual(bench.map((s) => s.weight), [60, 60, 62.5]);

assert.equal(setsForExercise(all, "徒手深蹲").length, 0, "no sets for an exercise not done today");
assert.equal(setsForExercise(all, "").length, 0);
assert.equal(setsForExercise(all, undefined).length, 0);
assert.equal(all[3].setNum, 4, "input is not mutated");
assert.equal(setsForExercise(all, "开合跳", "开合跳热身").length, 1, "canonical exercise name also matches");
console.log("completed-sets tests passed");

import { demoBadgeLabel } from "../../src/features/gym/demoBadge";
import { COACH_A_VIDEOS, STANDARD_DEMO_VIDEOS } from "../../src/lib/shared/coachVideo";
const stdSlugs = new Set(STANDARD_DEMO_VIDEOS.map((v) => v.slug));
const coach = COACH_A_VIDEOS.find((v) => stdSlugs.has(v.slug))!;
const coachOnly = COACH_A_VIDEOS.find((v) => !stdSlugs.has(v.slug));
const std = STANDARD_DEMO_VIDEOS[0];
assert.equal(demoBadgeLabel(coach, true, true), "教练实拍示范");
assert.equal(demoBadgeLabel(coach, false, true), "标准动作示范 · 肌群高亮", "regular users are shown the standard demo");
if (coachOnly) assert.equal(demoBadgeLabel(coachOnly, false, true), "教练实拍示范", "no standard twin: the player keeps the real clip");
assert.equal(demoBadgeLabel(std, false, true), "标准动作示范 · 肌群高亮");
assert.equal(demoBadgeLabel(std, false, false), "参考示范 · 非本动作");
assert.equal(demoBadgeLabel(null, true, true), null);
for (const l of [demoBadgeLabel(coach, true, true), demoBadgeLabel(std, false, true)]) assert.ok(!/名师/.test(l ?? ""));
console.log("demo badge tests passed");

import { completeCtaState } from "../../src/features/gym/completeCta";
{
  const s = [{ doneSets: 1, targetSets: 2 }, { doneSets: 0, targetSets: 3 }];
  assert.equal(completeCtaState(s, 0, "30 秒").label, "完成第 2 组 (30 秒)");
  const done0 = [{ doneSets: 2, targetSets: 2 }, { doneSets: 0, targetSets: 3 }];
  const c = completeCtaState(done0, 0);
  assert.equal(c.kind, "next"); assert.ok(!c.label.includes("完成第")); assert.ok(c.label.startsWith("本动作已完成"));
  assert.equal(c.kind === "next" && c.nextIndex, 1);
  const all = [{ doneSets: 2, targetSets: 2 }, { doneSets: 3, targetSets: 3 }];
  const d = completeCtaState(all, 1); assert.equal(d.kind, "done"); assert.equal(d.disabled, true); assert.ok(!d.label.includes("完成第"));
  assert.equal(completeCtaState([{ doneSets: 1, targetSets: 2 }, { doneSets: 0, targetSets: 1 }], 1).kind, "complete");
  console.log("complete-cta tests passed");
}
