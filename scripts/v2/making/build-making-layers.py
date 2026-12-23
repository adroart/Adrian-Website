"""
The flat layer pictures of the making page (data/v2/making.ts MAKING_LAYERS).

  python3 scripts/v2/making/build-making-layers.py <out dir> <outline dir>

<outline dir> holds hi1/solo.webp to hi6/solo.webp: each sheet alone, straight
on, baked from the layer model (never the cut file):
  bake-layer-frames.ts <model> --key SIG-105-layers --out <outline dir>/hiN --width 1440 --height 1080
    --solo N --solo-spread 0 --no-skins --theme '{"shadows":false,"dim":0,"forward":0}'
Writes bare-N (pale wood with a burned laser edge), painted-N (the piece's own
photograph cut to that sheet; where a sheet above covers it, its own middle
tone over wood), blank (the whole board the laser starts from) and piece (the
photograph's cut-out at full size). Needs numpy and Pillow.
"""
import numpy as np
from PIL import Image, ImageFilter, ImageChops
import sys
out=sys.argv[1]
outlines=sys.argv[2] if len(sys.argv)>2 else '/tmp/bake'
W,H=1440,1080
small=Image.open('public/v2/cutouts/SIG-105.webp').convert('RGBA')
jpg=Image.open('todo/plans/rebuild/revamp-art/SIG-105.jpg').convert('RGB').crop((148,62,148+small.width*2,62+small.height*2))
a2=small.getchannel('A').resize(jpg.size,Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8)).point(lambda v:0 if v<96 else 255 if v>160 else int((v-96)*4))
cut=jpg.convert('RGBA'); cut.putalpha(a2)
cb=small.getchannel('A').point(lambda v:255 if v>127 else 0).getbbox()
cut=cut.crop((cb[0]*2,cb[1]*2,cb[2]*2,cb[3]*2))
alphas=[Image.open(f'{outlines}/hi{n}/solo.webp').convert('RGBA').getchannel('A') for n in range(1,7)]
union=alphas[0]
for a in alphas[1:]: union=ImageChops.lighter(union,a)
bb=union.point(lambda v:255 if v>127 else 0).getbbox()
print('cut',cut.size,'stack bbox',bb)
photo=Image.new('RGBA',(W,H),(0,0,0,0))
photo.paste(cut.resize((bb[2]-bb[0],bb[3]-bb[1]),Image.LANCZOS),(bb[0],bb[1]))
cut.save(f'{out}/piece.webp',quality=90,method=6)
rgb=np.asarray(photo.convert('RGB')).astype(np.float32)
# Raw wood: pale birch with fine straight grain and a few soft figure lines.
rng=np.random.default_rng(7)
fine=rng.normal(0,1,(H,W//96+2))
fine=np.asarray(Image.fromarray(((fine-fine.min())/(np.ptp(fine))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255-0.5
rows=rng.normal(0,1,(H//5+2,1)); rows=np.asarray(Image.fromarray(((rows-rows.min())/np.ptp(rows)*255).astype(np.uint8)).resize((1,H),Image.BICUBIC)).astype(np.float32)/255-0.5
yy,xx=np.mgrid[0:H,0:W]
figure=np.sin((yy+29*np.sin(xx/272.0)+14*np.sin(xx/98.0+1.3))/12.0)*0.5
grain=(fine*0.10+rows*0.06+figure*0.035)
speck=rng.normal(0,0.012,(H,W))
def wood(shade):
    c=np.array([222,196,154],np.float32)*shade
    t=(1+grain+speck)[...,None]
    w=np.clip(c*t,0,255)
    # warmer in the dark of the grain
    w[...,2]*= (1-0.06*np.clip(-grain*6,0,1))
    return w
for n,a in enumerate(alphas,1):
    A=np.asarray(a).astype(np.float32)/255
    solid=a.point(lambda v:255 if v>127 else 0)
    # the charred laser edge: a thin dark rim just inside every cut
    inner=np.asarray(solid.filter(ImageFilter.MinFilter(5))).astype(np.float32)/255
    inner2=np.asarray(solid.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1.9))).astype(np.float32)/255
    rim=np.clip((np.asarray(solid).astype(np.float32)/255-inner),0,1)
    soft=np.clip(1-inner2,0,1)*(np.asarray(solid).astype(np.float32)/255)
    w=wood(0.86+0.028*n)
    w=w*(1-0.28*soft[...,None])
    w=w*(1-rim[...,None])+np.array([74,46,26],np.float32)*rim[...,None]
    Image.fromarray(np.dstack([w,A*255]).astype(np.uint8),'RGBA').save(f'{out}/bare-{n}.webp',quality=86,method=6)
    p=rgb.copy()
    pa=A*(np.asarray(photo.getchannel('A')).astype(np.float32)/255>0.5)
    # Where a sheet above covers this one, the photograph shows that other sheet: there this sheet carries its own
    # colour (the middle tone of what the photograph does show of it), over the wood, so it reads true when the stack parts.
    upper=np.zeros((H,W),np.float32)
    for b in alphas[n:]: upper=np.maximum(upper,np.asarray(b).astype(np.float32)/255)
    upper=np.asarray(Image.fromarray((upper*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32)/255
    vis=(A>0.5)&(upper<0.05)&(pa>0.5)
    if True:
        tone=np.median(rgb[vis],axis=0) if vis.sum()>500 else np.percentile(rgb[(A>0.5)&(pa>0.5)],30,axis=0)
        fill=tone[None,None,:]*(1+grain*0.9+speck)[...,None]*0.93
        fill=fill*(1-0.22*soft[...,None]); fill=fill*(1-rim[...,None])+np.array([60,38,22],np.float32)*rim[...,None]
        p=p*(1-upper[...,None])+np.clip(fill,0,255)*upper[...,None]
        pa=A
    # where the render has wood but the photograph has none (a hair of misfit at the rim), keep the render's layer hidden
    Image.fromarray(np.dstack([p,pa*255]).astype(np.uint8),'RGBA').save(f'{out}/painted-{n}.webp',quality=88,method=6)
# whole blank for the cutting: wood over the full outline, no openings
A=np.asarray(alphas[0]).astype(np.float32)/255
Image.fromarray(np.dstack([wood(0.86+0.028*6),A*255]).astype(np.uint8),'RGBA').save(f'{out}/blank.webp',quality=86,method=6)
# The painting (Adrian, 23 December 2026: "you don't see these hard lines with the painting, you just see slight
# different color changes ... there's gaps in different places"): the photograph itself in the bare wood colour, the
# photograph itself in the same frame, and one soft mask per sheet. Colour arrives through the masks, so both pictures
# are the same photograph and nothing can gap or misfit.
pa=np.asarray(photo.getchannel('A')).astype(np.float32)/255
lum=(rgb*np.array([0.299,0.587,0.114],np.float32)).sum(-1)
inside=pa>0.5
lo,hi=np.percentile(lum[inside],[2,98])
t=np.clip((lum-lo)/(hi-lo),0,1)
shade=(0.42+0.66*t)[...,None]
bare=np.clip(np.array([224,198,158],np.float32)*shade*(1+grain*0.5)[...,None],0,255)
Image.fromarray(np.dstack([bare,pa*255]).astype(np.uint8),'RGBA').save(f'{out}/wood.webp',quality=88,method=6)
photo.save(f'{out}/photo.webp',quality=90,method=6)
for n,a in enumerate(alphas,1):
    m=a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(14)).resize((W//2,H//2),Image.LANCZOS)
    Image.merge('RGBA',(m,m,m,m)).save(f'{out}/mask-{n}.webp',quality=80,method=6)
