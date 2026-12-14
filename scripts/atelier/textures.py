"""Generate original Musterwebsite textures and vector outlines from the licensed brand asset."""
from pathlib import Path
import math, json, os
from PIL import Image,ImageDraw,ImageFont,ImageOps
import numpy as np
from matplotlib import pyplot as plt
ROOT=Path(__file__).resolve().parents[2]; ASSET=ROOT/'assets/img'; OUT=Path(os.environ.get("ATELIER_WORK","/tmp/bd-atelier")); OUT.mkdir(parents=True,exist_ok=True)
fonts=Path('/usr/share/fonts/truetype/artifacts')
def serif(n):
 return ImageFont.truetype(str(fonts/'cormorant-garamond/CormorantGaramond_400Regular.ttf'),n)
def sans(n):
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
def img(name,w,h):
 a=ImageOps.fit(Image.open(ASSET/(name+'.webp')).convert('RGB'),(w,h))
 return Image.blend(ImageOps.colorize(ImageOps.grayscale(a), '#2c1e19','#f1dbb9'),a,.35)
def p(n,w,h):
 k=['VERA / RAUMSTUDIO','VERA / PROJEKTE','VERA / MATERIAL','VERA / KONTAKT'][n%4]
 a=Image.new('RGB',(w,h),'#f2e8db' if n%2==0 else '#1e1916'); d=ImageDraw.Draw(a); text='#26211c' if n%2==0 else '#f1e4d7'
 d.text((w*.055,h*.042),k,font=sans(max(11,int(w*.025))),fill=text)
 if w > 500:d.text((w*.65,h*.043),"RAUM      PROJEKTE      STUDIO",font=sans(int(w*.013)),fill=text)
 d.line((w*.055,h*.105,w*.945,h*.105),fill='#a68266',width=2)
 name=('ueber-mich-1','ueber-mich-3','ueber-mich-2','hero')[n%4]
 a.paste(img(name,int(w*.51),int(h*.61)),(int(w*.435),int(h*.15)))
 if w<500: a.paste(img(name,int(w*.89),int(h*.46)),(int(w*.055),int(h*.48)))
 words=('Räume\nmit Ruhe.','Drei neue\nPerspektiven.','Was Räume\nprägen.','Von der Idee\nzum Raum.')[n%4]
 d.text((w*.055,h*.24),words,font=serif(max(20,int(w*.082))),fill=text,spacing=-max(5,int(w*.023)))
 d.text((w*.06,h*.79 if w>500 else h*.37),'01   |   STUDIO FÜR RÄUME',font=sans(max(8,int(w*.016))),fill=text)
 d.line((w*.06,h*.88,w*.94,h*.88),fill='#a68266',width=2)
 d.text((w*.06,h*.915),'KONZEPT     /     MATERIAL     /     LICHT',font=sans(max(8,int(w*.015))),fill=text)
 return a
for i in range(4):p(i,1000,620).save(OUT/f'screen{i}.png')
p(0,420,800).save(OUT/'phone.png')
one=Image.new('RGB',(1000,1650),'#f2e8db')
one.paste(p(0,1000,620),(0,0)); one.paste(p(2,1000,620),(0,620)); one.paste(p(3,1000,620),(0,1240)); one.save(OUT/'onepage.png')
logo=Image.open(ASSET/'wasserzeichen.webp').convert('RGBA')
arr=np.array(logo.getchannel('A')); print("alpha range",arr.max(), np.percentile(arr[arr>0],[20,50,80]))
fig,ax=plt.subplots()
contours=ax.contour(arr,levels=[arr.max()*.45]).allsegs[0]
curves=[]
for c in contours:
 if len(c)<30:continue
 # Continuous paths derived from the existing watermark outline, with the counters intact.
 a=np.asarray(c); delta=np.linalg.norm(np.diff(a,axis=0),axis=1); t=np.r_[0,np.cumsum(delta)]; ts=np.linspace(0,t[-1],max(24,int(t[-1]/9)),endpoint=False)
 curves.append([[float(x-500)/680,float(511-y)/680] for x,y in zip(np.interp(ts,t,a[:,0]),np.interp(ts,t,a[:,1]))])
(OUT/'mark.json').write_text(json.dumps(curves))
print('mark outlines',len(curves))
