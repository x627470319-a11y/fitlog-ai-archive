"""Builds src/lib/server/programSeedCoach.ts — the 名师A programs (placeholder name; the real name never reaches the output).

v2 (2026-10-21) follows the content review /workspace/fitlog-programs-review/名师A-计划内容审阅.md:
- every user-facing string is written out here (no internal review notes, no bare 目录# refs outside the sources list);
- sets × reps follow the #058 whiteboard + on-screen tables (卧推 / 单手钢线下拉 / 单手器械划船 progressions);
- rest guidance is the #056 rule (12-rep sets 30 s–3 min, isolation ~30 s); rest_seconds is only the timer default derived from that rule;
- key points come only from videos about the same movement (borrowed cues removed);
- the fat-loss plan reuses the 三分化 days and adds the #089 carb taper + weekly cardio.
Usage: python3 scripts/programs/build_coach_seed.py [out.ts]
"""
import copy, json, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else "src/lib/server/programSeedCoach.ts"

TOPIC = {8: "对握哑铃上斜推", 20: "罗马尼亚硬拉", 24: "哑铃侧平举", 28: "高位下拉", 47: "三分化热身整套流程", 56: "三分化③名词释义",
         58: "三分化①训练计划", 79: "深蹲", 89: "过年前的减脂大决战", 110: "坐姿绳索划船与上肢热身", 1: "完整的减脂计划", 100: "增肌减脂饮食（下）", 14: "增肌减脂的底层逻辑"}
EVID = {"whiteboard": "白板", "screen": "视频字卡表格", "subtitle_ocr": "视频字幕", "asr": "视频讲解"}
def S(no, ev): return {"label": f"视频 目录#{no:03d}（{TOPIC[no]}）", "ref": f"目录#{no:03d}", "evidence": EVID[ev]}

REST_COMPOUND = {"rest_label": "30 秒–3 分钟", "rest_seconds": 120}
REST_ISO = {"rest_label": "约 30 秒", "rest_seconds": 30}
RP = "10 次做到力竭 → 歇 5 秒 → 再做 5 次（RPE 10）"

def ex(display, lib, sets, reps, reps_label, rest, rpe=8, note="", key_points=(), regression="", sources=(S(58, "whiteboard"),)):
    return {"display_name": display, "exercise_name": lib, "match": "exact", "sets": sets, "reps": reps, "reps_label": reps_label,
            **rest, "rpe": rpe, "weight_kg": None, "note": note, "key_points": list(key_points), "regression": regression, "sources": list(sources)}

