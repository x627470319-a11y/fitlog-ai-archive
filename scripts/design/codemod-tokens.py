"""One-shot codemod (2026-11-02, DESIGN-SPEC.md): snap every literal font-size to the type-scale tokens,
cap font-weight at 700, and remap mint/green colours in gym CSS onto the brand-orange / warm-neutral ramp.
Re-runnable (idempotent). Tokens live in src/app/design-system.css."""
import re, glob, colorsys, sys
ROOT = 'src'
# px -> token. Smallest allowed is 12 (cap).
def tok(px):
    px = float(px)
    if px <= 12.4: return 'var(--fs-cap)'
    if px <= 14.0: return 'var(--fs-sub)'
    if px <= 15.4: return 'var(--fs-body)'
    if px <= 16.4: return 'var(--fs-h3)'
    if px <= 17.4: return 'var(--fs-num)'
    if px <= 19.0: return 'var(--fs-h2)'
    if px <= 23.0: return 'var(--fs-h1)'
    return 'var(--fs-display)'
FS = re.compile(r'(font-size\s*:\s*)(\d+(?:\.\d+)?)px')
FW = re.compile(r'(font-weight\s*:\s*)(800|900)\b')
def hex2rgb(h):
    h = h.lstrip('#'); h = ''.join(c*2 for c in h) if len(h) == 3 else h
    return [int(h[i:i+2], 16) for i in (0, 2, 4)]
def remap(r, g, b):
    H, L, S = colorsys.rgb_to_hls(r/255, g/255, b/255)
    if not (95 <= H*360 <= 185 and S > 0.12 and 0.08 < L): return None
    if S < 0.3: nh, ns = 30/360, min(S, 0.14)   # greyish green -> warm neutral
    else: nh, ns = 23/360, min(1, S*1.05)        # saturated green -> brand orange ramp
    rr, gg, bb = colorsys.hls_to_rgb(nh, L, ns)
    return [round(rr*255), round(gg*255), round(bb*255)]
HEX = re.compile(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGB = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)')
def fix_colors(s):
    def h(m):
        n = remap(*hex2rgb(m.group(0)))
        return m.group(0) if n is None else '#%02x%02x%02x' % tuple(n)
    def r(m):
        n = remap(*map(int, m.groups()))
        return m.group(0) if n is None else m.group(0).split('(')[0] + '(%d, %d, %d' % tuple(n)
    return RGB.sub(r, HEX.sub(h, s))
changed = 0
for f in glob.glob(ROOT + '/**/*.css', recursive=True):
    if f.endswith(('design-system.css', 'theme.css')): continue
    s0 = open(f).read(); s = FS.sub(lambda m: m.group(1) + tok(m.group(2)), s0); s = FW.sub(r'\g<1>700', s)
    if '/gym/' in f or f.endswith(('mobile.css', 'globals.css', 'skin.css')): s = fix_colors(s)
    if s != s0: open(f, 'w').write(s); changed += 1; print('css', f)
# inline styles in TSX: fontSize: 12 / fontSize: "12px" / fontWeight: 800|900
TS = re.compile(r'fontSize:\s*"?(\d+(?:\.\d+)?)(?:px)?"?(?=[,\s}])')
TW = re.compile(r'fontWeight:\s*"?(800|900)"?')
for f in glob.glob(ROOT + '/**/*.tsx', recursive=True):
    s0 = open(f).read(); s = TS.sub(lambda m: 'fontSize: "' + tok(m.group(1)) + '"', s0); s = TW.sub('fontWeight: 700', s)
    if s != s0: open(f, 'w').write(s); changed += 1; print('tsx', f)
print('files changed', changed)
