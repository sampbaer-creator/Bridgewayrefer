import requests,concurrent.futures as cf,re
from bs4 import BeautifulSoup
def get(url):
 r=requests.get(url,timeout=18);r.raise_for_status();return r
def run(x):
 try:
  if '/' not in x:
   u='https://'+x; r=get(u);s=BeautifulSoup(r.content,'html.parser')
   return f"|{r.url}|{' '.join(' '.join(t.stripped_strings) for t in s.select('h1,h2')[:3])[:90]}|{len(r.content)}|{len(s.select('video'))}|{len(s.select('canvas'))}|{len(s.select('button'))}|{len(s.select('picture'))}|"
  u='https://github.com/'+x;a='https://api.github.com/repos/'+x
  m=get(a).json(); t=get(a+'/git/trees/'+m['default_branch']+'?recursive=1').json()
  files=[i['path'] for i in t['tree'] if i['type']=='blob']
  def read(f):return get('https://raw.githubusercontent.com/'+x+'/'+t['sha']+'/'+f).text
  doc=read(next(f for f in files if f.lower()=='readme.md'))
  candidates=[f for f in files if re.search(r'\.(tsx?|jsx?|py|glsl|vue)$',f) and not re.search('test|spec|dist/|config|.min.js',f)]
  for f in sorted(candidates,key=lambda f:(not bool(re.search('scroll|video|motion|render|frame|animat|gesture|eas(e|ing)|shader',f,re.I)),len(f)))[:10]:
   code=read(f)
   if len(code)>500:break
  return f"|[{x}]({u})|{m['pushed_at'][:10]} {'archived' if m['archived'] else 'open'}|{(m['license'] or {}).get('spdx_id')}|[{f}]({u}/blob/{t['sha']}/{f})|{len(doc)}|{', '.join(dict.fromkeys(re.findall(r'(?:function |class |const )([A-Za-z0-9_]+)',code)))[:95]}|"
 except Exception as e:return x+' '+str(e)[:90]
xs='www.apple.com linear.app attio.com stripe.com vercel.com www.framer.com www.raycast.com www.notion.com webflow.com arc.net nothing.tech www.porsche.com rivian.com www.dji.com resend.com www.awwwards.com www.cssdesignawards.com spline.design lusion.co www.figma.com www.descript.com'.split()
repos='remotion-dev/remotion greensock/GSAP motiondivision/motion darkroomengineering/lenis mrdoob/three.js pmndrs/react-three-fiber pmndrs/drei theatre-js/theatre airbnb/lottie-web microsoft/playwright Vincentwei1021/video-shotcraft pmndrs/react-spring pmndrs/use-gesture pmndrs/postprocessing pmndrs/maath pmndrs/react-three-postprocessing gka/chroma.js alexfoxy/lax.js joshwcomeau/use-sound mattboldt/typed.js juliangarnier/anime Popmotion/popmotion dimsemenov/PhotoSwipe locomotivemtl/locomotive-scroll davidjerleke/embla-carousel google/model-viewer video-dev/hls.js vercel/next.js'.split()
with cf.ThreadPoolExecutor(6) as pool:
 for row in pool.map(run,xs+repos):print(row,flush=True)

