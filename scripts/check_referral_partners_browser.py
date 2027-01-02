"""Guarded preview UI + synthetic production-context engagement. No submissions.

All contexts intercept before navigation. Only GET/HEAD for the public preview's
known documents and static assets can leave the browser. Analytics, provider,
email, telephone, form and other destinations are blocked. Production-context
requests are fulfilled from the exact checked-out source, never production.
"""
import json
import os
from pathlib import Path
import re
import time
import traceback
from urllib.parse import urlsplit, parse_qs, unquote
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ENGINE = os.environ.get('REFERRAL_QA_ENGINE', 'chromium')
PREVIEW = os.environ.get('REFERRAL_QA_ORIGIN', '').rstrip('/')
OUT = Path('/tmp/rc-referral-partners-qa') / ENGINE
OUT.mkdir(parents=True, exist_ok=True)
PAGE = '/referral-partners'
QR = '?utm_source=referral_partner&utm_medium=qr&utm_campaign=premises_guide'
PDF = QR.replace('medium=qr', 'medium=pdf')
IDS = ['expiry','renew','move','make-good','rent-rise','offers','before-signing','outgrown','new-site','move-cost','lease-buy','landlord-sale','buy-search','purchase']
DOCS = {PAGE,'/book-a-call','/referrals','/rent-review','/renewal-vs-relocation','/lease-vs-buy','/tenant-representation','/buyers-agency-owner-occupiers',
 '/how-far-before-my-commercial-lease-expires-should-i-start-looking','/renew-or-relocate-commercial-premises-brisbane','/commercial-lease-make-good-negotiation-brisbane',
 '/how-to-compare-commercial-lease-offers','/commercial-lease-negotiation-checklist-brisbane','/how-do-i-find-commercial-premises-for-my-business-in-brisbane',
 '/can-i-buy-the-building-my-business-rents','/how-to-negotiate-commercial-property-purchase-brisbane'}
ASSETS = {'.css','.js','.woff2','.woff','.ttf','.jpg','.jpeg','.png','.webp','.svg','.ico','.avif'}
blocked = []; writes = []; failures = []; results = []; contexts = []; console_errors = []; page_errors = []

def source_file(path):
 if path in DOCS:return ROOT/(path[1:]+'.html')
 if any(x in path.split('/') for x in ['..','functions','scripts','releases','api','.git']):return None
 p=(ROOT/path.lstrip('/')).resolve()
 if not p.is_relative_to(ROOT) or p.suffix.lower() not in ASSETS:return None
 return p if p.is_file() else None

def context(browser, origin, javascript=True, preview=False):
 c=browser.new_context(java_script_enabled=javascript,service_workers='block',reduced_motion='reduce',viewport={'width':390,'height':844})
 contexts.append(c)
 def opened(page):
  page.on('pageerror',lambda e:page_errors.append(str(e)))
  def console(message):
   if message.type=='error':
    url=message.location.get('url','');u=urlsplit(url)
    console_errors.append({'text':message.text[:160],'host':u.hostname,'path':u.path})
  page.on('console',console)
 c.on('page',opened)
 def guard(route):
  req=route.request;u=urlsplit(req.url)
  if req.method not in ['GET','HEAD']:
   writes.append({'method':req.method,'host':u.hostname,'path':u.path});route.abort();return
  f=source_file(unquote(u.path))
  if u.scheme not in ['http','https'] or u.netloc!=urlsplit(origin).netloc or f is None:
   blocked.append({'host':u.hostname,'path':u.path,'method':req.method});route.abort();return
  if preview:
   # Read only declared preview documents/static resources; never a live API.
   route.continue_();return
  import mimetypes
  route.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
 c.route('**/*',guard)
 return c

def events(p):
 return p.evaluate("(window.dataLayer||[]).map(x=>Array.from(x)).filter(x=>x[0]==='event' && x[1].startsWith('referral_'))")

def clear(p):p.evaluate('window.dataLayer.length=0')

def no_external_launch(p):
 # Test-only preventDefault preserves trusted clicks but never launches mail/phone.
 p.evaluate("document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();},true)")

