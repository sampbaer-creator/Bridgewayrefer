from PIL import Image,ImageOps,ImageDraw
from pathlib import Path
from math import cos,pi
import subprocess,imageio_ffmpeg
out=Path('exports');out.mkdir(exist_ok=True)
def load(path):return Image.open(path).convert('RGB')
bridge=load('public/photos/heroes/bridge-home-1920.webp')
clifton=load('public/photos/heroes/bridge-home-clifton-1920.webp')
card=load('takes/card.png').crop((2,0,642,404))
phones=[load('takes/'+n+'.png') for n in ['ready','form','sent']]
logo=Image.open('public/brand-logo.png').convert('RGBA')
def ease(x):return (1-cos(pi*min(1,max(0,x))))/2
def render(name,w,h,duration):
 portrait=h>w
 size=w,h
 dash=load('before/'+('390' if portrait else '1440')+'_preview_dashboard.png')
 bg=Image.linear_gradient('L').resize(size)
 studio=ImageOps.colorize(bg,'#2b3542','#17191d')
 def put(frame,obj,width,x=.5,y=.5,r=0):
  obj=obj.resize((int(width),int(width*obj.height/obj.width)),Image.Resampling.BILINEAR)
  mask=None
  if r:
   mask=Image.new('L',obj.size)
   ImageDraw.Draw(mask).rounded_rectangle((0,0,obj.width-1,obj.height-1),int(width*r),fill=255)
  frame.paste(obj,(round(w*x-obj.width/2),round(h*y-obj.height/2)),mask or (obj if obj.mode=='RGBA' else None))
 def scene(i,t):
  if i<2:
   src=[bridge,clifton][i]
   z=1+.045*ease(t/6)
   return ImageOps.fit(src,size,method=Image.Resampling.BILINEAR,bleed=(1-1/z)/2)
  f=studio.copy()
  if i==2:
   a=ease((t-12)/3)
   put(f,card,w*((.78 if portrait else .48)+.03*ease((t-8)/3)-a*(.09 if portrait else .16)),.5-a*(0 if portrait else .16),.5-a*(.27 if portrait else .12),.052)
   if a:
    put(f,phones[0],h*(.29 if portrait else .41),.5 if portrait else .65-.15*ease((t-15)/2),1.55-a*(.95 if portrait else 1.05),.13)
   if 16.5<t<17.4:
    k=(t-16.5)/.9;x=w*.5;y=h*(.32 if portrait else .11);r=h*(.03+.08*k)
    ImageDraw.Draw(f,'RGBA').ellipse((x-r,y-r,x+r,y+r),outline=(217,204,186,int(220*(1-k))),width=3)
  elif i in (3,4):put(f,phones[i-2],h*.448,r=.13)
  elif i==5:put(f,dash,min(w*.94,h*.94*dash.width/dash.height))
  else:
   f=Image.new('RGB',size,'#fdfdfe');put(f,logo,w*(.7 if portrait else .36))
  return f
 ff=imageio_ffmpeg.get_ffmpeg_exe()
 master=out/(name+'-master.mp4')
 with subprocess.Popen([ff,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','24','-i','-','-pix_fmt','yuv420p','-preset','veryfast','-threads','3','-crf','15',str(master)],stdin=subprocess.PIPE) as proc:
  for n in range(24*duration):
   t=n/24
   if name=='hero':f=scene(0,t)
   elif name=='nfc':
    f=studio.copy();put(f,card,w*(.49+.035*ease(t/4)),y=.5-.015*ease(t/4),r=.052)
   else:
    cuts=[0,4.7,8.5,17.5,21,24,28.5]
    i=max(j for j,c in enumerate(cuts) if c<=t)
    f=scene(i,t)
    if i and t-cuts[i]<.75:f=Image.blend(scene(i-1,t),f,ease((t-cuts[i])/.75))
   proc.stdin.write(f.tobytes())
  proc.stdin.close()
  assert proc.wait()==0
 subprocess.run([ff,'-loglevel','error','-y','-i',str(master),'-threads','3','-crf','23','-movflags','+faststart',str(out/(name+'.mp4'))],check=True)
for n,d in [('nfc',8),('hero',12),('film',32),('social',32)]:render(n,*((720,1280) if n=='social' else (1280,720)),d)
