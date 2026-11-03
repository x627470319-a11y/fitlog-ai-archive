// 燃记编辑部原创居家计划（2026-11-03）：零器械进阶 / 弹力带全身 / 壶铃 20 分钟。
// 通用训练结构，自己的文字，不引用任何书籍原文。由 homeMovesDb.ts 每次启动幂等 upsert。
import type { ExerciseMatch, ProgramDay, ProgramExercise, ProgramInput } from "@/lib/shared/programs";

type ExArgs = [display: string, library: string, sets: number, reps: number, label: string, rest: number, note?: string, match?: ExerciseMatch];
function day(day_index: number, title: string, focus: string, warmup: string, notes: string, exercises: ExArgs[]): ProgramDay {
  return {
    day_index, title, focus, warmup, notes,
    exercises: exercises.map(([display_name, exercise_name, sets, reps, reps_label, rest_seconds, note = "", match], i): ProgramExercise => ({
      position: i + 1, display_name, exercise_name, match: match ?? (exercise_name ? "exact" : "none"), sets, reps, reps_label, rest_seconds,
      rpe: null, weight_kg: null, note, key_points: [], regression: "", sources: []
    }))
  };
}
const home = (p: Omit<ProgramInput, "coach_slug" | "license_status" | "license_note" | "visibility" | "status" | "attribution" | "sources" | "days_per_week">): ProgramInput => ({
  ...p, coach_slug: "ranji-editorial", license_status: "original", license_note: "燃记编辑部原创编写，采用通用训练结构，不引用任何个人或出版物的原文。",
  visibility: "internal", status: "published", attribution: "燃记编辑部", sources: [{ label: "燃记编辑部原创（通用训练结构）" }],
  days_per_week: p.schedule.filter((v) => v !== null).length
});

const STRETCH: ExArgs[] = [["收尾拉伸 · 髋屈肌", "髋屈肌拉伸", 1, 30, "每侧 30 秒", 0], ["收尾拉伸 · 腘绳肌", "腘绳肌拉伸", 1, 30, "每侧 30 秒", 0]];
const WARM_BW = "原地踏步 2 分钟 + 开合跳 30 秒 + 手腕绕环、肩部绕环各 10 次。";
const WARM_BAND = "原地踏步 2 分钟 + 弹力带肩部拉伸 10 次 + 弹力带侧向行走每侧 10 步。";
const WARM_KB = "开合跳 1 分钟 + 徒手深蹲 10 次 + 不拿壶铃做 10 次屈髋练习。";