def ready(p,url):
 p.goto(url,wait_until='networkidle');p.evaluate('document.fonts.ready');expect(p.locator('[data-referral-scenario]')).to_have_count(14)

def screenshot(p,name):
 # Capture from the page top after keyboard/jump tests, without a stale focus
 # overlay or an unfinished smooth scroll moving the shared sticky header.
 p.evaluate('''async()=>{
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  document.documentElement.style.scrollBehavior='auto';
  window.scrollTo({top:0,left:0,behavior:'instant'});
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 }''')
 p.wait_for_function('window.scrollY===0')
 assert abs(p.locator('header').bounding_box()['y'])<=1,'Header must be at the top for review capture'
 p.screenshot(path=str(OUT/(name+'.png')),full_page=True,animations='disabled')

def wait_preview():
 assert PREVIEW.startswith('https://') and urlsplit(PREVIEW).hostname.endswith('.represent-commercial.pages.dev'),PREVIEW
 deadline=time.monotonic()+100
 expected=(ROOT/'referral-partners.html').read_text()
 marker=re.search(r'<h1\b.*?</h1>',expected,re.S)[0]
 while True:
  try:
   with urlopen(Request(PREVIEW+PAGE,headers={'User-Agent':'Represent-Guarded-Preview-QA'}),timeout=15) as r:
    body=r.read().decode();assert r.status==200 and marker in body
    assert 'data-referral-scenario="purchase"' in body
    assert 'noindex' in r.headers.get('X-Robots-Tag','').lower()
   for asset in ['/referral-partners.v1.js','/referral-partners.v2.css']:
    with urlopen(Request(PREVIEW+asset,headers={'User-Agent':'Represent-Guarded-Preview-QA','Cache-Control':'no-cache'}),timeout=15) as r:
     assert r.status==200 and r.read()==(ROOT/asset[1:]).read_bytes(),asset
   return
  except Exception:
   if time.monotonic()>deadline:raise
   time.sleep(2)

def visual(browser):
 c=context(browser,PREVIEW,preview=True);p=c.new_page();errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 for width,height in [(320,812),(375,812),(390,844),(430,932),(768,1024),(1024,900),(1440,1000)]:
  p.set_viewport_size({'width':width,'height':height});ready(p,PREVIEW+PAGE)
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
  assert ' '.join(p.locator('h1').text_content().split())=='When can we help your clients?', 'H1 source wording changed'
  assert p.locator('.partner-jumps a').count()==4
  assert 'Barlow Condensed' in p.locator('h1').evaluate('el=>getComputedStyle(el).fontFamily')
  assert p.locator('summary h3').first.evaluate('el=>getComputedStyle(el).textTransform')=='none'
  for id in IDS:expect(p.locator('#'+id+' summary')).to_be_visible()
  p.locator('#expiry summary').focus();p.keyboard.press('Enter');expect(p.locator('#expiry')).to_have_attribute('open','')
  p.keyboard.press('Space');expect(p.locator('#expiry')).not_to_have_attribute('open','')
  p.locator('#expiry summary').click();expect(p.locator('#expiry .partner-answer')).to_be_visible()
  assert p.locator('#expiry summary').evaluate("el=>getComputedStyle(el).outlineStyle!=='none' || document.activeElement===el")
  p.locator('#expiry summary').click()
  for id in ['lease-expiry','lease-terms','growth','buying']:
   p.locator('.partner-jumps a[href="#'+id+'"]').click();assert p.url.endswith('#'+id)
  if width in [375,390,768,1440]:
   p.evaluate('window.scrollTo(0,0)');screenshot(p,f'preview-{width}-collapsed')
   p.locator('#expiry summary').click();p.locator('#expiry').scroll_into_view_if_needed();screenshot(p,f'preview-{width}-expanded')
  if width<1000:
   toggle=p.locator('.nav-toggle');expect(toggle).to_be_visible();toggle.click()
   expect(toggle).to_have_attribute('aria-expanded','true');p.keyboard.press('Escape');expect(toggle).to_have_attribute('aria-expanded','false')
   assert toggle.evaluate('el=>el===document.activeElement')
  assert not events(p),'Preview must not measure'
  results.append({'kind':'preview-visual','width':width,'overflow':False,'native_keyboard':True,'jump_links':4,'scenarios':14,'measurement_suppressed':True})
 assert not errors,errors
 # Preview no-JavaScript: native summaries remain functional, mailto stays intact.
 n=context(browser,PREVIEW,javascript=False,preview=True);q=n.new_page();q.goto(PREVIEW+PAGE,wait_until='networkidle')
 q.locator('#purchase summary').click();expect(q.locator('#purchase .partner-answer')).to_be_visible()
 assert q.locator('[data-referral-contact="introduction"]').first.get_attribute('href').startswith('mailto:nick@represent.au?subject=')
 results.append({'kind':'preview-no-javascript','scenarios':q.locator('details').count(),'native_expansion':True,'mailto_available':True})

