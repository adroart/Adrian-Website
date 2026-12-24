"""
The gemstone of the making page (public/v2/making/gem.webp): one clear cut stone seen from above, shaded facet by
facet with a contact shadow and a glint, so it reads as crystal at the small size it is shown (Adrian, 23 December
2026: "more like crystal or gemstones, not like cartoon board game"). A stand-in until a real stone is photographed.

  python3 scripts/v2/making/build-gem.py public/v2/making/gem.webp
"""
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S=1024; C=S/2; R=350
rng=np.random.default_rng(11)
def pt(r,deg): a=math.radians(deg-90); return (C+math.cos(a)*r*R, C+math.sin(a)*r*R)
L=np.array([-0.5,-0.62,0.6]); L/=np.linalg.norm(L)
def shade(deg,tilt,jit=0.22):
    a=math.radians(deg-90); t=math.radians(tilt)
    n=np.array([math.cos(a)*math.sin(t),math.sin(a)*math.sin(t),math.cos(t)])
    d=max(0.0,float(n@L))
    b=0.16+0.95*d**2.2+rng.normal(0,jit)
    if rng.random()<0.16: b=1.15
    if rng.random()<0.14: b=0.34
    return min(1.2,max(0.34,b))
def col(b):
    tint=np.array([[226,238,248],[236,244,250],[250,246,236],[232,236,250],[240,250,248]][int(rng.integers(0,5))],float)
    return tuple(int(min(255,v*b)) for v in tint)
gem=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(gem)
T,ST=0.5,0.73
for k in range(8):
    a0=45*k; mid=a0+22.5
    # upper girdle facets, two a side
    d.polygon([pt(ST,a0),pt(1,a0),pt(1,mid)],fill=col(shade(a0+11,50)))
    d.polygon([pt(ST,a0+45),pt(1,a0+45),pt(1,mid)],fill=col(shade(a0+34,50)))
    # bezel (kite)
    d.polygon([pt(T,mid),pt(ST,a0),pt(1,mid),pt(ST,a0+45)],fill=col(shade(mid,36)))
    # star
    d.polygon([pt(T,mid-45),pt(ST,a0),pt(T,mid)],fill=col(shade(a0,20)))
# round the girdle: 16 points at radius 1 make a hexadecagon; mask to a circle
# table: the pavilion seen through it, sixteen wedges with arrow tips, a dark culet
for k in range(16):
    a=22.5*k
    b=0.95 if k%2==0 else 0.5
    b=min(1.15,max(0.36,b+rng.normal(0,0.18)))
    d.polygon([(C,C),pt(T*0.98,a-11.25),pt(T*0.98,a+11.25)],fill=col(b))
for k in range(8):
    a=45*k+22.5
    d.polygon([pt(0.12,a),pt(0.34,a-9),pt(0.44,a),pt(0.34,a+9)],fill=col(0.42 if k%2 else 1.1))
d.ellipse([C-R*0.05,C-R*0.05,C+R*0.05,C+R*0.05],fill=(120,134,150,255))
# facet edges, faint and light
e=ImageDraw.Draw(gem)
for k in range(8):
    a0=45*k; mid=a0+22.5
    for p,q in ((pt(T,mid),pt(ST,a0)),(pt(T,mid),pt(ST,a0+45)),(pt(ST,a0),pt(1,a0)),(pt(ST,a0),pt(1,mid)),(pt(ST,a0+45),pt(1,mid)),(pt(T,mid),pt(T,mid+45))):
        e.line([p,q],fill=(255,255,255,70),width=3)
mask=Image.new('L',(S,S),0); ImageDraw.Draw(mask).ellipse([C-R*0.99,C-R*0.99,C+R*0.99,C+R*0.99],fill=255)
gem.putalpha(mask.filter(ImageFilter.GaussianBlur(2)))
gem=gem.filter(ImageFilter.GaussianBlur(2.2))
# a little of the wood shows through the stone
a=np.asarray(gem).astype(np.float32); a[...,3]*=0.84; gem=Image.fromarray(a.astype(np.uint8),'RGBA')
out=Image.new('RGBA',(S,S),(0,0,0,0))
sh=Image.new('L',(S,S),0); ImageDraw.Draw(sh).ellipse([C-R*1.04+26,C-R*1.04+40,C+R*1.04+26,C+R*1.04+40],fill=170)
sh=sh.filter(ImageFilter.GaussianBlur(34)); out=Image.composite(Image.new('RGBA',(S,S),(18,10,4,255)),out,sh)
# light thrown onto the wood on the far side
ca=Image.new('L',(S,S),0); ImageDraw.Draw(ca).ellipse([C+R*0.35,C+R*0.45,C+R*1.15,C+R*1.2],fill=120)
ca=ca.filter(ImageFilter.GaussianBlur(40)); out=Image.alpha_composite(out,Image.merge('RGBA',(*Image.new('RGB',(S,S),(255,244,222)).split(),ca)))
out=Image.alpha_composite(out,gem)
# rim light and the glint
rim=Image.new('L',(S,S),0); rd=ImageDraw.Draw(rim); rd.arc([C-R,C-R,C+R,C+R],190,290,fill=255,width=10)
rim=rim.filter(ImageFilter.GaussianBlur(5)); out=Image.alpha_composite(out,Image.merge('RGBA',(*Image.new('RGB',(S,S),(255,255,255)).split(),rim)))
gl=Image.new('L',(S,S),0); gd=ImageDraw.Draw(gl); gx,gy=C-R*0.3,C-R*0.34
gd.ellipse([gx-34,gy-34,gx+34,gy+34],fill=255); gd.line([gx-150,gy,gx+150,gy],fill=200,width=5); gd.line([gx,gy-150,gx,gy+150],fill=200,width=5)
gl=gl.filter(ImageFilter.GaussianBlur(9)); out=Image.alpha_composite(out,Image.merge('RGBA',(*Image.new('RGB',(S,S),(255,255,255)).split(),gl)))
out.resize((256,256),Image.LANCZOS).save(sys.argv[1],quality=92,method=6)
