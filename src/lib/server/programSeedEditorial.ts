// 燃记编辑部 original programs. Generic, classic training structures written in our own words;
// they do not reproduce any coach's or book's text. license_status = 'original'.
import type { ExerciseMatch, ProgramDay, ProgramExercise, ProgramInput } from "@/lib/shared/programs";

type ExArgs = [display: string, library: string, sets: number, reps: number, label: string, rest: number, note?: string, match?: ExerciseMatch];
function day(day_index: number, title: string, focus: string, exercises: ExArgs[], notes = "", warmup = "5–8 分钟轻有氧 + 第一个动作用空杆/轻重量做 1–2 组热身。"): ProgramDay {
  return {
    day_index, title, focus, warmup, notes,
    exercises: exercises.map(([display_name, exercise_name, sets, reps, reps_label, rest_seconds, note = "", match], i): ProgramExercise => ({
      position: i + 1, display_name, exercise_name, match: match ?? (exercise_name ? "exact" : "none"), sets, reps, reps_label, rest_seconds,
      rpe: null, weight_kg: null, note, key_points: [], regression: "", sources: []
    }))
  };
}
const editorial = (p: Omit<ProgramInput, "coach_slug" | "license_status" | "license_note" | "visibility" | "status" | "attribution" | "sources" | "days_per_week"> ): ProgramInput => ({
  ...p, coach_slug: "ranji-editorial", license_status: "original", license_note: "燃记编辑部原创编写，采用通用训练结构，不引用任何个人或出版物的原文。",
  visibility: "internal", status: "published", attribution: "燃记编辑部", sources: [{ label: "燃记编辑部原创（通用训练结构）" }],
  days_per_week: p.schedule.filter((v) => v !== null).length
});

