"""Build the site-ready Orbit WebP assets from Blender passes and a seeded nebula."""
from pathlib import Path
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import scipy.ndimage as nd

base = Path(__file__).resolve().parents[2] / "assets/img/kosmos"
staging = Path(sys.argv[1])
resampling = Image.Resampling.LANCZOS

def sky(w, h, cx, cy, seed, tone):
    rng = np.random.default_rng(seed)
    y,x = np.ogrid[0:1:complex(h), 0:1:complex(w)]
    z = ((x-cx)*(w/h))
    q = y-cy
    g = np.zeros((h,w),np.float32)
    for f,amp in [(4,.58),(9,.42),(20,.26),(39,.19),(81,.115),(163,.055)]:
        a=rng.random((f, max(f,round(f*w/h))),dtype=np.float32) - .5
        a=Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC)
        g+=np.asarray(a)*amp
    gy = q + .43*z + .44*np.sin(z*1.65+.54) - .22 + g*.45
    rim = np.exp(-(gy/.17)**2 - (z/.73)**2)
    thin = np.exp(-((gy - .065)/.047)**2 - (z/.62)**2)
    cloud = np.clip(.46 + 2.4*g, 0, 1)
    hot = np.exp(-((z-.16)/.43)**2 - ((q+.12)/.5)**2)
    cool = np.exp(-((z+.23)/.74)**2 - ((q-.08)/.54)**2)
    vignette = np.clip(.27 + .84*np.exp(-((z*.73)**2+(q*.8)**2)*1.8),.25,1)
    rgb = (np.array((10,11,17)) + vignette[...,None]*(
        (rim*(cloud**1.75)*tone)[...,None]*np.array((99,47,51)) +
        (thin*(cloud**2)*tone)[...,None]*np.array((106,58,27)) +
        (hot*rim*(.37+g)*tone)[...,None]*np.array((57,25,11)) +
        (cool*(.47+g))[...,None]*np.array((24,16,36))))
    rgb += rng.normal(0,.39,(h,w))[:,:,None]
    im = Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    dust = Image.new("RGB",(w,h))
    dr=ImageDraw.Draw(dust)
    for _ in range(round(560*w*h/1_080_000)):
        xx=rng.uniform(0,w); yy=rng.uniform(0,h)
        p=cloud[min(h-1,int(yy)),min(w-1,int(xx))]
        v=(rng.random()**3)*110+17+32*p
        sz=rng.uniform(.27,.75) if v<112 else rng.uniform(.68,1.4)
        dr.ellipse((xx-sz,yy-sz,xx+sz,yy+sz),fill=(int(v),int(v*.75),int(v*.64)))
    for xx,yy,s in [(cx+.28,cy-.29,3.8),(cx-.30,cy+.18,2.4),(cx-.19,cy-.19,1.7),(cx+.18,cy+.28,1.9)]:
        xx*=w;yy*=h;s*=w/1140
        dr.line((xx-s*3,yy,xx+s*3,yy),fill=(87,60,55))
        dr.line((xx,yy-s*3,xx,yy+s*3),fill=(98,65,58))
        dr.ellipse((xx-s*.38,yy-s*.38,xx+s*.38,yy+s*.38),fill=(239,174,124))
    from PIL import ImageChops
    im=ImageChops.screen(im,dust.filter(ImageFilter.GaussianBlur(.42)))
    return ImageChops.screen(im,dust.filter(ImageFilter.GaussianBlur(2.4))).convert('RGBA')

def build(name, dim, xyz, shot, seed, quality, tone=1):
    w,h=dim;cx,cy,scale=xyz
    result=sky(w,h,cx,cy,seed,tone)
    if shot:
        o=Image.open(staging/(shot+".png")).convert("RGBA")
        o=o.resize((round(h*scale),)*2,resampling)
        xy=(round(w*cx-o.width/2),round(h*cy-o.height/2))
        tmp=Image.new("RGBA",(w,h))
        tmp.paste(o,xy)
        # Diffuse, warm bloom from the brighter parts of the render only.
        lum=np.asarray(tmp.convert("L"),np.float32)
        a=np.asarray(tmp.getchannel("A"),np.float32)/255
        strength=Image.fromarray(np.uint8(np.clip((lum-106)*a*1.25,0,150))).filter(ImageFilter.GaussianBlur(w*.013))
        bloom=Image.new("RGBA",(w,h),(229,117,73,0))
        bloom.putalpha(strength); result.alpha_composite(bloom)
        result.alpha_composite(tmp)
    result.convert("RGB").save(base/(name+".webp"),"WEBP",quality=quality,method=6)

build("horizont",(1440,960),(.686,.505,1.34),"front",125,82,1.15)
build("horizont-1080",(1080,720),(.686,.505,1.34),"front",125,80,1.15)
build("horizont-mobil",(720,720),(.52,.46,1.14),"front",125,83,1.04)
build("ursprung",(1140,795),(.70,.47,.86),"front",49,80,.95)
build("orbit-vorn",(1140,795),(.50,.50,1.08),"front",49,82,.89)
build("orbit-seite",(1140,795),(.50,.50,1.06),"side",72,83,1.12)
build("orbit-kern",(1140,795),(.53,.43,1.03),"detail",88,84,1.08)
build("orbit-himmel",(900,628),(.50,.50,1.0),None,49,80,.89)
