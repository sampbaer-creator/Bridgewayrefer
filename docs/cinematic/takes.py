from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
d=Path('takes');d.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 a=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=2,reduced_motion='reduce')
 a.goto(sys.argv[1],wait_until='domcontentloaded')
 a.wait_for_timeout(1800)
 decline=a.get_by_role('button',name='Decline',exact=True)
 if decline.count():decline.first.click()
 card=a.locator('button[aria-label*="referral card"]').first
 phone=a.locator('[aria-label*="iPhone"]').first
 card.scroll_into_view_if_needed()
 a.wait_for_timeout(1200)
 card.screenshot(path=d/'card.png')
 for name in ['ready','form','sent']:
  a.wait_for_timeout(850)
  a.mouse.move(5,5)
  a.wait_for_timeout(600)
  phone.screenshot(path=d/(name+'.png'))
  if name!='sent':phone.locator('button').first.click()