D1 = [
    ex("杠铃卧推", "杠铃卧推", 4, 12, "15 / 12 / 10 / 8（第 1 组 15 次是热身组）", REST_COMPOUND,
       note="不力竭。线性进阶：15 / 12 / 10 / 8 → 15 / 12 / 8 / 8 → 15 / 8 / 8 / 8，全部 RPE 8。", regression="器械胸推",
       sources=(S(58, "whiteboard"), S(58, "screen"))),
    ex("哑铃上斜卧推", "哑铃上斜卧推", 4, 12, "12", REST_COMPOUND,
       key_points=["凳子约 45°", "对握对肩压力小、上胸内侧收得更紧", "吸满气后腰贴凳子，肋骨不外翻；起桥开肋会变成平推", "幅度不要过大，顶端目标肌不要松"],
       regression="上斜器械胸推", sources=(S(58, "whiteboard"), S(8, "subtitle_ocr"))),
    ex("双杠臂屈伸", "臂屈伸", 4, 12, "12 或做到力竭", REST_COMPOUND, note="可以做到力竭，力竭的组按 RPE 10。", regression="辅助双杠臂屈伸"),
    ex("仰卧臂屈伸", "仰卧臂屈伸", 4, 15, "15", REST_ISO),
    ex("Y字侧平举", "Y字侧平举", 3, 10, "10 次 → 稍歇 → 再做到力竭（约 10 次）", REST_ISO, rpe=10, note="每组后半段做到力竭（RPE 10）。",
       key_points=["双脚踩稳、胸腔充盈", "不后仰，眼睛看镜子", "手腕不要塌", "上举呼气、下放吸气"], regression="器械侧平举",
       sources=(S(58, "whiteboard"), S(24, "subtitle_ocr"))),
]
D2 = [
    ex("单手钢线下拉", "单臂绳索下拉", 4, 12, f"3 组 × 12（RPE 8）+ 1 组休息暂停：{RP}", REST_COMPOUND,
       note="第 2 周：2 组 × 12（RPE 8）+ 2 组休息暂停。", key_points=["往下拉不是往后拉", "肘往里收", "顶端不要完全耸肩"],
       sources=(S(58, "whiteboard"), S(58, "screen"), S(28, "subtitle_ocr"))),
    ex("对握下拉", "对握高位下拉", 4, 10, "12–8", REST_COMPOUND,
       key_points=["对握是推荐的全能握法，关节压力小", "挺胸不反弓腰；脚和膝顶住固定髋", "拉到下巴/嘴的高度", "不要弓腰找背阔外侧，头保持稳"],
       sources=(S(58, "whiteboard"), S(28, "subtitle_ocr"))),
    ex("单手器械划船", "单臂器械划船", 4, 10, f"3 组 × 10（RPE 8）+ 1 组休息暂停：{RP}", REST_COMPOUND,
       note="每周把一组普通组换成休息暂停组：第 2 周 2 + 2，第 3 周 1 + 3；第 4 周回到 2 组 × 10（RPE 8）。",
       sources=(S(58, "whiteboard"), S(58, "screen"))),
    ex("坐姿划船开肘", "开肘坐姿划船", 4, 12, "15–12", REST_COMPOUND,
       key_points=["腰挺直再含胸，含胸 ≠ 弯腰", "大腿后侧发力稳住骨盆", "开肘含胸偏练背外沿；挺胸夹肘、肩胛主动后缩练中背厚度（名师 A 最推荐）", "回放不要放到底"],
       sources=(S(58, "whiteboard"), S(110, "subtitle_ocr"))),
    ex("钢线弯举", "绳索弯举", 3, 12, "12", REST_ISO),
]
D3 = [
    ex("单腿硬拉", "单腿硬拉", 4, 12, "12", REST_COMPOUND, note="不力竭。髋屈受限容易腰酸，可以先做热身里的单腿俯身划船激活。",
       sources=(S(58, "whiteboard"), S(47, "subtitle_ocr"))),
    ex("保加利亚深蹲", "保加利亚深蹲", 4, 10, "10", REST_COMPOUND, note="不力竭。", regression="箭步蹲"),
    ex("颈前深蹲", "颈前深蹲", 3, 15, "15", REST_COMPOUND, note="不力竭。",
       key_points=["脚尖朝前，蹲到脚开始外转/蹲不下就停", "高脚杯 → 颈前 → 颈后逐级进阶，颈后最难", "颈前要刻意抬高肘"], regression="高脚杯深蹲",
       sources=(S(58, "whiteboard"), S(79, "subtitle_ocr"))),
    ex("罗马尼亚硬拉", "罗马尼亚硬拉", 3, 12, "12", REST_COMPOUND, note="不力竭。",
       key_points=["脚尖朝前、与髋同宽", "伸髋伸膝同时发力，主动夹臀，重心中立不前推", "下放幅度看能力", "做好之后可进阶直腿硬拉"],
       sources=(S(58, "whiteboard"), S(20, "subtitle_ocr"))),
    ex("山羊挺身", "罗马椅背伸", 3, 8, "8", REST_COMPOUND, note="不力竭。也可以用 GHD 背伸。"),
]
WARMUP = {
    1: "放松：胸小肌（球压 + 肩扇形环绕）、胸大肌（趴泡沫轴，膝不着地）、二头肌。激活：弹力带前后拉/环绕（小幅度、多次数、保持张力）、俯卧 Y 字抬肩（下斜方）、拉锯式平板（前锯）/ 折叠式俯卧撑（倒立退阶）、靠墙腕支撑。",
    2: "放松：中斜方/菱形肌、大圆肌、冈下肌、三头肌（约 30 秒/侧）。激活：弹力带前后拉、倒立式推肩（前锯）、跪姿肘屈伸（手肘撑凳往后推）、跪姿弹力带内旋（肩胛下肌）。",
    3: "放松：小腿后侧、大腿后侧、臀、阔筋膜、大腿内侧。激活：青蛙趴（+ 抬腿内旋）、闭眼单腿站立、单腿俯身划船、飞机旋转（泡沫轴抵墙）。",
}
DAYS = [(1, "推 · 胸肩三头", "胸 · 三角肌中束 · 三头", D1, ""),
        (2, "拉 · 背后束二头", "背 · 三角肌后束 · 二头", D2, "背阔肌是重中之重，下拉放在背日前面。"),
        (3, "腿 · 臀腿后侧", "臀 · 股四头 · 腘绳肌（后侧为主）", D3, "当天不做力竭；腿日以后侧为主，大腿前侧训练量少。")]

