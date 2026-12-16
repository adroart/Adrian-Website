"""Hangs the real Creation Unfolding photograph, cut from its white ground, about 4.4 m wide on a rendered lobby wall,
with the room's own light and a cast shadow. The piece is never generated, only the empty room is.
Run from the repo root; writes /tmp/lobby-commission-<name>.jpg. Wall measures are in
todo/plans/rebuild/mockups/lobby-commission/notes.md."""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageChops
import sys
src=Image.open('todo/plans/rebuild/revamp-art/SIG-105.jpg').convert('RGB')
W,H=src.size
# alpha: flood fill white from the borders
a=np.asarray(src).astype(np.int16)
near=(a.min(axis=2)>236)
from collections import deque
mask=np.zeros((H,W),bool)
im=Image.fromarray((near*255).astype(np.uint8))
seed=Image.new('L',(W+2,H+2),255); seed.paste(im,(1,1))
ImageDraw.floodfill(seed,(0,0),128)
bg=np.asarray(seed)[1:-1,1:-1]==128
alpha=Image.fromarray(((~bg)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
piece=src.copy(); piece.putalpha(alpha)
bbox=alpha.getbbox(); piece=piece.crop(bbox)
print('piece',piece.size)
def place(room_path,out,evening=False,width_cm=440,pxcm=(2294-114)/900,cx=1204,cy=800):
    room=Image.open(room_path).convert('RGB')
    w=int(width_cm*pxcm); h=int(w*piece.height/piece.width)
    p=piece.resize((w,h),Image.LANCZOS)
    x=cx-w//2; y=cy-h//2
    pa=p.split()[3]
    rgb=np.asarray(p.convert('RGB')).astype(np.float32)/255
    # grade to the room: slight desaturate, warm, match wall light falloff from the room itself
    wall=np.asarray(room.crop((x,y,x+w,y+h)).filter(ImageFilter.GaussianBlur(40*pxcm/2.42))).astype(np.float32)/255
    lum=wall.mean(axis=2,keepdims=True); ref=np.percentile(lum,90)
    light=(lum/ref)
    tint=wall/np.maximum(lum,1e-3)
    if evening:
        rgb=rgb*(0.55+0.6*light)*(0.55+0.45*tint)*0.95
    else:
        rgb=rgb*(0.9+0.1*light)*(0.8+0.2*tint)*0.97
    # top-lit: faint gradient
    g=np.linspace(1.04,0.93,h)[:,None,None]; rgb=np.clip(rgb*g,0,1)
    pr=Image.fromarray((rgb*255).astype(np.uint8)); pr.putalpha(pa)
    # shadows on the wall: soft cast (light from above), tight contact
    sh=Image.new('L',room.size,0)
    k0=pxcm/2.42
    sh.paste(pa,(x+int(6*k0),y+int(26*k0))); cast=sh.filter(ImageFilter.GaussianBlur(26*k0))
    sh2=Image.new('L',room.size,0); sh2.paste(pa,(x+max(1,int(2*k0)),y+max(2,int(7*k0)))); contact=sh2.filter(ImageFilter.GaussianBlur(5*k0))
    r=np.asarray(room).astype(np.float32)
    k=(1-0.38*np.asarray(cast)[...,None]/255)*(1-0.42*np.asarray(contact)[...,None]/255)
    r=r*k
    room2=Image.fromarray(np.clip(r,0,255).astype(np.uint8))
    room2.paste(pr,(x,y),pr)
    # unify: tiny grain and a hair of blur so edges sit in the picture
    out_im=room2.filter(ImageFilter.GaussianBlur(0.45 if pxcm>2 else 0.3))
    n=np.random.default_rng(7).normal(0,2.2,(room.size[1],room.size[0],1))
    o=np.clip(np.asarray(out_im).astype(np.float32)+n,0,255).astype(np.uint8)
    Image.fromarray(o).save(out,quality=90)
M='todo/plans/rebuild/mockups/lobby-commission/'
place('public/v2/renders/rooms/R-lobby-day.jpg','/tmp/lobby-commission-day.jpg')
place('public/v2/renders/rooms/R-lobby-evening.jpg','/tmp/lobby-commission-evening.jpg',evening=True)
# the grander lobbies: timber lobby with a limewash wall (1), grey clay wall (3).
# In lobby 1 the piece is centred on the desk and the ceiling lights (x 756 to 771), which is also
# the middle of the picture: Adrian, 14:25 16 December 2026, the work is centred so the desk must be too.
place(M+'lobby-1-day.jpg','/tmp/lobby-commission-timber-day.jpg',pxcm=1.52,cx=765,cy=432,width_cm=430)
place(M+'lobby-1-evening.jpg','/tmp/lobby-commission-timber-evening.jpg',evening=True,pxcm=1.52,cx=765,cy=432,width_cm=430)
place(M+'lobby-3-day.jpg','/tmp/lobby-commission-clay-day.jpg',pxcm=1.39,cx=762,cy=357,width_cm=440)
place(M+'lobby-3-evening.jpg','/tmp/lobby-commission-clay-evening.jpg',evening=True,pxcm=1.39,cx=762,cy=357,width_cm=440)
# lobby 5: a symmetric teak lobby made around the piece; wall, desk and middle light share x=767
place(M+'lobby-5-day.jpg','/tmp/lobby-commission-teak-day.jpg',pxcm=1.39,cx=767,cy=375,width_cm=430)
place(M+'lobby-5-evening.jpg','/tmp/lobby-commission-teak-evening.jpg',evening=True,pxcm=1.39,cx=767,cy=375,width_cm=430)