def interactions(browser):
 origin='https://represent.au';c=context(browser,origin);p=c.new_page();ready(p,origin+PAGE+QR);no_external_launch(p);clear(p)
 # Programmatic/synthetic opens do not count. Reinitialisation does not duplicate.
 p.evaluate("document.querySelector('#expiry').open=true;document.querySelector('#renew summary').click()")
 p.wait_for_timeout(40);assert not events(p);p.evaluate("document.querySelector('#expiry').open=false;document.querySelector('#renew').open=false")
 p.add_script_tag(content=(ROOT/'referral-partners.v1.js').read_text());clear(p)
 for id in IDS:
  summary=p.locator('#'+id+' summary');summary.click();p.wait_for_timeout(30)
  es=events(p);assert len(es)==1 and es[0][1]=='referral_scenario_open' and es[0][2]['scenario_id']==id,es
  assert es[0][2]['entry_medium']=='qr';clear(p)
  summary.click();p.wait_for_timeout(20);assert not events(p)
  summary.focus();p.keyboard.press('Enter');p.wait_for_timeout(30);assert len(events(p))==1;clear(p)
  a=p.locator('[data-referral-resource="'+id+'"]');a.click();p.wait_for_timeout(20)
  es=events(p);assert len(es)==1 and es[0][1]=='referral_resource_click' and es[0][2]['resource_path']==a.get_attribute('href'),es
  clear(p);summary.click()
  results.append({'kind':'deliberate-scenario','scenario':id,'mouse_open':1,'keyboard_open':1,'collapse':0,'resource_click':1,'reinit_duplicate':False})
 for a in p.locator('[data-referral-contact]').all():
  a.click();p.wait_for_timeout(20);es=events(p)
  assert len(es)==1 and es[0][1]=='referral_contact_click' and es[0][2]['contact_method']==a.get_attribute('data-referral-contact'),es
  assert all(k not in es[0][2] for k in ['href','email','body','phone','name']);clear(p)
 # Hash navigation opens the matching statement and is not an expansion event.
 for id in IDS:
  p.goto(origin+PAGE+PDF+'#'+id,wait_until='networkidle');expect(p.locator('#'+id)).to_have_attribute('open','');assert not events(p)
 p.goto(origin+PAGE+QR+'&rc_test=1',wait_until='networkidle');p.locator('#expiry summary').click();p.wait_for_timeout(30);assert not events(p)
 # Explicit measurement denial, using the existing gate, suppresses engagement.
 ready(p,origin+PAGE+'?rc_test=0');p.evaluate('window.rcMeasurement.allowed=()=>false');no_external_launch(p)
 p.locator('#expiry summary').click();p.locator('[data-referral-contact="introduction"]').first.click();p.wait_for_timeout(30);assert not events(p)
 results.append({'kind':'event-safeguards','synthetic_and_hash_opens':0,'test_mode_events':0,'denied_gate_events':0,'completed_lead_or_booking_events':0})