export const editorialProgramSeed: ProgramInput[] = [
  editorial({
    slug: "ranji-fullbody-3x", title: "新手全身 · 每周 3 练", subtitle: "A/B 两套交替，先把动作练稳",
    summary: "每次都练到全身主要肌群，两套训练交替进行。每个动作留 2–3 次余力，能稳定完成最高次数后，下次再加一点重量。适合刚开始进健身房的人。",
    goal: "综合", level: "新手", duration_weeks: 8, session_minutes: 50, tags: ["全身", "新手友好"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A；下周换成 B、A、B。", phases: [
      { weeks: "1–2", name: "适应期", rule: "每个动作 2–3 组，重量以动作不变形为准。" },
      { weeks: "3–8", name: "稳定加量", rule: "做满上限次数后，下次加 1–2.5 kg 或多做 1 组。" }
    ], rules: ["每个动作留 2–3 次余力，不做力竭", "组间休息 60–90 秒", "疼痛不适立刻停止并换动作"], sort_order: 30,
    days: [
      day(1, "全身 A", "腿 · 胸 · 背 · 核心", [["杠铃深蹲", "深蹲", 3, 8, "8–10", 90], ["哑铃卧推", "哑铃卧推", 3, 10, "8–12", 90], ["坐姿划船", "坐姿划船", 3, 10, "10–12", 75], ["哑铃推举", "哑铃推举", 2, 10, "10–12", 75], ["平板支撑", "平板支撑", 3, 30, "30 秒", 45]]),
      day(2, "全身 B", "臀腿 · 背 · 胸 · 核心", [["腿举", "腿举", 3, 12, "10–12", 90], ["高位下拉", "高位下拉", 3, 10, "10–12", 75], ["俯卧撑", "俯卧撑", 3, 10, "尽量做标准", 60, "做不了标准俯卧撑可以跪姿或手扶高处"], ["臀桥", "臀桥", 3, 12, "12", 60], ["卷腹", "卷腹", 3, 15, "15", 45]])
    ]
  }),
  editorial({
    slug: "ranji-upper-lower-4x", title: "上下肢分化 · 每周 4 练", subtitle: "上肢、下肢各练两次",
    summary: "把上肢和下肢分开练，每周各两次，一次偏重、一次偏多次数。比全身训练每次练得更充分，适合已经练了几个月、想继续进步的人。",
    goal: "增肌", level: "有基础", duration_weeks: 10, session_minutes: 60, tags: ["上下肢", "增肌"],
    schedule: [1, 2, null, 3, 4, null, null], schedule_note: "周一上肢 A、周二下肢 A、周四上肢 B、周五下肢 B。", phases: [],
    rules: ["主动作留 1–2 次余力", "孤立动作可以做到接近力竭", "主动作休息 2 分钟左右，辅助动作 60–90 秒"], sort_order: 40,
    days: [
      day(1, "上肢 A · 偏重", "胸 · 背 · 肩", [["杠铃卧推", "杠铃卧推", 4, 6, "6–8", 150], ["杠铃划船", "杠铃划船", 4, 8, "6–8", 120], ["哑铃推举", "哑铃推举", 3, 10, "8–10", 90], ["高位下拉", "高位下拉", 3, 10, "10–12", 90], ["二头弯举", "二头弯举", 2, 12, "12", 60], ["绳索下压", "绳索下压", 2, 12, "12", 60]]),
      day(2, "下肢 A · 偏重", "腿 · 臀", [["杠铃深蹲", "深蹲", 4, 6, "6–8", 150], ["腿弯举", "腿弯举", 3, 10, "10–12", 90], ["腿举", "腿举", 3, 10, "10–12", 90], ["坐姿小腿提踵", "坐姿小腿提踵", 3, 15, "15", 60], ["平板支撑", "平板支撑", 3, 40, "40 秒", 45]]),
      day(3, "上肢 B · 多次数", "胸 · 背 · 肩 · 手臂", [["上斜卧推", "上斜卧推", 3, 10, "10–12", 90], ["坐姿划船", "坐姿划船", 3, 12, "10–12", 90], ["侧平举", "侧平举", 3, 15, "12–15", 60], ["面拉", "面拉", 3, 15, "15", 60], ["锤式弯举", "锤式弯举", 2, 12, "12", 60]]),
      day(4, "下肢 B · 多次数", "后侧链 · 臀 · 核心", [["硬拉", "硬拉", 3, 5, "5", 150, "全程背部中立，重量宁轻勿重"], ["箭步蹲", "箭步蹲", 3, 10, "每侧 10", 90], ["腿屈伸", "腿屈伸", 3, 12, "12–15", 60], ["臀桥", "臀桥", 3, 12, "12", 60], ["悬垂举腿", "悬垂举腿", 3, 10, "10", 60]])
    ]
  }),
  editorial({
    slug: "ranji-ppl-6x", title: "推 / 拉 / 腿 · 每周 6 练", subtitle: "每个部位一周练两次",
    summary: "推、拉、腿三天一轮，一周轮两遍。训练量大，对恢复要求高，适合训练规律、睡眠和饮食都跟得上的进阶训练者。觉得累可以改成练三休一。",
    goal: "增肌", level: "进阶", duration_weeks: 12, session_minutes: 70, tags: ["推拉腿", "高频"],
    schedule: [1, 2, 3, 1, 2, 3, null], schedule_note: "周一推、周二拉、周三腿，周四到周六再来一遍，周日休息。", phases: [],
    rules: ["复合动作留 1–2 次余力", "每周记录主动作重量，尽量小幅递增", "连续两周状态下滑就减量一周"], sort_order: 50,
    days: [
      day(1, "推", "胸 · 肩 · 三头", [["杠铃卧推", "杠铃卧推", 4, 8, "6–10", 150], ["上斜卧推", "上斜卧推", 3, 10, "8–12", 120], ["哑铃推举", "哑铃推举", 3, 10, "8–12", 90], ["侧平举", "侧平举", 4, 15, "12–15", 60], ["绳索下压", "绳索下压", 3, 12, "10–12", 60]]),
      day(2, "拉", "背 · 后束 · 二头", [["引体向上", "引体向上", 4, 8, "尽量多", 120, "做不了可以换辅助引体向上"], ["杠铃划船", "杠铃划船", 4, 8, "8–10", 120], ["坐姿划船", "坐姿划船", 3, 12, "10–12", 90], ["面拉", "面拉", 3, 15, "15", 60], ["二头弯举", "二头弯举", 3, 12, "10–12", 60]]),
      day(3, "腿", "股四头 · 腘绳肌 · 臀 · 小腿", [["杠铃深蹲", "深蹲", 4, 8, "6–10", 150], ["腿举", "腿举", 3, 12, "10–12", 120], ["腿弯举", "腿弯举", 3, 12, "10–12", 90], ["腿屈伸", "腿屈伸", 3, 15, "12–15", 60], ["坐姿小腿提踵", "坐姿小腿提踵", 4, 15, "15", 60]])
    ]
  }),
  editorial({
    slug: "ranji-5x5-strength", title: "5×5 力量 · 线性进阶", subtitle: "三个大动作，每次加一点重量",
    summary: "只练几个杠铃大动作，每个做 5 组 5 次。每次训练都完成了，下一次就加一小点重量；连续失败就降重 10% 再往上加。目标是稳定提高力量。",
    goal: "力量", level: "有基础", duration_weeks: 12, session_minutes: 60, tags: ["5×5", "杠铃", "线性进阶"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A；下周 B、A、B 交替。", phases: [
      { weeks: "全程", name: "线性加重", rule: "上次 5×5 全部完成：深蹲/硬拉 +2.5–5 kg，卧推/推举/划船 +1–2.5 kg。" },
      { weeks: "卡住时", name: "降重重来", rule: "同一重量连续 3 次没做完，降 10% 再往上加。" }
    ], rules: ["组间休息 3–5 分钟", "先用空杆练熟动作再上重量", "有教练或保护再做大重量卧推"], sort_order: 60,
    days: [
      day(1, "训练 A", "深蹲 · 卧推 · 划船", [["杠铃深蹲", "深蹲", 5, 5, "5×5", 210], ["杠铃卧推", "杠铃卧推", 5, 5, "5×5", 210], ["杠铃划船", "杠铃划船", 5, 5, "5×5", 180]]),
      day(2, "训练 B", "深蹲 · 推举 · 硬拉", [["杠铃深蹲", "深蹲", 5, 5, "5×5", 210], ["杠铃推举", "杠铃推举", 5, 5, "5×5", 180], ["硬拉", "硬拉", 1, 5, "1×5", 240, "硬拉只做 1 组正式组，前面多做几组热身"]])
    ]
  }),
  editorial({
    slug: "ranji-home-bodyweight-3x", title: "居家徒手 · 每周 3 练", subtitle: "一块垫子就能练",
    summary: "不需要器械，在家铺一块垫子就能完成。用自身体重练推、蹲和核心，再加一点让心率上来的动作。适合没时间去健身房或刚开始运动的人。",
    goal: "综合", level: "新手", duration_weeks: 6, session_minutes: 30, tags: ["徒手", "居家", "无器械"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A，交替进行。", phases: [
      { weeks: "1–2", name: "入门", rule: "每个动作 2 组，动作做标准优先。" },
      { weeks: "3–6", name: "加量", rule: "加到 3 组，或者每组多做 2–3 次。" }
    ], rules: ["组间休息 30–60 秒", "膝盖或腰不舒服就降低幅度"], sort_order: 70,
    days: [
      day(1, "徒手 A", "推 · 蹲 · 核心", [["开合跳热身", "开合跳", 2, 30, "30 秒", 30], ["徒手深蹲", "", 3, 15, "15", 45, "动作库暂时没有徒手深蹲，先自己数次数"], ["俯卧撑", "俯卧撑", 3, 10, "尽量做标准", 60, "做不了可以跪姿"], ["平板支撑", "平板支撑", 3, 30, "30 秒", 45], ["卷腹", "卷腹", 3, 15, "15", 45]], "", "原地踏步 2 分钟 + 开合跳。"),
      day(2, "徒手 B", "全身 · 心率 · 核心", [["开合跳热身", "开合跳", 2, 30, "30 秒", 30], ["登山跑", "登山跑", 3, 30, "30 秒", 45], ["波比跳", "波比跳", 3, 8, "8", 60, "可以去掉跳跃，改成站起"], ["俄罗斯转体", "俄罗斯转体", 3, 20, "20", 45], ["髋屈肌拉伸", "髋屈肌拉伸", 2, 30, "每侧 30 秒", 0]], "", "原地踏步 2 分钟 + 开合跳。")
    ]
  }),
  editorial({
    slug: "ranji-fatloss-circuit-3x", title: "减脂循环 · 每周 3 练", subtitle: "力量循环 + 有氧收尾",
    summary: "几个动作连着做一轮，轮与轮之间再休息，让心率保持在较高水平；最后接 20 分钟有氧。力量训练帮助减脂期保住肌肉，饮食配合热量缺口效果更好。",
    goal: "减脂", level: "新手", duration_weeks: 8, session_minutes: 50, tags: ["循环训练", "有氧", "减脂"],
    schedule: [1, null, 2, null, 1, null, null], schedule_note: "周一 A、周三 B、周五 A；周末可以加一次低强度快走。", phases: [],
    rules: ["动作之间尽量不停，一轮做完休息 90 秒", "每次做 3 轮", "有氧用能说短句的强度"], sort_order: 80,
    days: [
      day(1, "循环 A + 跑步机", "全身循环", [["箭步蹲", "箭步蹲", 3, 10, "每侧 10", 0], ["俯卧撑", "俯卧撑", 3, 10, "10", 0], ["坐姿划船", "坐姿划船", 3, 12, "12", 0], ["登山跑", "登山跑", 3, 30, "30 秒", 90, "一轮结束，休息 90 秒"], ["跑步机快走/慢跑", "跑步机", 1, 1, "20 分钟", 0]]),
      day(2, "循环 B + 椭圆机", "全身循环", [["腿举", "腿举", 3, 12, "12", 0], ["高位下拉", "高位下拉", 3, 12, "12", 0], ["哑铃推举", "哑铃推举", 3, 12, "12", 0], ["平板支撑", "平板支撑", 3, 30, "30 秒", 90, "一轮结束，休息 90 秒"], ["椭圆机", "椭圆机", 1, 1, "20 分钟", 0]])
    ]
  })
];
