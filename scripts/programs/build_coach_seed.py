"""Builds src/lib/server/programSeedCoach.ts from the coach knowledge base JSON.

Source: /workspace/fitlog-tan-kb/tan-training-system.json (whiteboard-verified plan, 目录#058).
The coach's real name is never written to the output; UI uses the placeholder 「名师 A」.
"""
import json, re, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else "/workspace/fitlog-tan-kb/tan-training-system.json"
OUT = sys.argv[2] if len(sys.argv) > 2 else "src/lib/server/programSeedCoach.ts"
d = json.load(open(SRC))
EVID = {"whiteboard": "白板", "subtitle_ocr": "字幕OCR", "asr": "语音转写"}
TOPIC = {2: "背部训练目标", 8: "对握哑铃上斜推", 10: "重量与次数的选择", 20: "罗马尼亚硬拉", 22: "哑铃推胸与推肩", 24: "哑铃侧平举",
         28: "高位下拉", 30: "胸部训练", 44: "组数与组间歇", 47: "三分化热身整套流程", 56: "三分化③名词释义", 58: "三分化①训练计划",
         79: "深蹲", 89: "减脂期训练安排", 107: "卧推肩不适的改善", 110: "坐姿绳索划船与上肢热身", 112: "腿屈伸三种模式", 128: "手臂训练"}
NAMES = ["谭成义", "谭指导", "谭", "凯圣王", "凯"]
def clean(s):
    if not s: return ""
    s = re.sub(r"[；;]?\s*预览片[^；;]*", "", s)
    for n in NAMES: s = s.replace(n, "名师 A" if n.startswith("谭") else "合拍嘉宾")
    s = s.replace("（库内没有）", "")
    parts = [x.strip() for x in re.split(r"[；;]", s)]
    parts = [x for x in parts if x and not re.search(r"库内|建议新增|参见 #|未 OCR", x)]
    return "；".join(parts).replace("名师 A推荐", "名师 A 推荐")
def src(lst):
    out, seen = [], set()
    for s in lst or []:
        key = (s["catalog_no"], s.get("evidence"))
        if key in seen: continue
        seen.add(key)
        out.append({"label": f"视频 目录#{s['catalog_no']:03d}（{TOPIC.get(s['catalog_no'], '名师视频')}）", "ref": f"目录#{s['catalog_no']:03d}", "evidence": EVID.get(s.get("evidence"), s.get("evidence") or "")})
    return out
def match(m, name):
    if not name or m == "none": return "none"
    if m == "exact": return "exact"
    if m == "variant": return "variant"
    return "approx"
def wu(day):
    w = d["warmup"][day]
    return "放松：" + "、".join(w["release"]) + "。激活：" + "、".join(w["activate"]) + "。（目录#047 字幕OCR；视频没给组数和时长）"
