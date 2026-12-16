# Reads the colour families of each work photograph in todo/plans/rebuild/revamp-art.
# Run: python3 scripts/v2/work-colours.py todo/plans/rebuild/revamp-art > /tmp/c.json
# then npx tsx scripts/v2/build-work-colours.ts /tmp/c.json, which writes data/v2/workColours.ts.
import sys, json, os, colorsys
from PIL import Image
d = sys.argv[1]
out = {}
for f in sorted(os.listdir(d)):
    if not f.lower().endswith(('.jpg','.jpeg','.png')) or f.startswith('hero'): continue
    im = Image.open(os.path.join(d,f)).convert('RGB'); im.thumbnail((90,90))
    w,h = im.size; px = im.load()
    fam = {}; wood = 0; n = 0
    for y in range(int(h*.1), int(h*.9)):
        for x in range(int(w*.1), int(w*.9)):
            r,g,b = px[x,y]
            hh,l,s = colorsys.rgb_to_hls(r/255,g/255,b/255)
            if l>0.88 or l<0.1 or s<0.2: continue
            n += 1
            deg = hh*360
            if 12<=deg<48 and s<0.62 and l<0.62: wood += 1; continue
            if deg<12 or deg>=335: k='red'
            elif deg<70: k='gold'
            elif deg<170: k='green'
            elif deg<255: k='blue'
            else: k='violet'
            fam[k] = fam.get(k,0) + 1
    col = sum(fam.values())
    if n == 0: out[f.rsplit('.',1)[0]] = []; continue
    picks = [k for k,v in sorted(fam.items(), key=lambda kv:-kv[1]) if v/n >= 0.12][:3]
    if wood/n >= 0.45 and col/n < 0.35: picks = ['natural'] + [p for p in picks if p != 'gold'][:1]
    out[f.rsplit('.',1)[0]] = picks
json.dump(out, sys.stdout)