export const homeProgramSeed: ProgramInput[] = [
  home({
    slug: "ranji-bodyweight-progression-3x", title: "零器械进阶 · 每周 3 练", subtitle: "自重进阶六条路线，按级往上练",
    summary: "只用自身体重，按俯卧撑、深蹲、引体、举腿、桥、倒立撑六条路线分级练习。每个动作有达标次数，达标后下次换到下一级。从你能做标准的那一级开始。",
    goal: "力量", level: "新手", duration_weeks: 12, session_minutes: 35, tags: ["自重进阶", "居家", "无器械"],
    schedule: [1, null, 2, null, 3, null, null], schedule_note: "周一推 + 腿、周三拉 + 核心、周五桥 + 倒立；按自己的级别替换成对应动作。",
    phases: [
      { weeks: "1–4", name: "找起点", rule: "每条路线从能做满 3 组标准动作的那一级开始。" },
      { weeks: "5–12", name: "逐级升级", rule: "某级达标后，下次训练换到下一级，先少做几次也没关系。" }
    ],
    rules: ["动作质量优先，宁可退一级也不要变形", "组间休息 60–90 秒", "达标后训练完成时会提示可以升级"], sort_order: 72,
    days: [
      day(1, "推 + 腿", "胸 · 三头 · 股四头 · 臀", WARM_BW, "下表是第 1 级起点，按自己的级别替换。", [["俯卧撑路线", "上斜俯卧撑", 3, 15, "15–30", 75, "做满 3×30 换跪姿俯卧撑"], ["深蹲路线", "半程深蹲", 3, 20, "20–40", 75, "做满 3×40 换徒手深蹲"], ["窄距俯卧撑（可选）", "窄距俯卧撑", 2, 8, "尽量做标准", 75, "能做 3×20 俯卧撑后再加"], ...STRETCH]),
      day(2, "拉 + 核心", "背 · 二头 · 腹", WARM_BW, "", [["引体路线", "斜身引体", 3, 10, "10–20", 90, "做满 3×20 换离心引体"], ["举腿路线", "仰卧屈膝举腿", 3, 15, "15–25", 60, "做满 3×25 换仰卧直腿举腿"], ["平板支撑", "平板支撑", 2, 30, "30 秒", 45], ...STRETCH]),
      day(3, "桥 + 倒立", "后侧链 · 肩 · 三头", WARM_BW, "倒立类动作只在状态好时做，旁边留出空地。", [["桥路线", "臀桥", 3, 15, "15–25", 60, "做满 3×25 换单腿臀桥"], ["倒立撑路线", "屈体俯卧撑", 3, 8, "8–15", 90, "做满 3×15 换抬脚屈体俯卧撑"], ["深蹲路线", "徒手深蹲", 2, 15, "15", 60], ...STRETCH])
    ]
  }),
  home({
    slug: "ranji-band-fullbody-3x", title: "弹力带全身 · 每周 3 练", subtitle: "一根弹力带练遍全身",
    summary: "用一根长弹力带和一个小环带，推、拉、腿、臀和肩都能练到。弹力带越拉越重，适合在家练出肌肉感，也适合出差时带着走。感觉太轻就换粗一档的带子。",
    goal: "综合", level: "新手", duration_weeks: 8, session_minutes: 35, tags: ["弹力带", "居家", "全身"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A；下周 B、A、B 交替。",
    phases: [
      { weeks: "1–3", name: "适应", rule: "每个动作 2–3 组，选能轻松做满 15 次的带子。" },
      { weeks: "4–8", name: "加阻力", rule: "能做满 3×15 后换粗一档的带子，或缩短握距。" }
    ],
    rules: ["每次都控制回程，不让带子弹回", "组间休息 45–60 秒", "训练前检查弹力带有没有裂口"], sort_order: 74,
    days: [
      day(1, "全身 A", "推 · 腿 · 臀 · 肩", WARM_BAND, "", [["弹力带深蹲", "弹力带深蹲", 3, 15, "12–15", 60], ["弹力带胸推", "弹力带胸推", 3, 12, "12–15", 60], ["弹力带肩推", "弹力带肩推", 3, 12, "10–12", 60], ["弹力带臀桥外展", "弹力带臀桥外展", 3, 15, "15", 45], ["弹力带三头下压", "弹力带三头下压", 2, 15, "15", 45], ["收尾 · 弹力带肩部拉伸", "弹力带肩部拉伸", 1, 10, "10 次", 0], ...STRETCH]),
      day(2, "全身 B", "拉 · 臀 · 肩后束 · 手臂", WARM_BAND, "", [["弹力带划船", "弹力带划船", 3, 15, "12–15", 60], ["弹力带面拉", "弹力带面拉", 3, 15, "15–20", 45], ["弹力带侧向行走", "弹力带侧向行走", 3, 12, "每侧 12 步", 45], ["弹力带侧平举", "弹力带侧平举", 3, 15, "12–15", 45], ["弹力带二头弯举", "弹力带二头弯举", 2, 15, "15", 45], ["收尾 · 弹力带肩部拉伸", "弹力带肩部拉伸", 1, 10, "10 次", 0], ...STRETCH])
    ]
  }),
  home({
    slug: "ranji-kettlebell-20min-3x", title: "壶铃 20 分钟 · 每周 3 练", subtitle: "一只壶铃，20 分钟练完",
    summary: "只要一只壶铃。以摆荡为核心，配合深蹲、推举、划船和行走，20 分钟内练到全身并让心率上来。适合时间紧、想兼顾力量和减脂的人。先用轻重量把屈髋学会。",
    goal: "减脂", level: "新手", duration_weeks: 8, session_minutes: 20, tags: ["壶铃", "居家", "20 分钟"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A；下周 B、A、B 交替。",
    phases: [
      { weeks: "1–2", name: "学动作", rule: "摆荡前先练壶铃硬拉，能做标准再摆。" },
      { weeks: "3–8", name: "提密度", rule: "同样的轮数缩短休息，或换重一档的壶铃。" }
    ],
    rules: ["摆荡用髋发力，手臂只是钩子", "周围留出足够空间", "做完一轮休息 60 秒，共 3 轮"], sort_order: 76,
    days: [
      day(1, "壶铃 A", "后侧链 · 腿 · 肩", WARM_KB, "前 4 个动作连做为一轮，共 3 轮。", [["壶铃摆荡", "壶铃摆荡", 3, 15, "15", 0], ["高脚杯深蹲", "高脚杯深蹲", 3, 12, "12", 0, "用壶铃托在胸前"], ["壶铃推举", "壶铃推举", 3, 8, "每侧 8", 0], ["壶铃农夫行走", "壶铃农夫行走", 3, 30, "30 米", 60, "一轮结束，休息 60 秒"], ...STRETCH]),
      day(2, "壶铃 B", "背 · 臀 · 核心", WARM_KB, "前 4 个动作连做为一轮，共 3 轮。", [["壶铃相扑硬拉", "壶铃相扑硬拉", 3, 12, "12", 0], ["壶铃单臂划船", "壶铃单臂划船", 3, 10, "每侧 10", 0], ["壶铃摆荡", "壶铃摆荡", 3, 15, "15", 0], ["土耳其起立", "土耳其起立", 3, 2, "每侧 2", 60, "一轮结束，休息 60 秒"], ...STRETCH])
    ]
  })
];