FOCUS = {1: "胸 · 三角肌中束 · 三头", 2: "背 · 三角肌后束 · 二头", 3: "臀 · 股四头 · 腘绳肌（后侧为主）"}
TITLE = {1: "推 · 胸肩三头", 2: "拉 · 背后束二头", 3: "腿 · 臀腿后侧"}
NOTES = {1: "", 2: "背阔肌是重中之重，下拉放在背日前面（目录#058 转写）。", 3: "当天不做力竭；腿日以后侧为主，大腿前侧训练量少（目录#058 转写）。"}
def plan(p, slug, status, title, subtitle, summary, level, schedule, schedule_note, phases, extra_rules, license_note):
    days = []
    for day in p["days"]:
        ex = []
        for i, e in enumerate(day["exercises"]):
            name = e["seed_name"] if e["seed_match"] != "none" else ""
            ex.append({"position": i + 1, "display_name": e["name"], "exercise_name": name, "match": match(e["seed_match"], name),
                       "sets": e["sets"], "reps": e["reps"], "reps_label": e["reps_label"], "rest_seconds": 0, "rpe": e.get("rpe_target"),
                       "weight_kg": None, "note": clean("；".join(x for x in [e.get("failure_rule") or "", e.get("note") or ""] if x)),
                       "key_points": [clean(k) for k in e.get("key_points", [])], "regression": clean(e.get("regression") or ""), "sources": src(e.get("sources"))})
        days.append({"day_index": day["day"], "title": TITLE[day["day"]], "focus": FOCUS[day["day"]], "warmup": wu(f"D{day['day']}"), "notes": NOTES[day["day"]], "exercises": ex})
    return {"slug": slug, "coach_slug": "coach-a", "title": title, "subtitle": subtitle, "summary": summary, "goal": "增肌", "level": level,
            "days_per_week": sum(1 for s in schedule if s is not None), "duration_weeks": None, "session_minutes": None,
            "tags": ["三分化", "线性进阶", "RPE8"], "schedule": schedule, "schedule_note": schedule_note, "phases": phases,
            "rules": [clean(r) for r in p.get("rules", [])] + extra_rules, "sources": src(p.get("sources")) + [{"label": "视频 目录#047（三分化热身整套流程）", "ref": "目录#047", "evidence": "字幕OCR"}],
            "attribution": "名师 A 授权内容，燃记整理。计划出自名师 A 与一位合拍嘉宾的合拍视频（目录#052–#058）；动作选择由名师 A 讲解，RPE、线性进阶和名词解释多由合拍嘉宾讲解。",
            "license_status": "authorized", "license_note": license_note, "visibility": "internal", "status": status, "sort_order": 10, "days": days}
orig, beg = d["plans"][0], d["plans"][1]
LN = "用户告知：素材已获名师 A 本人授权（2026-10-19，燃记知识库记录）。授权书未归档到系统。合拍嘉宾讲解部分是否需要单独授权，待确认。"
programs = [
    plan(orig, "coach-a-3split-linear", "published", "三分化 · 线性计划", "推 / 拉 / 腿，正式组 RPE8",
         "名师 A 白板上的三分化原版：胸肩三头、背后束二头、臀腿后侧三个训练日，每个动作 3–4 组。复合动作留 2 次余量不力竭，轻的孤立动作可以力竭。频率按恢复安排，压力大就练一休一，恢复好最多练三休一。",
         "有基础", [1, 2, 3, None, 1, 2, None],
         "原文是按恢复「练三休一 / 练四休一」循环，不固定星期几。这里按「练三休一」先铺一周：周一推、周二拉、周三腿、周四休、周五推、周六拉、周日休，下周从腿日接着轮。加入后可以自己改。",
         [], ["频率看恢复：生活压力大就练一休一，恢复好最多练三休一（目录#056 字幕OCR）"], LN),
    plan(beg, "coach-a-3split-beginner", "draft", "三分化 · 新手版", "练一休一，前两周先建立感受",
         "在原版基础上改写的新手版：周一、周三、周五训练。第 1–2 周用退阶动作，每个动作 3 组、RPE 6–7、不做力竭；第 3 周起按原版组次。新手版的编排是燃记根据视频改写的，不是名师 A 的原计划，发布前需名师 A 确认。",
         "新手", [1, None, 2, None, 3, None, None], "周一 D1 / 周三 D2 / 周五 D3，其余休息（目录#056「压力大就练一休一」）。",
         [{"weeks": p["weeks"], "name": p["name"], "rule": clean(p["rule"])} for p in beg.get("phases", [])], [], LN + " 本版是燃记改编，需名师 A 审核后才能发布。"),
]
for p in programs:
    p["level"] = p["level"]
out = "// AUTO-GENERATED by scripts/programs/build_coach_seed.py — do not edit by hand.\n// Content: authorized coach material (placeholder 名师 A), whiteboard-verified plan 目录#058.\nimport type { ProgramInput } from \"@/lib/shared/programs\";\n\nexport const coachProgramSeed: ProgramInput[] = " + json.dumps(programs, ensure_ascii=False, indent=2) + ";\n"
for n in ["谭", "凯圣王"]:
    assert n not in out, n
open(OUT, "w").write(out)
print("wrote", OUT, sum(len(dd["exercises"]) for p in programs for dd in p["days"]), "exercises")