def days(transform=None):
    out = []
    for idx, title, focus, lst, notes in DAYS:
        exs = []
        for i, e in enumerate(lst):
            e = copy.deepcopy(e); e["position"] = i + 1
            if transform: e = transform(idx, e)
            exs.append(e)
        out.append({"day_index": idx, "title": title, "focus": focus, "warmup": WARMUP[idx], "notes": notes, "exercises": exs})
    return out

RULES = ["正式组 RPE 8（留 2 次）",
         "大复合动作不力竭；轻的孤立动作可以力竭，每个动作最多 2 个力竭组",
         "休息暂停组：10 次做到力竭，歇 5 秒，再做 5 次，两段都按 RPE 10",
         "组间歇：5 次左右的组 3–8 分钟，12 次左右的组 30 秒–3 分钟，孤立动作约 30 秒",
         "频率看恢复：生活压力大就练一休一，恢复好最多练三休一"]
SOURCES = [S(58, "whiteboard"), S(58, "screen"), S(56, "subtitle_ocr"), S(47, "subtitle_ocr"), S(8, "subtitle_ocr"), S(24, "subtitle_ocr"),
           S(28, "subtitle_ocr"), S(110, "subtitle_ocr"), S(79, "subtitle_ocr"), S(20, "subtitle_ocr")]
ATTR = "名师 A 授权内容，燃记整理。计划出自名师 A 与一位合拍嘉宾的合拍视频；动作选择由名师 A 讲解，RPE、线性进阶和名词解释多由合拍嘉宾讲解。"
LN = "用户告知：素材已获名师 A 本人授权（2026-10-19，燃记知识库记录）。授权书未归档到系统。合拍嘉宾讲解部分是否需要单独授权，待确认。"
BASE = {"coach_slug": "coach-a", "duration_weeks": None, "session_minutes": None, "attribution": ATTR, "license_status": "authorized",
        "visibility": "internal", "status": "published"}

linear = {**BASE, "slug": "coach-a-3split-linear", "title": "三分化 · 线性计划", "subtitle": "推 / 拉 / 腿，正式组 RPE 8",
    "summary": "名师 A 的三分化原版：胸肩三头、背后束二头、臀腿后侧三个训练日，每个动作 3–4 组。复合动作留 2 次余量不力竭，轻的孤立动作可以力竭；下拉和划船带休息暂停组。频率按恢复安排，压力大就练一休一，恢复好最多练三休一。",
    "goal": "增肌", "level": "有基础", "tags": ["三分化", "线性进阶", "RPE 8"], "schedule": [1, 2, 3, None, 1, 2, None],
    "schedule_note": "按名师 A 本人说的「练三天歇一天，再练两天歇一天」排，每周 5 练：周一推、周二拉、周三腿、周四休、周五推、周六拉、周日休，下周从腿日接着轮。加入后可以自己改。",
    "phases": [], "rules": RULES, "sources": SOURCES, "license_note": LN, "sort_order": 10, "days": days()}

