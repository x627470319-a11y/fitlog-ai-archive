#!/usr/bin/env python3
"""Compose clean exercise cards (art on white + anatomy figure + Chinese text)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageChops

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "tmp" / "clean-raw"
OUT = ROOT / "public" / "exercise-media" / "machines"
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
BLUE = (20, 105, 185); BLUE_D = (14, 82, 156); TEXT = (18, 22, 20); LINE = (184, 196, 204)
W, H = 1672, 941
f = lambda s: ImageFont.truetype(FONT, s)

CARDS = [
 (24, "雪橇推拉", "sled-push-pull", "anat_legs", "腿、臀、核心、心肺", "身体前倾向前推，转身握绳拉回", "低重心小步蹬地，背部保持中立"),
 (25, "沙袋弓步走", "sandbag-lunges", "anat_legs", "股四头肌、臀大肌、核心", "向前迈步下蹲，前脚蹬地站起", "沙袋放肩后，膝盖跟脚尖同向"),
 (26, "药球墙球", "wall-ball", "anat_legs", "股四头肌、臀、三角肌、心肺", "下蹲后起身，把球推向墙上目标", "蹲到位再起，接球后顺势下蹲"),
 (27, "地雷架单臂推举", "landmine-press", "anat_upper", "三角肌前束、上胸、三头肌", "沿斜上方推出，控制下放", "核心收紧，不要腰部后仰"),
 (28, "腰带深蹲", "belt-squat", "anat_legs", "股四头肌、臀大肌、内收肌", "垂直下蹲，再站起", "膝盖跟脚尖同向，腰带固定在髋部"),
 (29, "钟摆深蹲", "pendulum-squat", "anat_legs", "股四头肌、臀大肌", "沿弧形轨迹下蹲，再推起", "背部贴垫，膝盖不要内扣"),
 (30, "双杠臂屈伸自重", "bodyweight-dips-station", "anat_upper", "肱三头肌、胸大肌、肩前束", "屈肘下放，再推起", "沉肩不耸肩，下放不过深"),
 (31, "GHD背伸", "ghd-back-extension", "anat_back", "竖脊肌、臀大肌、腿后侧", "髋部折叠下放，再伸髋起身", "背部中立，起身到水平即可"),
 (32, "臀桥", "barbell-glute-bridge", "anat_back", "臀大肌、腿后侧、核心", "髋部向上伸展，顶端夹臀，控制下放", "肋骨收住，顶端不要过度反弓"),
 # 名师计划用到、动作库原来缺的 6 个动作
 (33, "仰卧臂屈伸", "lying-triceps-extension", "anat_upper", "肱三头肌", "上臂固定，屈肘把杠放到额头上方，再伸直", "肘部不要外张，重量宁轻勿重"),
 (34, "单腿硬拉", "single-leg-deadlift", "anat_back", "臀大肌、腿后侧、核心", "髋部向后折叠，后腿与躯干成一直线，再伸髋站起", "骨盆保持水平，背部中立，先徒手练稳"),
 (35, "保加利亚深蹲", "bulgarian-split-squat", "anat_legs", "股四头肌、臀大肌", "后脚搭凳，前腿垂直下蹲，再蹬地站起", "前膝跟脚尖同向，躯干稍前倾"),
 (36, "徒手深蹲", "bodyweight-squat", "anat_legs", "股四头肌、臀大肌、核心", "屈髋屈膝下蹲到大腿接近水平，再站起", "脚跟踩实，膝盖跟脚尖同向"),
 (37, "罗马尼亚硬拉", "romanian-deadlift", "anat_back", "腿后侧、臀大肌、竖脊肌", "膝微屈，髋部后推让杠贴腿下滑，再伸髋站起", "背部中立，杠铃贴腿，下放到膝下即可"),
 (38, "颈前深蹲", "front-squat", "anat_legs", "股四头肌、臀大肌、核心", "杠铃架在肩前，躯干直立下蹲，再站起", "肘部抬高，上背收紧，不要含胸"),
 (39, "哑铃上斜卧推", "incline-dumbbell-press", "anat_upper", "胸大肌上束、三角肌前束、肱三头肌", "沿上胸方向向上推起哑铃，再控制下放至上胸两侧", "沉肩收紧肩胛，小臂保持垂直，不要耸肩或腰部反弓"),
 (40, "单臂绳索下拉", "single-arm-cable-pulldown", "anat_back", "背阔肌下部、大圆肌、肱二头肌", "先沉肩，手肘沿身体侧面向下带动手柄拉至胸侧", "躯干保持稳定不过度侧倾，离心控制慢放充分拉伸背阔肌"),
 (41, "对握高位下拉", "neutral-grip-lat-pulldown", "anat_back", "背阔肌、大圆肌、斜方肌中下部", "掌心相对握把，沉肩带动手肘垂直向下拉至上胸前", "不要用身体大幅后仰借力，顶峰略停顿再控制还原"),
 (42, "单臂器械划船", "single-arm-machine-row", "anat_back", "背阔肌、菱形肌、三角肌后束", "胸贴靠垫，单侧手肘贴近躯干向后拉至肋侧", "躯干贴稳靠垫不旋转，靠肩胛后缩带动手臂，不要耸肩"),
 (43, "开肘坐姿划船", "wide-elbow-seated-row", "anat_back", "上背肌群、菱形肌、三角肌后束", "大臂向外展开约60–80°，横杆拉向胸口上方并挤压肩胛", "核心收紧躯干不前后摇晃，避免手腕过度内扣借力"),
 (44, "绳索弯举", "cable-biceps-curl", "anat_upper", "肱二头肌、肱肌", "大臂固定在身体两侧，屈肘把绳索手柄向上弯举至肩前", "全程大臂夹紧不动，下放时控制离心张力不完全松掉"),
 (45, "Y字侧平举", "y-lateral-raise", "anat_upper", "三角肌中束、前束、下斜方肌", "双臂在肩胛骨平面沿斜前方约45°向斜上方举起呈Y字", "沉肩不耸肩，手肘微屈固定角度，控制下放不甩重"),
 (46, "高脚杯深蹲", "goblet-squat", "anat_legs", "股四头肌、臀大肌、核心", "双手托住哑铃贴于胸前，屈髋屈膝垂直下蹲再站起", "躯干保持挺直不趴腰，膝盖朝脚尖方向打开，脚跟踩实"),
]

def trim(im, thr=238, pad=30):
    g = im.convert("L").point(lambda v: 255 if v < thr else 0)
    box = g.getbbox()
    if not box: return im
    l, t, r, b = box
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))

def contain(im, size):
    s = min(size[0] / im.width, size[1] / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    c = Image.new("RGB", size, "white"); c.paste(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2)); return c

def wrap(d, xy, text, face, fill, maxw, gap=10):
    x, y = xy; line = ""
    for ch in text:
        if d.textlength(line + ch, font=face) <= maxw: line += ch; continue
        d.text((x, y), line, font=face, fill=fill); y += face.size + gap; line = ch
    if line: d.text((x, y), line, font=face, fill=fill)

def build(idx, name, slug, anat, muscles, traj, caution):
    art = trim(Image.open(RAW / f"{slug}.jpg").convert("RGB"))
    art = ImageEnhance.Color(art).enhance(1.15)
    art = contain(art, (1236, 594))
    an = trim(Image.open(RAW / f"{anat}.jpg").convert("RGB"), pad=10)
    an = contain(an, (270, 470))
    base = Image.new("RGB", (W, H), "white")
    base.paste(art, (400, 112)); base.paste(an, (40, 258))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((10, 10, W - 10, H - 10), 12, outline=(213, 221, 226), width=2)
    d.ellipse((30, 26, 82, 78), fill=BLUE); d.text((56, 52), str(idx), font=f(34), fill="white", anchor="mm")
    d.text((106, 24), name, font=f(50), fill=(0, 0, 0))
    d.line((26, 92, W - 26, 92), fill=LINE, width=2)
    d.text((54, 132), "目标肌肉：", font=f(25), fill=BLUE_D)
    wrap(d, (54, 174), muscles, f(27), TEXT, 300, 10)
    d.line((26, 740, W - 26, 740), fill=LINE, width=2)
    cols = [(34, "发力轨迹：", traj), (560, "注意要点：", caution), (1090, "训练建议：", "动作质量优先，重量循序渐进；如有疼痛或不适，先停止训练。")]
    for x, t, body in cols:
        d.text((x, 762), t, font=f(26), fill=BLUE_D); wrap(d, (x, 806), body, f(26), TEXT, 500, 10)
    for x in (540, 1070): d.line((x, 756, x, 920), fill=LINE, width=2)
    base.save(OUT / f"{slug}.png")
    print("ok", slug)

if __name__ == "__main__":
    import sys
    only = set(sys.argv[1:])  # optional: slugs to build (raw files of older cards are not kept in every checkout)
    for c in CARDS:
        if not only or c[2] in only: build(*c)
