"""QA2 #5: build WebP twins (+ size manifest) for public/exercise-media/**/*.png and .gif.
Run after adding/replacing exercise cards, then bump EXERCISE_MEDIA_VERSION in src/components/ExerciseMedia.tsx."""
from PIL import Image
import glob, json, os

manifest = {}
for f in sorted(glob.glob("public/exercise-media/**/*.png", recursive=True)):
    im = Image.open(f)
    if im.mode in ("P", "LA"):
        im = im.convert("RGBA")
    if im.width > 1000:
        im = im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS)
    im.save(f[:-4] + ".webp", "WEBP", quality=80, method=6)
    manifest[f[len("public"):]] = [im.width, im.height]
for f in sorted(glob.glob("public/exercise-media/**/*.gif", recursive=True)):
    im = Image.open(f)
    manifest[f[len("public"):]] = [im.width, im.height]
json.dump(manifest, open("src/lib/shared/exerciseMediaSizes.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(manifest), "files")