# 新手版 — 燃记 adaptation of the original. Regressions marked （燃记建议） are ours; none duplicates another move on the same day.
BEG_REG = {"仰卧臂屈伸": "绳索下压（燃记建议）", "单手钢线下拉": "高位下拉（燃记建议）", "钢线弯举": "二头弯举（燃记建议）", "山羊挺身": "臀桥（燃记建议）"}
def beginner_ex(day, e):
    e["sets"], e["rpe"] = 3, 6
    plain = e["reps_label"] if e["reps_label"].isdigit() or e["reps_label"] in ("12–8", "15–12") else str(e["reps"])
    e["reps_label"] = plain
    e["note"] = f"第 1–2 周 3 组 × {plain}、RPE 6–7、不力竭；第 3 周起按原版。"
    e["regression"] = e["regression"] or BEG_REG.get(e["display_name"], "")
    return e
beginner = {**BASE, "slug": "coach-a-3split-beginner", "title": "三分化 · 新手版", "subtitle": "练一休一，前两周先建立感受",
    "summary": "在名师 A 三分化原版基础上改写的新手版：周一、周三、周五训练。第 1–2 周每个动作 3 组、RPE 6–7、不做力竭，吃力的动作可以先换成下面写的退阶动作；第 3 周起按原版组次。",
    "goal": "增肌", "level": "新手", "tags": ["三分化", "新手", "练一休一"], "schedule": [1, None, 2, None, 3, None, None],
    "schedule_note": "周一推、周三拉、周五腿，其余休息。名师 A 说过生活压力大、恢复慢就练一休一。",
    "phases": [{"weeks": "1–2", "name": "感受建立期", "rule": "每个动作 3 组，RPE 6–7，不做力竭；吃力的动作先换成每个动作下面写的退阶动作。"},
               {"weeks": "3+", "name": "按原版组次", "rule": "正式组 RPE 8；休息暂停组先只做 1 组。"}],
    "rules": ["第 1–2 周每个动作 3 组、RPE 6–7、不做力竭",
              "第 3 周起正式组 RPE 8；大复合动作不力竭，休息暂停组先只做 1 组",
              "组间歇：12 次左右的组 30 秒–3 分钟，孤立动作约 30 秒",
              "频率看恢复：生活压力大就练一休一"],
    "sources": SOURCES,
    "license_note": LN + " 新手版是燃记根据视频改写的（参考目录#058 白板、#056 练一休一、#010/#022 新手先建立感受），不是名师 A 的原计划；标「燃记建议」的退阶动作和单腿类动作是否保留，正式发布前需名师 A 确认。",
    "sort_order": 11, "days": days(beginner_ex)}