def attribution(browser):
 origin='https://represent.au'
 for label,query in [('qr',QR),('pdf',PDF),('other','')]:
  c=context(browser,origin);p=c.new_page();ready(p,origin+PAGE+query)
  first=p.evaluate('localStorage.getItem("rc_ft")');ft=json.loads(first)
  if label=='other':assert ft['direct'] and not ft.get('utm_medium')
  else:assert ft['utm_source']=='referral_partner' and ft['utm_medium']==label
  p.reload(wait_until='networkidle');assert p.evaluate('localStorage.getItem("rc_ft")')==first
  for path in ['/rent-review','/tenant-representation','/book-a-call']:
   p.goto(origin+path,wait_until='networkidle');assert p.evaluate('localStorage.getItem("rc_ft")')==first
   fields=p.evaluate('window.rcAttribution.fields()')
   if label!='other':assert fields['utm_medium']==label
  results.append({'kind':'attribution','entry_medium':label,'refresh_preserved':True,'calculator_resource_booking_navigation_preserved':True})
 c=context(browser,origin);p=c.new_page();p.goto(origin+'/tenant-representation?utm_source=google&utm_medium=cpc&utm_campaign=existing',wait_until='networkidle')
 first=p.evaluate('localStorage.getItem("rc_ft")');ready(p,origin+PAGE+PDF)
 assert p.evaluate('localStorage.getItem("rc_ft")')==first
 assert p.evaluate('window.rcAttribution.lastTouch().utm_medium')=='pdf'
 ready(p,origin+PAGE);p.locator('#expiry summary').click();p.wait_for_timeout(30);assert events(p)[0][2]['entry_medium']=='other'
 # Incoming arbitrary query values do not enter the new page's GA4 configuration/events.
 ready(p,origin+PAGE+QR+'&utm_content=private%40example.com&email=personal%40example.com')
 p.locator('#expiry summary').click();p.wait_for_timeout(30)
 values=p.evaluate('JSON.stringify(window.dataLayer)');assert 'example.com' not in values and 'utm_content' not in values
 assert not any(x[1] in ['conversion','generate_lead','discovery_call_booked'] for x in p.evaluate('(window.dataLayer||[]).map(x=>Array.from(x)).filter(x=>x[0]==="event")'))
 results.append({'kind':'existing-attribution','original_campaign_preserved':True,'session_last_touch_updated_by_existing_script':True,'direct_entry_not_stale_pdf':True,'raw_queries_absent_from_new_ga4_payloads':True})

def main():
 wait_preview()
 with sync_playwright() as pw:
  browser=getattr(pw,ENGINE).launch(headless=True)
  try:
   for name,fn in [('visual',visual),('engagement',interactions),('attribution',attribution)]:
    try:fn(browser)
    except Exception as exc:
     failures.append({'group':name,'reason':str(exc),'traceback':traceback.format_exc()})
     for i,c in enumerate(contexts):
      for j,p in enumerate(c.pages):
       try:p.screenshot(path=str(OUT/f'failure-{name}-{i}-{j}.png'),full_page=True,animations='disabled')
       except Exception:pass
  finally:browser.close()
 if writes:failures.append({'attempted_nonread_requests':writes})
 if page_errors:failures.append({'page_errors':page_errors})
 unexpected=[e for e in console_errors if not ('Failed to load resource' in e['text'] or 'Failed to load' in e['text'] or 'Load failed' in e['text'] or 'net::ERR_' in e['text'])]
 if unexpected:failures.append({'unexpected_console_errors':unexpected})
 result={'engine':ENGINE,'preview':PREVIEW,'results':results,'failures':failures,'blocked_requests':blocked,'nonread_requests':writes,'page_errors':page_errors,'console_errors':console_errors,'expected_network_diagnostics':'Third-party requests intentionally aborted before navigation; never counted as a clean external-provider load','no_emails_forms_bookings_crm_or_analytics_sent':True,'tracking_evidence':'Mocked production context with actual page scripts; no Google SDK delivery or key-event configuration claim'}
 (OUT/'results.json').write_text(json.dumps(result,indent=2));print(json.dumps({'engine':ENGINE,'checks':len(results),'failures':failures,'blocked_request_count':len(blocked),'nonread_requests':writes},indent=2))
 if failures:raise SystemExit(1)

if __name__=='__main__':main()
