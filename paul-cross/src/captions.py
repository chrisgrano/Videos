import json, re
T = json.load(open('src/timing.json')); S = json.load(open('script.json'))
fix = {'/hɪsˈtɔːreɪsaɪ/': 'historēsai', '/ˈluːdəmɑːn/': 'Lüdemann', 'MONTHS': 'months'}
def ts(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
out, n = [], 1
for sc in S:
    txt = re.sub(r'\[[^\]]+\]\s*', '', sc['text'])
    for a, b in fix.items(): txt = txt.replace(a, b)
    # split into caption chunks at sentence ends, then cap length
    parts = re.split(r'(?<=[.?!:…"])\s+', txt)
    chunks = []
    for p in parts:
        words = p.split()
        while words:
            line = []
            while words and len(' '.join(line + [words[0]])) <= 84: line.append(words.pop(0))
            chunks.append(' '.join(line))
    st, dur = T[sc['id']]['start'], T[sc['id']]['dur']
    tot = sum(len(c) + 8 for c in chunks); t = st + 0.1
    for c in chunks:
        d = (dur - 0.3) * (len(c) + 8) / tot
        if len(c) > 42:
            w = c.split(); best = min(range(1, len(w)), key=lambda i: abs(len(' '.join(w[:i])) - len(c) / 2)); c = ' '.join(w[:best]) + '\n' + ' '.join(w[best:])
        out.append(f"{n}\n{ts(t)} --> {ts(t + d - 0.05)}\n{c}\n"); n += 1; t += d
open('the-road-back-to-the-cross.srt', 'w').write('\n'.join(out))
print(n - 1, 'captions')