# 减脂计划 — #089 白板「碳水渐降」+ 每周训练和有氧量; strength days reuse the 三分化 linear plan.
FAT_PHASES = [
    {"weeks": "第 1 段 · 约 11 天", "name": "碳水 3 g/kg", "rule": "碳水 3、蛋白 1.4、脂肪 0.4（女生 0.5）g/kg 体重。"},
    {"weeks": "高碳日 · 1 天", "name": "碳水 5 g/kg", "rule": "碳水 5、蛋白 1.0、脂肪 0.4（女生 0.5）g/kg；可以吃点自己喜欢吃的。"},
    {"weeks": "第 2 段 · 约 11 天", "name": "碳水 2.5 g/kg", "rule": "碳水 2.5、蛋白 1.6、脂肪 0.5（女生 0.6）g/kg。"},
    {"weeks": "高碳日 · 1 天", "name": "碳水 6 g/kg", "rule": "碳水 6、蛋白 1.2、脂肪 0.5（女生 0.6）g/kg。"},
    {"weeks": "第 3 段 · 约 10 天", "name": "碳水 2 g/kg", "rule": "碳水 2、蛋白 1.8、脂肪 0.5（女生 0.6）g/kg。"},
    {"weeks": "高碳日 · 1 天", "name": "碳水 6 g/kg", "rule": "碳水 6、蛋白 1.2、脂肪 0.5（女生 0.6）g/kg。"},
    {"weeks": "第 4 段 · 约 4 天", "name": "碳水 2 g/kg", "rule": "碳水 2、蛋白 1.8、脂肪 0.5（女生 0.6）g/kg。"},
]
fatloss = {**BASE, "slug": "coach-a-fatloss-40d", "title": "减脂计划 · 碳水渐降", "subtitle": "约 40 天：碳水逐段下降 + 高碳日 + 力量和有氧",
    "summary": "名师 A 给粉丝的约 40 天快速减脂模板：饮食按体重分 4 段，碳水逐段下降，每段之间插一天高碳日；力量训练沿用三分化线性计划，每周 4–5 次，另外每周 2 次间歇跑、2 次低强度有氧。这是有截止日期的冲刺方案，不适合当长期饮食。",
    "goal": "减脂", "level": "有基础", "tags": ["减脂", "碳水渐降", "三分化", "间歇跑"], "schedule": [1, 2, 3, None, 1, 2, None],
    "schedule_note": "力量训练每周 4–5 次，这里沿用三分化的「练三歇一、练二歇一」先排 5 次；有氧不固定在哪天，按下面的规则自己安排。",
    "phases": FAT_PHASES,
    "rules": ["力量训练每周 4–5 次，每次正式训练 70–80 分钟",
              "间歇跑每周 2 次：跑 3 分钟、走 2 分钟，4 轮共 20 分钟，强度稍大；当成训练来做，速度一次比一次快，也可以加坡度",
              "低强度有氧每周 2 次，每次约 1 小时（低强度爬坡或散步）",
              "碳水一天分 3–4 顿平均吃",
              "蔬菜每天 500–800 g；盐男生约 7 g、女生约 5 g",
              "如果按 3 g/kg 吃碳水体重还是不掉，可以再降 0.2–0.3 g/kg"],
    "sources": [S(89, "whiteboard"), S(89, "asr"), S(58, "whiteboard"), S(56, "subtitle_ocr"), S(47, "subtitle_ocr")],
    "license_note": LN + " 减脂计划由燃记按目录#089 白板整理：训练动作复用三分化（名师 A 没有专门的减脂动作表）；间歇跑「跑 3 走 2」在 #089 10:02 处有一条字幕写成「跑 2 分钟」，待回看原片确认。",
    "sort_order": 12, "days": days()}

programs = [linear, beginner, fatloss]
for p in programs:
    p["days_per_week"] = sum(1 for s in p["schedule"] if s is not None)
out = ("// AUTO-GENERATED by scripts/programs/build_coach_seed.py — do not edit by hand.\n"
       "// Content: authorized coach material (placeholder 名师 A); see the script header for the review rules applied.\n"
       "import type { ProgramInput } from \"@/lib/shared/programs\";\n\nexport const coachProgramSeed: ProgramInput[] = "
       + json.dumps(programs, ensure_ascii=False, indent=2) + ";\n")
def user_facing(p):
    q = {k: v for k, v in p.items() if k not in ("license_note", "sources")}
    q["days"] = [{**d, "exercises": [{k: v for k, v in e.items() if k != "sources"} for e in d["exercises"]]} for d in p["days"]]
    vals = []
    def walk(v):
        if isinstance(v, str): vals.append(v)
        elif isinstance(v, dict): [walk(x) for x in v.values()]
        elif isinstance(v, list): [walk(x) for x in v]
    walk(q)
    return "\n".join(vals)
for p in programs:
    text = user_facing(p)
    for n in ["谭", "凯圣王", "待核对", "转写", "待名师确认", "regression", "目录#", "#0", "#1", "库内", "预览片"]:
        assert n not in text, (p["slug"], n)
assert "谭" not in out and "凯圣王" not in out
open(OUT, "w").write(out)
print("wrote", OUT, sum(len(d["exercises"]) for p in programs for d in p["days"]), "exercises")
