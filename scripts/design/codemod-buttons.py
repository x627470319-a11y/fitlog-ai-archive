"""Snap button-like heights to the 3 button sizes and lucide icon sizes to 14/16/20/24 (DESIGN-SPEC.md)."""
import re, glob
BTN = re.compile(r'(btn|button|chip|pill|tab|toggle|cta|seg|stepper|action|\bbutton\b)', re.I)
RULE = re.compile(r'([^{}]+)\{([^{}]*)\}')
H = re.compile(r'(?<![-\w])((?:min-)?height\s*:\s*)(\d+(?:\.\d+)?)px')
def snap(px):
    px = float(px)
    if px < 30: return None
    if px <= 38: return 'var(--btn-sm)'
    if px <= 48: return 'var(--btn-md)'
    if px <= 60: return 'var(--btn-lg)'
    return None
sm_selectors = []
for f in glob.glob('src/**/*.css', recursive=True):
    if f.endswith(('design-system.css', 'theme.css')): continue
    s0 = open(f).read()
    def rule(m):
        sel, body = m.group(1), m.group(2)
        if not BTN.search(sel) or sel.strip().startswith('@') or '::' in sel: return m.group(0)
        def h(mm):
            r = snap(mm.group(2))
            if r == 'var(--btn-sm)': sm_selectors.append(sel.strip())
            return mm.group(1) + r if r else mm.group(0)
        return sel + '{' + H.sub(h, body) + '}'
    s = RULE.sub(rule, s0)
    if s != s0: open(f, 'w').write(s); print('css', f)
SZ = re.compile(r'(<(?:Lu)?[A-Z]\w*\b[^<>]*?\bsize=\{)(\d+)(\})')
def isnap(n):
    n = int(n); return min((14, 16, 20, 24), key=lambda x: (abs(x - n), x))
for f in glob.glob('src/**/*.tsx', recursive=True):
    s0 = open(f).read()
    if 'lucide-react' not in s0: continue
    s = SZ.sub(lambda m: m.group(1) + str(isnap(m.group(2)) if int(m.group(2)) <= 28 else m.group(2)) + m.group(3), s0)
    if s != s0: open(f, 'w').write(s); print('tsx', f)
open('scripts/design/sm-selectors.txt', 'w').write('\n'.join(sorted(set(sm_selectors))))
print('sm selectors', len(set(sm_selectors)))
