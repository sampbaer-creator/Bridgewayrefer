from playwright.sync_api import sync_playwright
import sys,pathlib,json
out=pathlib.Path(sys.argv[1]);out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for w,h in [(390,844),(1440,900),(768,1024)]:
  c=b.new_context(viewport=dict(width=w,height=h),record_video_dir=str(out) if w!=768 else None)
  a=c.new_page()
  a.add_init_script("""window.m={lcp:0,cls:0};for(let type of ['largest-contentful-paint','layout-shift'])new PerformanceObserver(l=>l.getEntries().forEach(e=>type=='layout-shift'?(!e.hadRecentInput&&(m.cls+=e.value)):m.lcp=e.startTime)).observe({type,buffered:true})""")
  for r in ['/', '/preview/dashboard']+[('/'+str(x.parent.relative_to('app')).replace(chr(92),'/')) for x in pathlib.Path('app').rglob('page.tsx') if x.parent.name not in ['admin','staff','app','dashboard','onboard'] and '[' not in str(x)]+['/how-it-works/dashboard']:
   try:
    s=a.goto(sys.argv[2]+r,wait_until='domcontentloaded',timeout=20000)
    a.wait_for_timeout(2200 if r in ['/','/preview/dashboard'] else 350)
    print(w,r,s.status,a.evaluate('({...m, overflow:document.documentElement.scrollWidth-innerWidth,js:performance.getEntriesByType("resource").filter(e=>e.initiatorType=="script").reduce((s,e)=>s+e.transferSize,0)})'),flush=True)
    a.screenshot(path=out/(str(w)+r.replace('/','_')+'.png'))
    if r=='/':
     a.locator('[aria-label*="iPhone"]').first.scroll_into_view_if_needed(timeout=3000)
     a.wait_for_timeout(1200)
     a.screenshot(path=out/f'{w}tap.png')
     a.locator('[aria-label*="iPhone"] button').first.click(timeout=2000)
     a.wait_for_timeout(900)
     a.screenshot(path=out/f'{w}form.png')
   except Exception as e:print(str(e)[:100],flush=True)
  c.close()
