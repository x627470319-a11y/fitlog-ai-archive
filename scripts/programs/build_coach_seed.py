"""Builds src/lib/server/programSeedCoach.ts — the 名师A programs (placeholder name; the real name never reaches the output).

v2 (2026-10-21) follows the content review /workspace/fitlog-programs-review/名师A-计划内容审阅.md:
- every user-facing string is written out here (no internal review notes, no bare 目录# refs outside the sources list);
- sets × reps follow the #058 whiteboard + on-screen tables (卧推 / 单手钢线下拉 / 单手器械划船 progressions);
- rest guidance is the #056 rule (12-rep sets 30 s–3 min, isolation ~30 s); rest_seconds is only the timer default derived from that rule;
- key points come only from videos about the same movement (borrowed cues removed);
- the fat-loss plan reuses the 三分化 days and adds the #089 carb taper + weekly cardio.
Usage: python3 scripts/programs/build_coach_seed.py [out.ts]
"""
import copy, json, re, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else "src/lib/server/programSeedCoach.ts"

TOPIC = {31: "私教跟练·手臂（二）", 32: "私教跟练·腹肌", 33: "私教跟练·腿部", 35: "私教跟练·肩部", 36: "私教跟练·胸部", 37: "私教跟练·手臂", 39: "私教跟练·背部", 68: "新手四分化·肩＋手臂", 71: "新手四分化·下肢", 72: "新手四分化·背＋二头", 73: "新手四分化·胸＋肩＋三头", 86: "早期三分化·肩＋腿", 87: "早期三分化·拉", 88: "早期三分化·推", 8: "对握哑铃上斜推", 20: "罗马尼亚硬拉", 24: "哑铃侧平举", 28: "高位下拉", 47: "三分化热身整套流程", 56: "三分化③名词释义",
         58: "三分化①训练计划", 79: "深蹲", 89: "过年前的减脂大决战", 110: "坐姿绳索划船与上肢热身", 1: "完整的减脂计划", 100: "增肌减脂饮食（下）", 14: "增肌减脂的底层逻辑"}
EVID = {"whiteboard": "白板", "screen": "视频字卡表格", "subtitle_ocr": "视频字幕", "asr": "视频讲解"}
def S(no, ev): return {"label": f"视频 目录#{no:03d}（{TOPIC[no]}）", "ref": f"目录#{no:03d}", "evidence": EVID[ev]}
def SV(ref, topic, ev): return {"label": f"视频 {ref}（{topic}）", "ref": ref, "evidence": EVID[ev]}

REST_COMPOUND = {"rest_label": "30 秒–3 分钟", "rest_seconds": 120}
REST_ISO = {"rest_label": "约 30 秒", "rest_seconds": 30}
REST_2_3 = {"rest_label": "2–3 分钟", "rest_seconds": 150}
REST_NONE = {"rest_label": "组间休息自定", "rest_seconds": 90}
REST_SS = {"rest_label": "超级组连续做", "rest_seconds": 60}
RP = "10 次做到力竭 → 歇 5 秒 → 再做 5 次（RPE 10）"

