"""Replace emoji used as icons with Lucide icons via <Icon as={...} /> (JSX text) or drop them (string literals)."""
import re, glob, os
M = {'⏱':'Timer','🎯':'Target','🧍':'PersonStanding','🔄':'RefreshCw','👆':'Pointer','👇':'ArrowDown','🎬':'Clapperboard','🔥':'Flame',
     '⛶':'Maximize2','🏢':'Building2','📍':'MapPin','💡':'Lightbulb','⏳':'Hourglass','▶':'Play','🔔':'Bell','✨':'Sparkles','⚙':'Settings',
     '❓':'CircleHelp','👋':'Hand','👤':'User','🧬':'Box','⏰':'AlarmClock','🥗':'Salad','📅':'CalendarDays','🔊':'Volume2','📱':None,
     '⭐':'Star','➕':'Plus','📖':'BookOpen','🏆':'Trophy','✅':None}
EMO = re.compile('(' + '|'.join(map(re.escape, M)) + ')\ufe0f? ?')
for f in glob.glob('src/**/*.tsx', recursive=True):
    s0 = open(f).read(); used = set(); out = []
    for line in s0.split('\n'):
        res = ''; i = 0
        for m in EMO.finditer(line):
            pre = line[:m.start()]
            in_str = (pre.count('"') % 2 == 1) or (pre.count('`') % 2 == 1) or (pre.count("'") % 2 == 1)
            name = M[m.group(1)]
            if in_str or name is None: rep = ''
            else: rep = '<Icon as={%s} /> ' % name; used.add(name)
            res += line[i:m.start()] + rep; i = m.end()
        out.append(res + line[i:])
    s = '\n'.join(out)
    if s == s0: continue
    if used:
        imp = 'import { Icon } from "@/components/ui/Icon";\nimport { %s as _unused_ } from "lucide-react";\n'
        names = sorted(used)
        alias = ', '.join('%s as Lu%s' % (n, n) for n in names)
        for n in names: s = s.replace('as={%s}' % n, 'as={Lu%s}' % n)
        hdr = 'import { Icon } from "@/components/ui/Icon";\nimport { %s } from "lucide-react";\n' % alias
        # insert after "use client" directive if present
        mm = re.match(r'(\s*["\']use client["\'];?\n)', s)
        s = (mm.group(1) + hdr + s[mm.end():]) if mm else hdr + s
    open(f, 'w').write(s); print(f, sorted(used))
