"""Build theme-tinted calendar masks from the bundled Icons8 iOS Filled originals."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "public" / "training-icons"
OUTPUT = ROOT / "muscle-focus"
# Interior cutouts on these originals depict the muscle being trained.
MUSCLES = ("chest", "back-muscles", "shoulders", "prelum", "biceps", "forearm")


def focus_mask(name):
    alpha = Image.open(ROOT / "ios-filled" / f"{name}.png").convert("RGBA").getchannel("A")
    # Pad the canvas so exterior gaps that touch different edges stay connected.
    solid = ImageOps.expand(alpha.point(lambda value: 255 if value >= 128 else 0), border=1)
    ImageDraw.floodfill(solid, (0, 0), 255)
    holes = ImageOps.invert(solid).crop((1, 1, alpha.width + 1, alpha.height + 1))
    # Recover the original antialiased muscle edge, then leave a narrow transparent
    # seam so the muscle and surrounding limb remain distinct even with one ink.
    muscle = ImageChops.multiply(holes.filter(ImageFilter.MaxFilter(3)), ImageOps.invert(alpha))
    context = ImageChops.subtract(alpha, muscle.filter(ImageFilter.MaxFilter(7)))
    ink = ImageChops.lighter(context.point(lambda value: round(value * .48)), muscle)
    result = Image.new("RGBA", alpha.size, (0, 0, 0, 0))
    result.putalpha(ink)
    result.save(OUTPUT / f"{name}.png", optimize=True)


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    for muscle_name in MUSCLES:
        focus_mask(muscle_name)
