import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFilter
N=640; rng=np.random.default_rng(7); random.seed(7)
def blur_wrap(a, sigma):
    f=np.fft.fft2(a); ky=np.fft.fftfreq(N)[:,None]; kx=np.fft.fftfreq(N)[None,:]
    g=np.exp(-2*(math.pi**2)*(sigma**2)*(kx**2+ky**2)); return np.real(np.fft.ifft2(f*g))
def norm(a): a=a-a.mean(); return a/(a.std()+1e-9)
# mottling at several scales
m = 0.55*norm(blur_wrap(rng.standard_normal((N,N)),60)) + 0.35*norm(blur_wrap(rng.standard_normal((N,N)),18)) + 0.2*norm(blur_wrap(rng.standard_normal((N,N)),5))
base=np.array([179,144,114],float)
m2=norm(blur_wrap(rng.standard_normal((N,N)),1.2))
img=base[None,None,:]*(1+0.022*m[...,None]+0.02*m2[...,None])
# fibre layers drawn in luminance offset, wrapped
def fibres(count, lo, hi, width, val):
    layer=Image.new('L',(N*3,N*3),0); d=ImageDraw.Draw(layer)
    for _ in range(count):
        x=random.uniform(0,N); y=random.uniform(0,N); L=random.uniform(lo,hi)
        a=random.uniform(0,math.pi); curv=random.uniform(-0.025,0.025)
        pts=[]; cx,cy=x,y
        steps=max(3,int(L/3))
        for i in range(steps):
            pts.append((cx,cy)); a+=curv+random.uniform(-0.04,0.04); cx+=math.cos(a)*L/steps; cy+=math.sin(a)*L/steps
        alpha=random.randint(int(val*0.4),val)
        for ox in (0,N,2*N):
            for oy in (0,N,2*N):
                d.line([(px+ox,py+oy) for px,py in pts],fill=alpha,width=width)
    big=np.asarray(layer,float)
    # fold 3x3 back into one tile
    t=np.zeros((N,N))
    for i in range(3):
        for j in range(3): t=np.maximum(t,big[i*N:(i+1)*N,j*N:(j+1)*N])
    return t/255
dark=fibres(9000,3,14,1,90); light=fibres(7000,3,12,1,100); long=fibres(500,16,48,1,60)
dark=blur_wrap(dark,0.5); light=blur_wrap(light,0.5); long=blur_wrap(long,0.6)
img = img*(1-0.17*dark[...,None]-0.13*long[...,None]) + np.array([232,205,170])[None,None,:]*0.0
img = img + (np.array([225,196,160])[None,None,:]-img)*(0.20*light[...,None])
# specks
for _ in range(90):
    x,y=rng.integers(0,N,2); r=rng.uniform(0.6,1.6); c=rng.uniform(0.75,0.88)
    yy,xx=np.ogrid[-3:4,-3:4]; mask=np.exp(-(xx**2+yy**2)/(2*r*r))
    for dy in range(-3,4):
        for dx in range(-3,4):
            img[(y+dy)%N,(x+dx)%N]*=1-(1-c)*mask[dy+3,dx+3]
# fine grain
img += rng.normal(0,2.2,(N,N,1))
img=np.clip(img,0,255).astype(np.uint8)
Image.fromarray(img).save('public/v2/textures/kraft-paper.jpg',quality=86)
t=Image.fromarray(img); big=Image.new('RGB',(N*2,N*2))
for i in range(2):
    for j in range(2): big.paste(t,(i*N,j*N))
pass
print(img.reshape(-1,3).mean(0))
