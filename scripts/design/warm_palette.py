"""nov3: map cool slate/blue-grey literals onto the warm 燃记 theme tokens (DESIGN-SPEC palette).
Background-ish props get surface/block tokens, text-ish props get text/muted, borders get --line.
theme.css (user palettes) and the 3D scene looks are excluded."""
import re,sys,glob,colorsys
FILES=[f for f in glob.glob('src/**/*.css',recursive=True) if not f.endswith('theme.css')]+['src/components/WorkoutReminder.tsx','src/app/page.tsx','src/app/training/page.tsx','src/components/ExerciseMedia.tsx','src/components/CoachVideoPlayer.tsx','src/features/gym/GymPrototype.tsx','src/features/gym/MinimalGymView.tsx']
def cool(r,g,b):
    h,l,s=colorsys.rgb_to_hls(r/255,g/255,b/255)
    return (b>r+6 and s<0.6) or (0.5<h<0.72 and s>=0.3)  # cool grey or blue
def tok(r,g,b,a,prop):
    l=colorsys.rgb_to_hls(r/255,g/255,b/255)[1]
    if a is not None and a<1:
        base='35, 26, 20' if l<0.5 else '255, 244, 234'
        return f'rgba({base}, {a})'
    bg=bool(re.search(r'background|fill|stop|shadow',prop)); bd='border' in prop or 'outline' in prop or 'stroke' in prop
    if l<0.3: return 'var(--block)' if bg else 'var(--text)'
    if l<0.72: return 'var(--muted)' if not bg else 'color-mix(in srgb, var(--block) 70%, var(--muted))'
    if l<0.9: return 'var(--line)'
    return 'var(--surface)'
HEX=re.compile(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b'); RGB=re.compile(r'rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)')
n=0
for f in FILES:
    s=open(f).read(); out=[]
    # split into declarations "prop: value" (css) or "prop: "value"" (tsx)
    def rep_decl(m):
        global n
        prop=m.group(1).lower(); val=m.group(2)
        def hx(mm):
            global n
            h=mm.group(1); h=''.join(c*2 for c in h) if len(h)==3 else h
            r,g,b=int(h[0:2],16),int(h[2:4],16),int(h[4:6],16)
            if not cool(r,g,b): return mm.group(0)
            n+=1; return tok(r,g,b,None,prop)
        def rg(mm):
            global n
            r,g,b=int(mm.group(1)),int(mm.group(2)),int(mm.group(3)); a=float(mm.group(4)) if mm.group(4) else None
            if not cool(r,g,b): return mm.group(0)
            n+=1; return tok(r,g,b,a,prop)
        v=RGB.sub(rg,HEX.sub(hx,val))
        return m.group(0).replace(val,v)
    s2=re.sub(r'([a-zA-Z-]+)\s*:\s*("[^"\n]*"|[^;{}\n]+)',rep_decl,s) if f.endswith('.css') else re.sub(r'(background|color|border|borderColor|boxShadow|outline)\s*:\s*("[^"\n]*")',rep_decl,s)
    if s2!=s: open(f,'w').write(s2); print(f)
print('replaced',n)
