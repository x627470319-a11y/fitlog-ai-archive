#!/usr/bin/env python3
from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageEnhance, ImageFont


ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "tmp" / "exercise-media-raw"
OUT_DIR = ROOT / "public" / "exercise-media" / "machines"
def _first_existing(*paths: str) -> Path:
  for p in paths:
    if Path(p).exists():
      return Path(p)
  return Path(paths[0])


FONT_PATH = _first_existing("/System/Library/Fonts/STHeiti Medium.ttc", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc")
NUMBER_FONT_PATH = _first_existing("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", str(FONT_PATH))
CANVAS_SIZE = (1672, 941)
ART_BOX = (372, 112, 1608, 706)
BLUE = (20, 105, 185, 255)
BLUE_DARK = (14, 82, 156, 255)
TEXT = (18, 22, 20, 255)
LINE = (184, 196, 204, 255)


@dataclass(frozen=True)
class ExerciseCard:
  index: int
  name: str
  filename: str
  muscles: str
  trajectory: str
  caution: str


CARDS: list[ExerciseCard] = [
  ExerciseCard(1, "器械胸推", "machine-chest-press.png", "胸大肌、三头肌、肩前束", "向前推起，控制还原", "肩胛后收，背部贴垫，不要耸肩"),
  ExerciseCard(2, "上斜器械胸推", "incline-machine-chest-press.png", "上胸、三头肌、肩前束", "沿斜上方推起，慢速下放", "座椅对准上胸，避免腰部反弓"),
  ExerciseCard(3, "蝴蝶机夹胸", "pec-deck-fly.png", "胸大肌中缝、胸肌内侧", "双臂向胸前合拢，控制打开", "肘部微屈固定，不要身体离垫"),
  ExerciseCard(4, "辅助引体向上", "assisted-pull-up.png", "背阔肌、二头肌、核心", "身体向上拉起，控制下放", "先沉肩再拉，逐步减少辅助重量"),
  ExerciseCard(5, "胸托划船机", "chest-supported-row.png", "中背、背阔肌、肩后束", "肘部向后拉，肩胛夹紧", "胸部贴垫，不要用腰甩动"),
  ExerciseCard(6, "T杠划船机", "t-bar-row-machine.png", "背阔肌、中背、竖脊肌", "把手拉向下胸或腹部", "背部中立，避免圆背借力"),
  ExerciseCard(7, "反向蝴蝶机飞鸟", "reverse-pec-deck.png", "肩后束、上背", "双臂向两侧打开，控制回收", "不耸肩，重量不宜过大"),
  ExerciseCard(8, "器械肩推", "machine-shoulder-press.png", "三角肌、三头肌", "向上推起，控制下放", "背部贴垫，肘部不要过度向后"),
  ExerciseCard(9, "器械侧平举", "machine-lateral-raise.png", "三角肌中束", "上臂向外抬到肩高附近", "不耸肩，不借身体晃动"),
  ExerciseCard(10, "史密斯深蹲", "smith-machine-squat.png", "股四头肌、臀、核心", "垂直下蹲，再站起", "膝盖跟脚尖同向，先设安全限位"),
  ExerciseCard(11, "哈克深蹲", "hack-squat.png", "股四头肌、臀", "沿机器轨道下放和推起", "脚跟踩实，避免膝盖内扣"),
  ExerciseCard(12, "髋外展机", "hip-abduction-machine.png", "臀中肌、臀小肌", "双腿向外打开，控制回收", "顶端停顿，不要身体晃动"),
  ExerciseCard(13, "髋内收机", "hip-adduction-machine.png", "大腿内侧、内收肌", "双腿向内夹合，控制打开", "动作慢，避免拉伸过猛"),
  ExerciseCard(14, "器械臀推", "machine-hip-thrust.png", "臀大肌、腿后侧", "髋部向上伸展，控制下放", "顶端夹臀，不要腰部代偿"),
  ExerciseCard(15, "坐姿小腿提踵", "seated-calf-raise.png", "小腿", "脚跟下放拉伸，踮脚顶起", "全程控制，避免弹震借力"),
  ExerciseCard(16, "牧师凳弯举机", "preacher-curl-machine.png", "肱二头肌、前臂", "弯举到收缩位，慢速下放", "上臂贴垫，手腕保持中立"),
  ExerciseCard(17, "三头臂屈伸机", "triceps-dip-machine.png", "肱三头肌、胸、肩前束", "向下压把手，控制回程", "不耸肩，肘部轨迹稳定"),
  ExerciseCard(18, "辅助双杠臂屈伸", "assisted-dip.png", "肱三头肌、胸、肩前束", "屈肘下放，再推起", "下放不过深，肩不适时停止"),
  ExerciseCard(19, "腹肌卷腹机", "ab-crunch-machine.png", "腹直肌", "腹部发力卷起躯干，慢速还原", "不靠手臂硬拉，腰不舒服就减重"),
  ExerciseCard(20, "罗马椅背伸", "roman-chair-back-extension.png", "竖脊肌、臀、腿后侧", "髋部折叠下放，再伸髋起身", "保持背部中立，不要过度反弓"),
  ExerciseCard(21, "爬楼机", "stair-climber.png", "臀腿、心肺", "稳定踩踏台阶，逐步降速", "不要把身体压在扶手上"),
  ExerciseCard(22, "风阻单车间歇", "air-bike-interval.png", "全身、心肺", "手脚同步冲刺，再低强度恢复", "先热身，冲刺时间不要过长"),
  ExerciseCard(23, "滑雪机", "ski-erg.png", "背、核心、三头、心肺", "手柄向下拉，控制回到头顶", "髋部参与，不要只用手臂拉"),
  ExerciseCard(24, "雪橇推拉", "sled-push-pull.png", "腿、臀、核心、心肺", "身体前倾向前推，转身握绳拉回", "低重心小步蹬地，背部保持中立"),
  ExerciseCard(25, "沙袋弓步走", "sandbag-lunges.png", "股四头肌、臀大肌、核心", "向前迈步下蹲，前脚蹬地站起", "沙袋放肩后，膝盖跟脚尖同向"),
  ExerciseCard(26, "药球墙球", "wall-ball.png", "股四头肌、臀、三角肌、心肺", "下蹲后起身，把球推向墙上目标", "蹲到位再起，接球后顺势下蹲"),
  ExerciseCard(27, "地雷架单臂推举", "landmine-press.png", "三角肌前束、上胸、三头肌", "沿斜上方推出，控制下放", "核心收紧，不要腰部后仰"),
  ExerciseCard(28, "腰带深蹲", "belt-squat.png", "股四头肌、臀大肌、内收肌", "垂直下蹲，再站起", "膝盖跟脚尖同向，腰带固定在髋部"),
  ExerciseCard(29, "钟摆深蹲", "pendulum-squat.png", "股四头肌、臀大肌", "沿弧形轨迹下蹲，再推起", "背部贴垫，膝盖不要内扣"),
  ExerciseCard(30, "双杠臂屈伸自重", "bodyweight-dips-station.png", "肱三头肌、胸大肌、肩前束", "屈肘下放，再推起", "沉肩不耸肩，下放不过深"),
  ExerciseCard(31, "GHD背伸", "ghd-back-extension.png", "竖脊肌、臀大肌、腿后侧", "髋部折叠下放，再伸髋起身", "背部中立，起身到水平即可"),
]


def font(size: int) -> ImageFont.FreeTypeFont:
  return ImageFont.truetype(str(FONT_PATH), size)


def number_font(size: int) -> ImageFont.FreeTypeFont:
  return ImageFont.truetype(str(NUMBER_FONT_PATH), size)


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
  source = image.convert("RGB")
  target_w, target_h = size
  source_w, source_h = source.size
  scale = max(target_w / source_w, target_h / source_h)
  resized = source.resize((round(source_w * scale), round(source_h * scale)), Image.Resampling.LANCZOS)
  left = max(0, (resized.width - target_w) // 2)
  top = max(0, (resized.height - target_h) // 2)
  return resized.crop((left, top, left + target_w, top + target_h))


def contain(image: Image.Image, size: tuple[int, int]) -> Image.Image:
  source = image.convert("RGB")
  target_w, target_h = size
  source_w, source_h = source.size
  scale = min(target_w / source_w, target_h / source_h)
  resized = source.resize((round(source_w * scale), round(source_h * scale)), Image.Resampling.LANCZOS)
  canvas = Image.new("RGB", size, "white")
  canvas.paste(resized, ((target_w - resized.width) // 2, (target_h - resized.height) // 2))
  return canvas


def trim_light_edges(image: Image.Image) -> Image.Image:
  source = image.convert("RGB")
  pixels = source.load()
  width, height = source.size
  xs: list[int] = []
  ys: list[int] = []
  for y in range(0, height, 4):
    for x in range(0, width, 4):
      r, g, b = pixels[x, y]
      # Keep real strokes, skin, equipment, arrows, and darker anatomy details;
      # ignore the very light placeholder block from the raw image.
      if min(r, g, b) < 236:
        xs.append(x)
        ys.append(y)
  if not xs or not ys:
    return source
  pad = 42
  left = max(0, min(xs) - pad)
  top = max(0, min(ys) - pad)
  right = min(width, max(xs) + pad)
  bottom = min(height, max(ys) + pad)
  return source.crop((left, top, right, bottom))


def remove_bottom_right_anatomy(image: Image.Image) -> Image.Image:
  source = image.convert("RGB")
  width, height = source.size
  draw = ImageDraw.Draw(source)
  draw.rectangle((int(width * 0.82), int(height * 0.66), width, height), fill="white")
  return source


def extract_anatomy(image: Image.Image) -> Image.Image | None:
  source = image.convert("RGB")
  width, height = source.size
  crop = source.crop((int(width * 0.895), int(height * 0.69), width, height))
  trimmed = trim_light_edges(crop)
  if trimmed.width < 80 or trimmed.height < 80:
    return None
  return contain(trimmed, (168, 168))


def tune_raw_art(image: Image.Image) -> Image.Image:
  # Keep the generated structure, but make the body color closer to the warmer
  # semi-realistic reference cards the exercise library already uses.
  tuned = ImageEnhance.Color(image).enhance(1.44)
  tuned = ImageEnhance.Contrast(tuned).enhance(1.16)
  tuned = ImageEnhance.Sharpness(tuned).enhance(1.16)
  return tuned


def draw_wrapped(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str, face: ImageFont.FreeTypeFont, fill: str, max_width: int, line_gap: int = 8) -> None:
  x, y = xy
  line = ""
  for char in text:
    trial = line + char
    if draw.textlength(trial, font=face) <= max_width:
      line = trial
      continue
    draw.text((x, y), line, font=face, fill=fill)
    y += face.size + line_gap
    line = char
  if line:
    draw.text((x, y), line, font=face, fill=fill)


def rounded(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], radius: int, fill: tuple[int, int, int, int], outline: tuple[int, int, int, int] | None = None, width: int = 1) -> None:
  draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def build_card(card: ExerciseCard, raw_path: Path, out_path: Path) -> None:
  raw_source = Image.open(raw_path)
  anatomy = extract_anatomy(raw_source)
  trimmed = trim_light_edges(remove_bottom_right_anatomy(raw_source))
  raw = tune_raw_art(contain(trimmed, (ART_BOX[2] - ART_BOX[0], ART_BOX[3] - ART_BOX[1]))).convert("RGBA")
  base = Image.new("RGBA", CANVAS_SIZE, "white")
  base.paste(raw, ART_BOX[:2])
  overlay = Image.new("RGBA", CANVAS_SIZE, (0, 0, 0, 0))
  draw = ImageDraw.Draw(overlay)

  rounded(draw, (10, 10, 1662, 931), 12, (255, 255, 255, 64), (213, 221, 226, 230), 2)
  draw.ellipse((30, 26, 82, 78), fill=BLUE)
  draw.text((56, 52), str(card.index), font=number_font(34), fill="white", anchor="mm")
  draw.text((106, 24), card.name, font=font(50), fill=(0, 0, 0, 255))
  draw.line((26, 92, 1646, 92), fill=LINE, width=2)

  rounded(draw, (28, 112, 356, 390), 10, (255, 255, 255, 214), None)
  draw.text((54, 132), "目标肌肉：", font=font(25), fill=BLUE_DARK)
  draw_wrapped(draw, (54, 174), card.muscles, font(27), TEXT, 260, 10)
  if anatomy:
    anatomy = tune_raw_art(anatomy).convert("RGBA")
    base.paste(anatomy, (76, 302), anatomy if anatomy.mode == "RGBA" else None)
  draw.line((26, 720, 1646, 720), fill=LINE, width=2)

  draw.text((42, 752), "发力轨迹：", font=font(27), fill=BLUE_DARK)
  draw_wrapped(draw, (42, 792), card.trajectory, font(26), TEXT, 420, 8)
  draw.line((506, 742, 506, 886), fill=LINE, width=1)
  draw.text((540, 752), "注意要点：", font=font(27), fill=BLUE_DARK)
  draw_wrapped(draw, (540, 792), card.caution, font(26), TEXT, 460, 8)
  draw.line((1040, 742, 1040, 886), fill=LINE, width=1)
  draw.text((1074, 752), "训练建议：", font=font(27), fill=BLUE_DARK)
  draw_wrapped(draw, (1074, 792), "动作质量优先，重量循序渐进；如有疼痛或不适，先停止训练。", font(25), TEXT, 500, 8)

  final = Image.alpha_composite(base, overlay).convert("RGB")
  out_path.parent.mkdir(parents=True, exist_ok=True)
  final.save(out_path, quality=94)


def selected_cards(names: Iterable[str] | None) -> list[ExerciseCard]:
  if not names:
    return CARDS
  selected = set(names)
  return [card for card in CARDS if card.name in selected or card.filename in selected]


def main() -> None:
  parser = argparse.ArgumentParser()
  parser.add_argument("--only", nargs="*", help="Limit to exercise names or filenames.")
  args = parser.parse_args()

  missing: list[str] = []
  for card in selected_cards(args.only):
    raw_path = RAW_DIR / card.filename
    if not raw_path.exists():
      missing.append(card.filename)
      continue
    build_card(card, raw_path, OUT_DIR / card.filename)

  if missing:
    print("Missing raw files:")
    for filename in missing:
      print(f"- {RAW_DIR / filename}")
    raise SystemExit(1)


if __name__ == "__main__":
  main()