def ex(display, lib, sets, reps, reps_label, rest, rpe=8, note="", key_points=(), regression="", sources=(S(58, "whiteboard"),), match="exact"):
    return {"display_name": display, "exercise_name": lib, "match": match, "sets": sets, "reps": reps, "reps_label": reps_label,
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


# ===========================================================================
# New Plan 1: 2026-12 健身房增肌三分化（胸肩 / 背+肩中后束+手臂 / 腿）
# ===========================================================================
S_HYP_D1 = (SV("抖音 7714232383269179065 / B站 BV16D1rzEE81", "增肌三分化 · 胸肩", "subtitle_ocr"),)
S_HYP_D2 = (SV("抖音 7715330252884619387 / B站 BV1zLkezEEnw", "增肌三分化 · 背与手臂", "subtitle_ocr"),)
S_HYP_D3 = (SV("抖音 7716753465872151546 / B站 BV1rtCjzgEvq", "增肌三分化 · 腿", "subtitle_ocr"),)

HYP_D1 = [
    ex("双杠臂屈伸", "双杠臂屈伸自重", 3, 10, "按自身", REST_NONE, rpe=None,
       note="可按胸/三头侧重选用挺胸、含胸或脚前/脚后变式。", regression="辅助双杠臂屈伸", sources=S_HYP_D1),
    ex("上斜杠铃卧推", "上斜卧推", 3, 10, "8–12（可在 6–15 次）", REST_NONE, rpe=None,
       key_points=["微上斜角度，让整个胸部更好发力", "全握杠铃，保持下放稳定"], regression="上斜器械胸推", sources=S_HYP_D1),
    ex("器械上斜卧推", "上斜器械胸推", 3, 10, "按自身", REST_NONE, rpe=None,
       key_points=["补充上胸刺激", "握距略宽，收住肋骨不顶腰"], sources=S_HYP_D1),
    ex("哑铃推肩", "哑铃推举", 3, 10, "8–12（可在 6–15 次）", REST_NONE, rpe=None,
       note="也可用杠铃替代。", key_points=["保持节奏稳定", "腰贴住凳子不反弓"], regression="器械肩推", sources=S_HYP_D1),
    ex("杠铃提拉", "杠铃提拉", 3, 12, "按自身", REST_NONE, rpe=None,
       key_points=["下放时不要松掉张力", "不要抬头太多"], sources=S_HYP_D1),
    ex("哑铃前平举", "前平举", 3, 20, "约 20", REST_NONE, rpe=None,
       note="孤立动作用较高次数；也可按需要改练肩后束。", key_points=["下放保持挺胸", "全握哑铃"], sources=S_HYP_D1),
]

HYP_D2 = [
    ex("对握高位下拉", "对握高位下拉", 3, 20, "约 20（半热身半正式）", REST_NONE, rpe=None,
       note="用较轻重量先找背阔肌发力感。", key_points=["每次下拉充分收紧背阔肌"], sources=S_HYP_D2),
    ex("杠铃划船", "杠铃划船", 3, 10, "按自身", REST_NONE, rpe=None,
       key_points=["把向心收缩做充分"], regression="胸托划船机", sources=S_HYP_D2),
    ex("绳索单手下拉", "单臂绳索下拉", 3, 12, "按自身", REST_NONE, rpe=None,
       note="正式组前先做一组轻重量适应。", sources=S_HYP_D2),
    ex("半卧反手倾向高位下拉", "高位下拉", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
       key_points=["握把略偏反手（非完全反手）", "肩屈幅度更大，背阔肌拉伸更充分"], sources=S_HYP_D2),
    ex("宽握高位下拉", "高位下拉", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
       note="采用较宽握距，与第 1 个对握下拉形成握法互补。", sources=S_HYP_D2),
    ex("俯身三角肌中后束训练", "反向蝴蝶机飞鸟", 3, 15, "按自身", REST_NONE, rpe=None, match="approx",
       note="俯身孤立练三角肌中后束（可用哑铃俯身飞鸟或反向蝴蝶机）。", key_points=["可略内旋手臂找后束发力"], sources=S_HYP_D2),
    ex("坐姿二头弯举（超级组）", "二头弯举", 3, 12, "12–15（重负荷可 8 次）", REST_SS, rpe=None, match="variant",
       note="与下一个三头绳索下压组成超级组连续做；也可换器械牧师凳（不建议牧师凳用杠铃）。", sources=S_HYP_D2),
    ex("三头绳索下压（超级组）", "绳索下压", 3, 12, "按自身", REST_SS, rpe=None,
       note="紧接坐姿二头弯举连续完成。", key_points=["下压全程收住手肘"], sources=S_HYP_D2),
]

HYP_D3 = [
    ex("坐姿器械髋内收", "髋内收机", 3, 15, "12–20", REST_NONE, rpe=None,
       note="第一次练不要做得太多，循序渐进。", sources=S_HYP_D3),
    ex("臀推", "器械臀推", 3, 12, "10–15", REST_NONE, rpe=None, match="variant",
       note="可用杠铃或臀推器械。", key_points=["重点练大腿后侧与臀部", "下放到底部不要松掉张力"], sources=S_HYP_D3),
    ex("颈前深蹲", "颈前深蹲", 3, 10, "按自身", REST_NONE, rpe=None,
       note="腿日核心主项。", key_points=["保持身体整体稳定，核心绷紧"], regression="高脚杯深蹲", sources=S_HYP_D3),
    ex("俯身腿弯举", "腿弯举", 3, 12, "10–16", REST_COMPOUND, rpe=None, match="variant",
       note="补充大腿后侧；组间可稍微长一点。", sources=S_HYP_D3),
    ex("单腿站姿提踵", "站姿提踵", 3, 20, "约 20", REST_NONE, rpe=None,
       note="脚跟悬空，自重即可。", key_points=["起踵时保持直腿", "控制下放拉长小腿"], sources=S_HYP_D3),
]

def hypertrophy_days(with_cardio_hint=False):
    raw = [
        {
            "day_index": 1, "title": "胸＋肩", "focus": "胸、三角肌前中束",
            "warmup": "趴姿滚胸打开胸廓前侧（吸满气扩张位进行）→ T/Y/W 肩胛后缩激活 2–3 组（单侧不适可单侧做）；推胸肩不适可加做弹力带肩胛内收静态保持。",
            "notes": ("当天共 6 个正式动作、每动作约 3 组（合计 18 组；胸部三个动作也可各做 3–4 组）。肩不适可在推类前加做约 3 组×20–30 次负角度至 30° 肩外展（不计入 18 组）。"
                      + (" 减脂期力量结束后可接爬楼机有氧，切勿先爬楼再练力量。" if with_cardio_hint else "")),
            "exercises": copy.deepcopy(HYP_D1),
        },
        {
            "day_index": 2, "title": "背＋肩中后束＋手臂", "focus": "背阔肌、上背、肩中后束、二头/三头",
            "warmup": "泡沫轴放松后背两侧及腋下（时间不宜过长）→ 爬楼机/高抬腿轻快提心率 4–7 分钟（约 5 分钟，避免出汗过多）→ 跪姿胸椎旋转 10–20 次（1–3 组）→ 跪姿前推激活 2–3 组（吸满气）→ 单侧肩不适可做龙门架/弹力带内旋约 3 组×20 次。",
            "notes": ("前 6 个背部与后束动作合计 18 组，最后以坐姿二头弯举＋三头绳索下压超级组收尾。"
                      + (" 减脂期力量后可接爬楼有氧。" if with_cardio_hint else "")),
            "exercises": copy.deepcopy(HYP_D2),
        },
        {
            "day_index": 3, "title": "腿", "focus": "内收肌、臀部、股四头肌、腘绳肌、小腿",
            "warmup": "青蛙趴前后移动 2 组（感受骨盆前后倾）→ 骨盆后倾位抬腿练髋内旋 2–3 组 → 可选快速走楼梯机提心率；过渡动作：负重屈髋抬腿 2 组（能直接进入主项可跳过）。",
            "notes": ("腹部（健腹轮、卷腹、侧卷腹）可每 2–3 天安排一次，接在练腿后或单独练。"
                      + (" 减脂期每周共 6 次有氧，可在腿日后或分时段完成。" if with_cardio_hint else "")),
            "exercises": copy.deepcopy(HYP_D3),
        },
    ]
    for d in raw:
        for i, e in enumerate(d["exercises"], 1):
            e["position"] = i
    return raw

hypertrophy_2026 = {
    **BASE, "slug": "coach-a-3split-hypertrophy-2026",
    "title": "增肌三分化 · 2026 新版",
    "subtitle": "胸肩 / 背+肩中后束+手臂 / 腿，每动作约 3 组",
    "summary": "2026 年 12 月新版健身房增肌三分化：把肩部拆分到胸日与背日，手臂以超级组集中收尾，腿日加入髋内收、臀推、颈前深蹲、俯身腿弯举与单腿提踵，适合普通健身房增肌爱好者。",
    "goal": "增肌", "level": "有基础", "session_minutes": None,
    "tags": ["三分化", "增肌", "健身房", "2026新版"],
    "schedule": [1, 2, None, 3, 1, None, 2],
    "schedule_note": "示例按「练二休一」循环（每周 5 练）；也可按恢复情况采用练一休一或练三休一。",
    "phases": [
        {"weeks": "常规周期", "name": "每动作约 3 组稳步推进", "rule": "通用组数为每个正式动作 3 组（2–3 组亦可；频率高时可做到 3–4 组），优先保证动作质量与持续张力。"},
    ],
    "rules": [
        "每个动作通用做 3 个正式组；未标具体次数的动作按自身状态选择能保质完成的重量与次数。",
        "胸肩日 6 个正式动作合计 18 组；背与后束前 6 个动作合计 18 组，最后接二头＋三头超级组。",
        "腹部训练（健腹轮、卷腹、侧卷腹）每 2–3 天练一次，可放在训练后或休息日。",
    ],
    "sources": list(S_HYP_D1 + S_HYP_D2 + S_HYP_D3),
    "license_note": LN + " 整理自 2026-12 健身房增肌三分化三期视频。",
    "sort_order": 11, "days": hypertrophy_days(with_cardio_hint=False),
}

# ===========================================================================
# New Plan 2: 年底 40 天紧急减脂（2026 新版）
# ===========================================================================
S_FAT26 = (SV("抖音 7722306039002468025 / B站 BV1HCU2zgE6t", "年底 40 天紧急减脂", "subtitle_ocr"),)
fatloss_days = hypertrophy_days(with_cardio_hint=True)
fatloss_days.append({
    "day_index": 4, "title": "有氧日 · 爬楼机", "focus": "持续有氧燃脂（每周共 6 次）",
    "warmup": "轻快走动 3–5 分钟活动髋踝与膝关节。",
    "notes": "首选爬楼（健身房爬楼机或室外楼梯），不要爬一会儿就休息很久；替代可选跳绳或爬坡（刚开始可先爬坡 1–2 天）；膝部不适改慢跑或快走。切记不可先爬楼再练力量。",
    "exercises": [
        {**ex("爬楼机有氧", "爬楼机", 1, 30, "按自身（持续不长时间中断）", REST_NONE, rpe=None,
              note="每周必须完成 6 次有氧，可在力量训练后接做或分时段完成；替代：跳绳、爬坡，膝部不适改慢跑或快走。",
              key_points=["保持连续节奏，不要爬一会儿就久休", "不可先爬楼再做力量训练"],
              sources=S_FAT26), "position": 1},
    ],
})

fatloss_2026 = {
    **BASE, "slug": "coach-a-fatloss-40d-2026",
    "title": "40 天紧急减脂 · 新版",
    "subtitle": "增肌三分化力量 + 每周 6 次爬楼有氧 + 每 10 天高碳日",
    "summary": "2026 年底 40 天紧急减脂完整方案：力量训练沿用 12 月增肌三分化，叠加每周 6 次爬楼有氧、分男女饮食标准（碳水/蛋白/脂肪/盐）与每 10 天一次高碳日。",
    "goal": "减脂", "level": "有基础", "duration_weeks": None, "session_minutes": None,
    "tags": ["减脂", "40天", "三分化", "有氧", "饮食", "2026新版"],
    "schedule": [1, 2, 4, 3, 1, 2, None],
    "schedule_note": "力量按练二休一或练一休一循环（胸肩 → 背臂 → 腿＋腹）；每周共 6 次爬楼有氧（力量后或有氧日完成），女生生理期按身体情况调整。",
    "phases": [
        {"weeks": "第 1–10 天", "name": "第 1 阶段 · 建立赤字", "rule": "按每日宏量标准吃满 9 天，第 10 天安排高碳日（碳水 5–7 g/kg）；每周 6 次有氧。"},
        {"weeks": "第 11–20 天", "name": "第 2 阶段 · 稳步推进", "rule": "每天记录空腹体重并拍同角度照片对比，保持力量训练质量不掉。"},
        {"weeks": "第 21–30 天", "name": "第 3 阶段 · 控盐与恢复", "rule": "守住每日盐量与睡眠，靠第 30 天高碳日回补训练状态。"},
        {"weeks": "第 31–40 天", "name": "第 4 阶段 · 冲刺收尾", "rule": "完成最后 10 天冲刺；回家或无器械时可切换居家三分化衔接。"},
    ],
    "rules": [
        "饮食标准（每日每公斤体重）：男生碳水 2.5 g、蛋白 1.5–1.8 g、脂肪 0.6 g、盐 6–7 g/天；女生碳水约 2 g、蛋白 1.5–1.8 g、脂肪约 0.8 g、盐 5–6 g/天。",
        "高碳日：每 10 天安排一次，碳水吃到 5–7 g/kg（男女相同），帮助恢复代谢与训练表现。",
        "每周有氧 6 次（明确要求）：首选爬楼机或室外爬楼，不可先爬楼再练力量；替代可选跳绳、爬坡，膝部不适改慢跑或快走。",
        "每天记录体重并拍摄同角度身材对比照，用于客观判断减脂进度。",
    ],
    "sources": list(S_FAT26 + S_HYP_D1 + S_HYP_D2 + S_HYP_D3),
    "license_note": LN + " 整理自 2026-12-23 年底 40 天紧急减脂视频，力量训练按原视频指示沿用 2026-12 增肌三分化。",
    "sort_order": 12, "days": fatloss_days,
}

# ===========================================================================
# New Plan 3: 新手四分化（基础训练）
# ===========================================================================
S_4S_D1 = (S(73, "subtitle_ocr"), SV("B站 BV1S8ArzREru", "新手四分化 · 胸肩三头", "subtitle_ocr"))
S_4S_D2 = (S(72, "subtitle_ocr"), SV("B站 BV1mwPMzZEg8", "新手四分化 · 背二头", "subtitle_ocr"))
S_4S_D3 = (S(71, "subtitle_ocr"), SV("B站 BV13nPFzCENK", "新手四分化 · 下肢", "subtitle_ocr"))
S_4S_D4 = (S(68, "subtitle_ocr"), SV("B站 BV192Nwz4E9n", "新手四分化 · 肩手臂", "subtitle_ocr"))

SPLIT4_DAYS = [
    {
        "day_index": 1, "title": "胸＋肩＋三头", "focus": "胸部、肩前中束、三头肌",
        "warmup": "弹力带由前向后拉 2 组×约 20 次（保持张力）→ 弹力带绕肩 2 组（小幅度不顶腰）→ 倒立推肩 2–3 组（退阶为俯身俯卧撑式前后移动，激活前锯肌）。",
        "notes": "动作精简，主项先做 1 组适应再进正式组。",
        "exercises": [
            ex("龙门架绳索夹胸（下胸）", "夹胸", 3, 12, "1 组适应＋3 组正式 × 8–15（建议 12）", REST_NONE, rpe=None, match="variant",
               key_points=["向大腿根方向夹", "全程保持挺胸"], sources=S_4S_D1),
            ex("杠铃卧推", "杠铃卧推", 5, 10, "1 组热身＋5 组正式 × 约 10", REST_NONE, rpe=None,
               note="主项；后几组做不到 10 次不必减重，能做几次做几次，身体失稳即停。",
               key_points=["全握杠铃", "臀部始终贴凳"], regression="器械胸推", sources=S_4S_D1),
            ex("上斜器械卧推", "上斜器械胸推", 3, 11, "1 组适应＋3 组正式 × 10–12", REST_NONE, rpe=None,
               key_points=["针对中上胸", "背部始终贴紧靠凳"], sources=S_4S_D1),
            ex("杠铃实力推", "杠铃推举", 3, 11, "1 组适应＋3 组正式 × 10–12", REST_NONE, rpe=None,
               key_points=["下放到鼻口之间", "慢下放、快速推起，躯干稳定"], regression="器械肩推", sources=S_4S_D1),
            ex("颈后绳索臂屈伸", "颈后绳索臂屈伸", 3, 12, "按自身", REST_NONE, rpe=None,
               note="可用小直杆替代。", key_points=["滑轮调到最低", "双肘抬高并向内收"], sources=S_4S_D1),
        ],
    },
    {
        "day_index": 2, "title": "背＋二头", "focus": "背阔肌、上背、二头肌",
        "warmup": "跪姿肘屈伸（先把身体向后推撑起肩胛再屈伸，配合呼吸）→ 靠墙背部/前锯肌拉伸（手肘抵墙，身体向同侧旋转，主动向前送肩胛）。",
        "notes": "动作多用绳索与划船，帮新手更容易找到背部发力。",
        "exercises": [
            ex("直臂下压", "直臂下压", 4, 12, "12–15", REST_NONE, rpe=None,
               key_points=["手腕微扣、抬肘、肩胛前伸", "压到约 2/3 幅度即可"], sources=S_4S_D2),
            ex("单手坐姿绳索划船", "坐姿划船", 4, 12, "每边 4 组 × 按自身", REST_NONE, rpe=None, match="variant",
               note="感受不明显可先用反手。", key_points=["用手撑上斜凳保持稳定", "避免躯干旋转和侧屈"], sources=S_4S_D2),
            ex("引体向上", "引体向上", 4, 10, "10–12", REST_NONE, rpe=None,
               note="做不了可用辅助引体器械。", key_points=["保持背部持续张力"], regression="辅助引体向上", sources=S_4S_D2),
            ex("窄握坐姿划船", "坐姿划船", 4, 12, "按自身（建议多做几次）", REST_NONE, rpe=None, match="variant",
               key_points=["稳住骨盆、微微前倾", "朝肚脐斜下方拉"], sources=S_4S_D2),
            ex("对反握高位下拉", "对握高位下拉", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               note="握法介于对握与反握之间（约 45°）。", key_points=["垂直向下发力", "臀部坐稳不晃"], sources=S_4S_D2),
            ex("杠铃/曲杆弯举", "二头弯举", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               note="额外加练手臂。", key_points=["握距稍窄", "身体保持稳定不晃"], sources=S_4S_D2),
        ],
    },
    {
        "day_index": 3, "title": "下肢", "focus": "内收肌、臀腿、小腿与下肢稳定",
        "warmup": "弓步位旋转伸展（最伟大伸展）：每侧旋转 5 次，再后移伸展约 20 秒并拉伸大腿内侧，左腿在前时右手撑地、后腿伸直、眼神随手。",
        "notes": "本期偏功能性下肢训练；单腿硬拉腰酸可先做 2–3 组屈髋位单腿支撑划船过渡。若目标是纯增肌肥大，可参考增肌三分化腿日。",
        "exercises": [
            ex("仰卧器械髋内收", "髋内收机", 3, 15, "15–20", REST_NONE, rpe=None, match="variant",
               note="没有该器械可用平凳或地面夹腿替代。", key_points=["腰部贴住靠垫，避免反弓"], sources=S_4S_D3),
            ex("单腿哑铃硬拉", "单腿硬拉", 3, 12, "每边约 12", REST_NONE, rpe=None,
               note="不稳可单手持哑铃、另一手扶杆。", key_points=["重点练大腿后侧", "颈部平视不仰头"], sources=S_4S_D3),
            ex("后撤弓步蹲", "箭步蹲", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               key_points=["向后迈步，强调后腿发力"], sources=S_4S_D3),
            ex("弓步持杠铃片旋转", "箭步蹲", 3, 10, "每边 10–12", REST_NONE, rpe=None, match="approx",
               note="熟练后可加快速度练爆发力，不稳可减重退阶。", key_points=["在屈髋位向支撑腿内侧旋转"], sources=S_4S_D3),
            ex("站姿提踵", "站姿提踵", 3, 15, "15–20", REST_NONE, rpe=None,
               key_points=["脚尖朝前", "大拇趾与前脚掌踩实，循序渐进"], sources=S_4S_D3),
        ],
    },
    {
        "day_index": 4, "title": "肩＋手臂", "focus": "三角肌后/前/中束、二头/三头",
        "warmup": "弹力带前后拉＋绕肩约 2 组（小幅度保张力）→ 倒立或俯身折叠式前后移动（屈膝更易）→ 趴凳大拇指朝上 Y 字抬臂 2 组×约 20 次（激活下斜方肌）。",
        "notes": "休息日可安排腹肌或低强度有氧；平时居家也可辅助练习引体向上、双杠臂屈伸、倒立与健腹轮。",
        "exercises": [
            ex("坐姿反向飞鸟", "反向蝴蝶机飞鸟", 4, 12, "12–15", REST_NONE, rpe=None,
               note="先练较薄弱的后束，可换不同握法。", key_points=["胸口贴凳", "手肘稍抬高"], sources=S_4S_D4),
            ex("杠铃实力推", "杠铃推举", 5, 8, "8–10", REST_NONE, rpe=None,
               note="肩日主项，核心收紧可戴腰带。", key_points=["手腕摆正", "全程不顶腰"], regression="器械肩推", sources=S_4S_D4),
            ex("仰卧绳索面拉", "面拉", 4, 12, "10–15", REST_NONE, rpe=None, match="variant",
               key_points=["肘向前向上走，拉到手臂大致平即可", "腰贴凳，可垫毛巾或瑜伽砖"], sources=S_4S_D4),
            ex("哑铃前平举", "前平举", 3, 10, "10–12", REST_NONE, rpe=None,
               key_points=["推荐对握", "挺胸、双脚踩稳、动作连贯"], sources=S_4S_D4),
            ex("颈后绳索臂屈伸（超级组）", "颈后绳索臂屈伸", 3, 10, "10–12", REST_SS, rpe=None,
               note="与下一个坐姿绳索弯举组成超级组连续做。", key_points=["滑轮调到最低", "全程收住手肘"], sources=S_4S_D4),
            ex("坐姿绳索弯举（超级组）", "绳索弯举", 3, 10, "10–12", REST_SS, rpe=None,
               note="紧接颈后绳索臂屈伸完成。", key_points=["大臂放在膝盖上", "手腕与小臂稍外旋"], sources=S_4S_D4),
        ],
    },
]
for d in SPLIT4_DAYS:
    for i, e in enumerate(d["exercises"], 1):
        e["position"] = i

split4_beginner = {
    **BASE, "slug": "coach-a-4split-beginner",
    "title": "新手四分化 · 基础训练",
    "subtitle": "胸肩三头 / 背二头 / 下肢 / 肩手臂，动作精简适合新手",
    "summary": "专为刚进健身房的新手和普通爱好者设计的基础四分化：前两天练胸背，第 3 天练下肢让肩部充分恢复，第 4 天再强化肩与手臂，大量采用绳索与固定器械帮助找发力感。",
    "goal": "综合", "level": "新手", "session_minutes": None,
    "tags": ["四分化", "新手", "健身房", "基础训练"],
    "schedule": [1, 2, None, 3, 4, None, None],
    "schedule_note": "按 4 天顺序每周 4 练（胸背之后安排下肢让肩休息）；休息日可练腹肌或做低强度有氧，适合长期使用。",
    "phases": [
        {"weeks": "长期适用", "name": "稳扎基础 · 循序渐进", "rule": "每个主项先做 1 组轻重量适应再进正式组；动作失稳立即停止，重量随动作熟练度逐步增加。"},
    ],
    "rules": [
        "严格按「胸肩三头 → 背二头 → 下肢 → 肩手臂」顺序排练，利用下肢日给肩部留出恢复窗口。",
        "前两天与第 4 天的弹力带绕肩、前锯肌和下斜方肌热身不要跳过，能显著减少推类肩不适。",
        "未标具体次数的动作按自身控制力选择重量；休息日可做腹肌或低强度有氧。",
    ],
    "sources": list(S_4S_D1 + S_4S_D2 + S_4S_D3 + S_4S_D4),
    "license_note": LN + " 整理自 2026-02～03 新手四分化基础训练四期视频。",
    "sort_order": 13, "days": SPLIT4_DAYS,
}

# ===========================================================================
# New Plan 4: 早期推拉蹲三分化循环（2026-01，练三休一）
# ===========================================================================
S_PPL_D1 = (S(88, "subtitle_ocr"), SV("B站 BV1E76ZBtEZ5", "推拉蹲三分化 · 推", "subtitle_ocr"))
S_PPL_D2 = (S(87, "subtitle_ocr"), SV("B站 BV1hnrWBHEu7", "推拉蹲三分化 · 拉", "subtitle_ocr"))
S_PPL_D3 = (S(86, "subtitle_ocr"), SV("B站 BV1w9kKBfEsi", "推拉蹲三分化 · 肩＋腿", "subtitle_ocr"))

PPL_DAYS = [
    {
        "day_index": 1, "title": "推 · 胸 / 肩中束 / 二头", "focus": "胸、三角肌中束、二头肌",
        "warmup": "弹力带绕肩 2 组（宽握小幅保张力、不低头）→ 弹力带向两侧拉开 2 组×10 次（针对卧推肩不适）→ 小龙门架肩平位前拉模仿开肘卧推（可用内旋位俯卧撑替代）→ 激活：坐姿器械夹胸 3 组轻重量做到胸部发酸。",
        "notes": "二头放在推日，与拉日三头交错安排，循环更快、偏形体塑形。",
        "exercises": [
            ex("平板器械卧推", "器械胸推", 4, 12, "12–15", REST_NONE, rpe=None,
               note="也可用哑铃平板卧推；水平较高可加重减次。", key_points=["头和腰贴凳", "慢下放、稍快推起"], sources=S_PPL_D1),
            ex("哑铃上斜卧推", "哑铃上斜卧推", 4, 12, "12–15", REST_NONE, rpe=None,
               key_points=["腰贴凳、收住肋骨", "全程不顶腰"], regression="上斜器械胸推", sources=S_PPL_D1),
            ex("双杠臂屈伸（下胸）", "双杠臂屈伸自重", 4, 12, "做到力竭", REST_NONE, rpe=10,
               note="含胸侧重下胸；做不了可用辅助器械。", regression="辅助双杠臂屈伸", sources=S_PPL_D1),
            ex("绳索夹下胸", "夹胸", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               key_points=["挺胸，向大腿根方向夹", "不必夹到底"], sources=S_PPL_D1),
            ex("哑铃侧平举", "侧平举", 4, 15, "15–20", REST_NONE, rpe=None,
               key_points=["练三角肌中束，向远处与上方抬", "手腕保持直立"], regression="器械侧平举", sources=S_PPL_D1),
            ex("坐姿绳索弯举", "绳索弯举", 4, 12, "约 12", REST_NONE, rpe=None,
               note="建议坐在地上做。", key_points=["大臂放在膝盖上", "手腕稍外旋"], sources=S_PPL_D1),
            ex("高位绳索弯举", "绳索弯举", 4, 18, "16–20", REST_NONE, rpe=None, match="variant",
               note="面向龙门架在肩屈位练二头。", key_points=["重心微微前屈", "保持大臂抬高稳定"], sources=S_PPL_D1),
        ],
    },
    {
        "day_index": 2, "title": "拉 · 背 / 肩后束 / 三头", "focus": "背阔肌、菱形肌、肩后束、三头肌",
        "warmup": "靠墙向后推 2 组（激活中下斜方肌与前锯肌）→ 跪姿肘屈伸及肩胛顶高变式各 2 组（肩胛稳定只动肘）→ 绳索肩内旋 2 组×每侧 20–30 次（大臂稍离体）。",
        "notes": "共 7 个正式动作，通用做 3–4 组×12–15 次；若单次训练时间偏长，可每个动作减至 3 组，尽量控制在约 80 分钟内。",
        "exercises": [
            ex("对握高位下拉", "对握高位下拉", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None,
               note="拉日核心主项。", key_points=["把手略宽于肩"], sources=S_PPL_D2),
            ex("反手高位下拉", "高位下拉", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None, match="variant",
               note="与第 1 个动作同一器械衔接完成。", sources=S_PPL_D2),
            ex("窄距对握坐姿划船", "坐姿划船", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None, match="variant",
               key_points=["滑轮保持水平", "稳定骨盆，夹肘向斜下方拉"], sources=S_PPL_D2),
            ex("开肘坐姿划船", "开肘坐姿划船", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None,
               note="重点练中背与菱形肌；对握比正手更容易。", key_points=["手肘打开", "脊柱保持不动"], sources=S_PPL_D2),
            ex("坐姿反向飞鸟", "反向蝴蝶机飞鸟", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None,
               key_points=["手与肩同水平", "手肘抬高找三角肌后束"], sources=S_PPL_D2),
            ex("凳上反向臂屈伸", "凳上反向臂屈伸", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None,
               note="拉日练三头；可在大腿上放杠铃片加重。", sources=S_PPL_D2),
            ex("仰卧杠铃臂屈伸", "仰卧臂屈伸", 4, 12, "3–4 组 × 12–15", REST_NONE, rpe=None,
               key_points=["全程手腕不要塌"], sources=S_PPL_D2),
        ],
    },
    {
        "day_index": 3, "title": "肩＋腿", "focus": "三角肌整体、腘绳肌、内收肌、臀腿",
        "warmup": "弹力带水平外展 2 组（小幅保张力至微酸）→ 墙天使或地面天使 2–3 组（头腰尽量贴墙，改善外旋）→ 轻哑铃对握上举激活 3–4 组（至发酸发胀，不计入正式组）。",
        "notes": "建议保持三个肩部动作顺序不变；增肌需求高时可用较重重量、较少次数。",
        "exercises": [
            ex("实力推", "杠铃推举", 4, 10, "按自身", REST_NONE, rpe=None,
               note="可用史密斯、杠铃或固定器械。", regression="器械肩推", sources=S_PPL_D3),
            ex("俯身杠铃提拉", "杠铃提拉", 4, 12, "按自身", REST_NONE, rpe=None, match="variant",
               note="胸贴斜凳练三角肌后束。", key_points=["手肘向外向上提", "不下放到底保持张力"], sources=S_PPL_D3),
            ex("哑铃侧平举", "侧平举", 4, 15, "按自身", REST_NONE, rpe=None,
               key_points=["向斜前方抬起", "手腕摆正"], regression="器械侧平举", sources=S_PPL_D3),
            ex("俯身腿弯举", "腿弯举", 4, 15, "约 15", REST_NONE, rpe=None, match="variant",
               note="腿部从后侧开始；可用坐姿腿弯举替代。", key_points=["脚略内旋", "腹部收紧不顶腰"], sources=S_PPL_D3),
            ex("犀牛蹲", "腰带深蹲", 4, 14, "12–16", REST_NONE, rpe=None, match="approx",
               note="可用地雷杆或腰带深蹲架替代，双腿动作侧重髋内收。", key_points=["脚尖外八、躯干直立", "新手起身时膝盖不必完全锁死"], sources=S_PPL_D3),
            ex("保加利亚蹲", "保加利亚深蹲", 4, 14, "每边 12–16", REST_NONE, rpe=None,
               note="常规增肌可用哑铃或史密斯负重；功能性版本可略后倾。", regression="箭步蹲", sources=S_PPL_D3),
        ],
    },
]
for d in PPL_DAYS:
    for i, e in enumerate(d["exercises"], 1):
        e["position"] = i

ppl_2026 = {
    **BASE, "slug": "coach-a-3split-ppl-2026",
    "title": "推拉蹲三分化 · 练三休一",
    "subtitle": "推（胸中束二头）/ 拉（背后束三头）/ 肩＋腿，单次约 80 分钟",
    "summary": "2026 年 1 月快节奏形体三分化：把二头放推日、三头放拉日，第 3 天肩腿同练，按「练三天休一天」高频循环，适合想提升形体与训练密度的增肌爱好者。",
    "goal": "增肌", "level": "有基础", "session_minutes": None,
    "tags": ["三分化", "练三休一", "增肌", "形体", "健身房"],
    "schedule": [1, 2, 3, None, 1, 2, 3],
    "schedule_note": "按「练三天、休一天」循环（推 → 拉 → 肩＋腿 → 休），单次训练尽量控制在约 80 分钟以内。",
    "phases": [
        {"weeks": "循环周期", "name": "练三休一快循环", "rule": "单次时长偏长时每个动作可从 4 组减至 3 组；增肌需求高时适当加重减次。"},
    ],
    "rules": [
        "严格遵循推（胸/中束/二头）→ 拉（背/后束/三头）→ 肩＋腿 → 休息的 4 天小循环。",
        "拉日 7 个动作按 3–4 组 × 12–15 次执行，单次尽量控制在约 80 分钟内。",
        "肩＋腿日建议保持「实力推 → 俯身提拉 → 侧平举」的肩部动作顺序。",
    ],
    "sources": list(S_PPL_D1 + S_PPL_D2 + S_PPL_D3),
    "license_note": LN + " 整理自 2026-01 推拉蹲三分化三期视频。",
    "sort_order": 14, "days": PPL_DAYS,
}

# ===========================================================================
# New Plan 5: 私教跟练系列（7 部位单节课，不按周排，自选哪一天）
# ===========================================================================
S_PT_BACK = (S(39, "asr"), SV("B站 BV1HR7o6CE8q", "私教跟练 · 背部", "asr"))
S_PT_ARM1 = (S(37, "asr"), SV("B站 BV1GzEg6wEVb", "私教跟练 · 手臂", "asr"))
S_PT_CHEST = (S(36, "subtitle_ocr"), SV("B站 BV1ZxEk6cEv1", "私教跟练 · 胸部", "asr"))
S_PT_SHLD = (S(35, "asr"), SV("B站 BV1csj36CEf9", "私教跟练 · 肩部", "asr"))
S_PT_LEG = (S(33, "asr"), SV("B站 BV1RjTT6FEKo", "私教跟练 · 腿部", "asr"))
S_PT_ABS = (S(32, "asr"), SV("B站 BV1z8Th6BEij", "私教跟练 · 腹肌", "asr"))
S_PT_ARM2 = (S(31, "asr"), SV("B站 BV1wvMF6ZEqL", "私教跟练 · 手臂（二）", "asr"))

PT_DAYS = [
    {
        "day_index": 1, "title": "单课 · 背部", "focus": "背阔肌、中背、单侧控制",
        "warmup": "先放松，再做跪姿前推（泡沫轴或健腹轮，重点激活肩胛）→ 跪姿肘屈伸（保持肩胛前伸激活前锯肌）→ 过渡：直臂下压（不计入正式动作）。",
        "notes": "4 个正式动作各 4 组、组间歇 2–3 分钟，最后以胸托支撑划船收尾练中背。",
        "exercises": [
            ex("单手绳索划船", "坐姿划船", 4, 12, "按自身", REST_2_3, rpe=None, match="variant",
               key_points=["微微反手，收缩位稍停", "避免躯干侧屈"], sources=S_PT_BACK),
            ex("对握高位下拉", "对握高位下拉", 4, 12, "按自身", REST_2_3, rpe=None,
               key_points=["中距离握把，稍外旋"], sources=S_PT_BACK),
            ex("双手坐姿绳索划船", "坐姿划船", 4, 12, "按自身", REST_2_3, rpe=None,
               key_points=["脚蹬住稳定躯干", "不要过度后仰"], sources=S_PT_BACK),
            ex("单手绳索下压（全肩屈幅）", "单臂绳索下拉", 4, 12, "按自身", REST_2_3, rpe=None, match="variant",
               key_points=["大幅度全肩屈轨迹控制下压"], sources=S_PT_BACK),
            ex("胸托支撑划船", "胸托划船机", 3, 12, "按自身", REST_NONE, rpe=None,
               note="收尾动作，重点练中背。", key_points=["胸口紧贴靠凳"], sources=S_PT_BACK),
        ],
    },
    {
        "day_index": 2, "title": "单课 · 手臂", "focus": "肱三头肌、肱二头肌",
        "warmup": "无独立热身；每个动作正式组前先做 1 组轻重量适应。顺序先练三头、再练二头。",
        "notes": "共 6 个动作（4 个主项＋末尾一对超级组），每动作 1 组适应＋3 组正式；动作质量优先于组次。",
        "exercises": [
            ex("三头收缩主项（绳索下压）", "绳索下压", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_NONE, rpe=None, match="variant",
               note="先充分压榨三头肌顶峰收缩。", sources=S_PT_ARM1),
            ex("仰卧杠铃臂屈伸", "仰卧臂屈伸", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_NONE, rpe=None,
               note="侧重三头离心拉长位置。", sources=S_PT_ARM1),
            ex("坐姿绳索弯举", "绳索弯举", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_NONE, rpe=None,
               key_points=["大臂放在膝盖上（膝盖疼可垫垫子）", "外旋位、半握"], sources=S_PT_ARM1),
            ex("仰卧哑铃弯举", "二头弯举", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_NONE, rpe=None, match="variant",
               note="练肩伸位置充分拉长的二头肌。", sources=S_PT_ARM1),
            ex("单手绳索颈后臂屈伸（超级组）", "颈后绳索臂屈伸", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_SS, rpe=None,
               note="与下一个绳索锤式弯举组成超级组，两动作间不休息。", key_points=["肘部有压力时注意手腕不要塌"], sources=S_PT_ARM1),
            ex("绳索锤式弯举（超级组）", "锤式弯举", 3, 12, "1 组适应＋3 组正式 × 按自身", REST_SS, rpe=None, match="variant",
               note="紧接单手绳索颈后臂屈伸完成。", sources=S_PT_ARM1),
        ],
    },
    {
        "day_index": 3, "title": "单课 · 胸部", "focus": "下胸、中胸、上胸、前束辅助",
        "warmup": "胸抵泡沫轴做 Y 字激活（进阶同姿势 Y 字上推，示例每次 20 次，吸满气只动肩胛激活下斜方肌）→ 弹力带绕肩 2–3 组至微微发喘。",
        "notes": "按从下胸到上胸顺序推进（也可反过来先练上胸）；最后一项绳索反手前举为前束弱项辅助。",
        "exercises": [
            ex("双杠臂屈伸（下胸）", "双杠臂屈伸自重", 4, 10, "按自身", REST_NONE, rpe=None,
               note="做不了可用辅助器械或小龙门架夹胸。", key_points=["保持挺胸下放"], regression="辅助双杠臂屈伸", sources=S_PT_CHEST),
            ex("坐姿器械平推（中下胸）", "器械胸推", 4, 10, "按自身", REST_NONE, rpe=None,
               key_points=["腰贴凳、吸满气", "推到顶端收紧到最紧"], sources=S_PT_CHEST),
            ex("上斜推胸", "上斜卧推", 3, 10, "3 组以上 × 按自身", REST_NONE, rpe=None,
               note="从下胸过渡到上胸。", regression="上斜器械胸推", sources=S_PT_CHEST),
            ex("绳索夹上胸", "夹胸", 3, 12, "3 组以上 × 按自身", REST_NONE, rpe=None, match="variant",
               key_points=["控制行程，不要拉得过大"], sources=S_PT_CHEST),
            ex("绳索反手前举（辅助）", "前平举", 4, 15, "做到做不动", REST_NONE, rpe=10, match="variant",
               note="针对三角肌前束弱项的收尾辅助。", key_points=["滑轮调到最低", "保持躯干稳定不晃"], sources=S_PT_CHEST),
        ],
    },
    {
        "day_index": 4, "title": "单课 · 肩部", "focus": "三角肌后束、中束、前束",
        "warmup": "弹力带绕肩 2 组（正前到正后保张力）→ TRX 反向拉（或胸抵泡沫轴替代，不要后仰）。",
        "notes": "先练后束再推肩，最后侧平举与前平举收尾。",
        "exercises": [
            ex("俯身哑铃肩伸（后束）", "反向蝴蝶机飞鸟", 4, 15, "对握 2 组＋正手 2 组 × 15 次以上", REST_NONE, rpe=None, match="approx",
               note="用较轻重量，以肩伸轨迹为主。", sources=S_PT_SHLD),
            ex("坐姿反向飞鸟", "反向蝴蝶机飞鸟", 4, 15, "按自身", REST_NONE, rpe=None,
               key_points=["先调整好座椅高度"], sources=S_PT_SHLD),
            ex("哑铃推肩", "哑铃推举", 3, 10, "3 组以上 × 按自身", REST_NONE, rpe=None,
               note="也可用坐姿推肩器械。", key_points=["慢下放、快速推起"], regression="器械肩推", sources=S_PT_SHLD),
            ex("侧平举", "侧平举", 3, 15, "按自身", REST_NONE, rpe=None,
               key_points=["保持躯干稳定"], regression="器械侧平举", sources=S_PT_SHLD),
            ex("前平举", "前平举", 3, 12, "对握＋正手组合 × 按自身", REST_NONE, rpe=None,
               key_points=["控制躯干位置不后仰"], sources=S_PT_SHLD),
        ],
    },
    {
        "day_index": 5, "title": "单课 · 腿部", "focus": "小腿、内收肌、股四头肌、腘绳肌",
        "warmup": "约 10 分钟、4 个动作各约 2 组：青蛙式前后移动（膝盖对抗地面带动骨盆）→ 青蛙式髋内旋抬腿 → 最伟大伸展 → 90/90 髋旋转。",
        "notes": "建议大多数人练腿频率高一点、单次强度低一点，一次十多组正式组即可；可按需要附加屈髋抬腿。",
        "exercises": [
            ex("小腿训练（提踵）", "站姿提踵", 3, 15, "初练约 3 组 × 按自身", REST_NONE, rpe=None,
               note="适应后再逐步增加组数。", sources=S_PT_LEG),
            ex("内收肌训练", "髋内收机", 2, 15, "初练约 2 组 × 按自身", REST_NONE, rpe=None,
               note="初练用较低强度。", key_points=["向内夹紧最重要"], sources=S_PT_LEG),
            ex("保加利亚蹲", "保加利亚深蹲", 3, 12, "按自身", REST_NONE, rpe=None, regression="箭步蹲", sources=S_PT_LEG),
            ex("哑铃硬拉", "罗马尼亚硬拉", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               note="重点练大腿后侧。", sources=S_PT_LEG),
            ex("俯身腿弯举", "腿弯举", 3, 12, "按自身", REST_NONE, rpe=None, match="variant",
               key_points=["注意脚尖与脚踝位置"], sources=S_PT_LEG),
        ],
    },
    {
        "day_index": 6, "title": "单课 · 腹肌", "focus": "腹直肌、核心抗伸展稳定",
        "warmup": "正式组前先做 1–2 组轻幅度卷腹或猫牛式活动脊柱。",
        "notes": "3 个核心动作层层递进，举腿做不了可先用仰卧卷腹退阶。",
        "exercises": [
            ex("悬垂举腿", "悬垂举腿", 3, 12, "按自身", REST_NONE, rpe=None,
               note="可按握力与核心能力选用不同抓握和屈膝/直腿姿势。", regression="卷腹", sources=S_PT_ABS),
            ex("仰卧卷腹", "卷腹", 3, 15, "按自身", REST_NONE, rpe=None,
               note="悬垂举腿的退阶动作。", key_points=["以腹部发力卷起，避免拉扯颈部"], sources=S_PT_ABS),
            ex("健腹轮", "健腹轮", 3, 10, "按自身", REST_NONE, rpe=None,
               note="练躯干抗伸展稳定；较难时臀部后移退阶，进阶可做站姿。", sources=S_PT_ABS),
        ],
    },
    {
        "day_index": 7, "title": "单课 · 手臂（二）", "focus": "30 分钟超级组手臂二练",
        "warmup": "直接用第 1 对超级组的轻重量热身组进入状态。",
        "notes": "约 30 分钟高效手臂二练，适合作为每周第二次手臂强化课；可按体能再配 1 个二头动作与仰卧杠铃臂屈伸组成第 2 对超级组。",
        "exercises": [
            ex("单手绳索臂屈伸（超级组）", "绳索下压", 3, 10, "约 10", REST_SS, rpe=None, match="variant",
               note="与下一个绳索弯举组成超级组，两动作间不休息。", key_points=["滑轮不要调太高"], sources=S_PT_ARM2),
            ex("绳索弯举（超级组）", "绳索弯举", 3, 10, "约 10", REST_SS, rpe=None,
               note="紧接单手绳索臂屈伸完成。", sources=S_PT_ARM2),
            ex("仰卧杠铃臂屈伸", "仰卧臂屈伸", 3, 10, "按自身", REST_NONE, rpe=None,
               note="当天强度最大的主项，可搭配一个二头弯举动作做超级组。", sources=S_PT_ARM2),
        ],
    },
]
for d in PT_DAYS:
    for i, e in enumerate(d["exercises"], 1):
        e["position"] = i

pt_sessions = {
    **BASE, "slug": "coach-a-pt-sessions",
    "title": "私教跟练 · 7 部位单课",
    "subtitle": "背 / 手臂 / 胸 / 肩 / 腿 / 腹肌 / 手臂二练，随选随练",
    "summary": "7 节高热度单部位私教跟练课，包含详细热身与动作教学。本系列不固定每周排期，加入后可按当天想练的部位自由选一天开练，也适合作为动作替换库。",
    "goal": "综合", "level": "有基础", "session_minutes": None,
    "tags": ["单节课", "私教跟练", "按部位", "自选训练日", "健身房"],
    "schedule": [None, None, None, None, None, None, None],
    "schedule_note": "7 个部位独立单节课，不按固定星期排期；加入后可按当天想练的部位自选训练日（例如每周任选 3–4 节）。",
    "phases": [
        {"weeks": "按需选练", "name": "单部位随选跟练", "rule": "按当天目标部位任选一节课跟练；腿部建议高频低单次容量，手臂（二）约 30 分钟可作每周手臂二练。"},
    ],
    "rules": [
        "本系列为 7 节独立部位单课，原教学无固定星期排期，可在「我的计划」里自由安排到任意星期或直接点开某一天跟练。",
        "多数动作未限定死板次数，以标准发力和动作质量优先，按自身能力选用能控稳的重量。",
        "背部正式组组间休息 2–3 分钟；手臂超级组两动作之间不休息。",
    ],
    "sources": list(S_PT_BACK + S_PT_ARM1 + S_PT_CHEST + S_PT_SHLD + S_PT_LEG + S_PT_ABS + S_PT_ARM2),
    "license_note": LN + " 整理自 2026-06～07 私教跟练 7 期单部位课程视频。",
    "sort_order": 15, "days": PT_DAYS,
}



# Archive the 2 duplicate plans (keep DB rows so existing joined users keep their copies without error)
beginner = {**beginner, "visibility": "hidden", "status": "archived", "sort_order": 91}
fatloss = {**fatloss, "visibility": "hidden", "status": "archived", "sort_order": 92}

# Display wording only; do not invent repetition counts or rest durations.
for _plan in [linear, hypertrophy_2026, fatloss_2026, split4_beginner, ppl_2026, pt_sessions, beginner, fatloss]:
    for _day in _plan["days"]:
        for _exercise in _day["exercises"]:
            _label = _exercise["reps_label"]
            if not _exercise.get("duration_minutes") and _exercise.get("training_type") not in ("有氧运动", "无氧运动"):
                if re.match(r"^按自身(?=$|[（(])", _label) and _exercise["display_name"] != "爬楼机有氧":
                    _label = "次数自定" + _label[len("按自身"):]
                _label = re.sub(r"\s*×\s*按自身(?=$|[（(])", " · 次数自定", _label)
            _exercise["reps_label"] = _label

programs = [
    linear,
    hypertrophy_2026,
    fatloss_2026,
    split4_beginner,
    ppl_2026,
    pt_sessions,
    beginner,
    fatloss,
]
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
for p in programs:
    print(f"{p['slug']}: status={p['status']} vis={p['visibility']} days={len(p['days'])} dpw={p['days_per_week']} ex={sum(len(d['exercises']) for d in p['days'])}")
print("wrote", OUT, sum(len(d["exercises"]) for p in programs for d in p["days"]), "exercises")
