"""Read-only, intercepted preview QA. No enquiry or booking can be submitted.

External providers, analytics, non-GET methods and private paths are blocked
before any navigation. Baseline captures are fulfilled from git, not production.
"""
import json, mimetypes, os, re, subprocess, time, traceback, threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
from urllib.request import Request,urlopen
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
BASE='feb1b092cae1d3af4a669a8b9834a01dd9168637'
HOSTED=os.environ['POSITIONING_QA_ORIGIN'].rstrip('/')
MIRROR=os.environ.get('POSITIONING_QA_LOCAL_MIRROR')=='1'
ORIGIN=HOSTED
ENGINE=os.environ.get('POSITIONING_QA_ENGINE','chromium')
OUT=Path('/tmp/rc-positioning-qa')/ENGINE;OUT.mkdir(parents=True,exist_ok=True)
assert HOSTED.startswith('https://') and urlsplit(HOSTED).hostname.endswith('.represent-commercial.pages.dev')
PAGES=['/','/property-owners-investors','/commercial-property-leasing','/commercial-property-management','/tenant-representation','/commercial-lease-negotiation-brisbane','/buyers-agency-owner-occupiers','/commercial-asset-management','/buyers-agency-investors','/commercial-property-faqs']
EXTRA=['/book-a-call','/contact','/guides','/lease-vs-buy','/how-to-negotiate-a-warehouse-lease-in-brisbane','/Acacia%20Ridge']
DOCS=set(PAGES+EXTRA)
ASSETS={'.css','.js','.woff2','.woff','.ttf','.jpg','.jpeg','.png','.webp','.svg','.ico','.avif'}
report={'engine':ENGINE,'preview':HOSTED,'mode':'local source mirror' if MIRROR else 'hosted preview','hosted_runner_limitation':'Cloudflare returned HTTP 403; no security controls changed' if MIRROR else None,'baseline':BASE,'checks':[],'blocked':[],'writes':[],'page_errors':[],'asset_failures':[],'baseline_findings':[],'console_errors':[],'errors':[]}
def file(path):
 path=unquote(path)
 if path in ['/Acacia Ridge']:return ROOT/'Acacia Ridge.html'
 if path=='/':return ROOT/'index.html'
 if path in DOCS:return ROOT/(path[1:]+'.html')
 if any(x in path.split('/') for x in ['..','api','functions','scripts','releases','.git','cdn-cgi']):return None
 p=(ROOT/path.lstrip('/')).resolve()
 return p if p.is_relative_to(ROOT) and p.suffix.lower() in ASSETS and p.is_file() else None

def start_mirror():
 class Handler(BaseHTTPRequestHandler):
  def do_GET(self):
   f=file(urlsplit(self.path).path)
   if f is None:self.send_error(404);return
   body=f.read_bytes()
   if f.suffix=='.html':
    # Exact existing preview-only transform from functions/_middleware.js.
    body=re.sub(rb'<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?</script>',b'',body,count=1,flags=re.I)
   self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(f.name)[0] or 'application/octet-stream');self.send_header('X-Robots-Tag','noindex');self.end_headers();self.wfile.write(body)
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server,'http://127.0.0.1:'+str(server.server_address[1])

def context(browser,baseline=False,javascript=True):
 c=browser.new_context(java_script_enabled=javascript,service_workers='block',reduced_motion='reduce',viewport={'width':390,'height':844})
 def guard(route):
  q=route.request;u=urlsplit(q.url);f=file(u.path)
  if q.method not in ['GET','HEAD']:
   report['writes'].append({'method':q.method,'path':u.path});route.abort();return
  if u.netloc!=urlsplit(ORIGIN).netloc or f is None:
   report['blocked'].append({'host':u.hostname,'path':u.path});route.abort();return
  if baseline:
   try:body=subprocess.check_output(['git','show',BASE+':'+str(f.relative_to(ROOT))],cwd=ROOT)
   except subprocess.CalledProcessError:route.abort();return
   route.fulfill(status=200,body=body,content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
  else:route.continue_()
 c.route('**/*',guard)
 def page_open(p):
  p.on('pageerror',lambda e:report['page_errors'].append(str(e)))
  p.on('response',lambda r:report['asset_failures'].append({'status':r.status,'url':r.url}) if r.status>=400 and urlsplit(r.url).netloc==urlsplit(ORIGIN).netloc else None)
  p.on('console',lambda m:report['console_errors'].append(m.text[:180]) if m.type=='error' else None)
 c.on('page',page_open);return c

def ready(p,path):
 r=p.goto(ORIGIN+path,wait_until='domcontentloaded');assert r.status==200,(path,r.status)
 p.evaluate('document.fonts.ready');p.wait_for_timeout(180)
 assert p.locator('h1').count()==1,path
 assert p.locator('link[rel=canonical]').get_attribute('href')=='https://represent.au'+path.split('?')[0].split('#')[0],path
 return r

def layout(p,path,width):
 assert p.evaluate('innerWidth')==width,(path,width)
 if not p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'):
  measure="""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1}).map(e=>({tag:e.tagName,id:e.id,classes:e.className,right:Math.round(e.getBoundingClientRect().right),width:Math.round(e.getBoundingClientRect().width)})).slice(0,15)})"""
  current=p.evaluate(measure)
  b=context(p.context.browser,baseline=True);q=b.new_page();q.set_viewport_size({'width':width,'height':900});ready(q,path);original=q.evaluate(measure)
  shot(p,'comparison-current-'+path.strip('/')+'-'+str(width));shot(q,'comparison-baseline-'+path.strip('/')+'-'+str(width));b.close()
  assert current==original,{'path':path,'width':width,'new_overflow':current,'baseline':original}
  report['baseline_findings'].append({'path':path,'width':width,'finding':'Pre-existing overflow, measured identical in original main and preview; no styling change in this positioning PR','current':current,'baseline':original})
 assert p.locator('footer a[href="/commercial-property-leasing"]').inner_text()=='Landlord Leasing',path
 assert p.locator('nav a[href="/commercial-property-leasing"]').text_content().strip()=='Landlord Leasing',path
 assert p.locator('.nav-toggle').count()==1,path
 assert p.locator('h1').evaluate('e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth+1}'),path
 report['checks'].append({'path':path,'width':width,'layout':'pass'})

def shot(p,name):
 p.evaluate("document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0)");p.wait_for_timeout(100)
 p.screenshot(path=str(OUT/(name+'.png')),full_page=True,animations='disabled')

def wait_preview():
 deadline=time.monotonic()+120
 while True:
  try:
   with urlopen(Request(ORIGIN+'/nav.v27.js',headers={'Cache-Control':'no-cache'}),timeout=15) as r:assert r.status==200 and r.read()==(ROOT/'nav.v27.js').read_bytes()
   with urlopen(Request(ORIGIN+'/commercial-property-leasing',headers={'Cache-Control':'no-cache'}),timeout=15) as r:
    body=r.read().decode();assert 'Existing standalone leasing appointments continue under their agreed terms.' in body
    assert 'noindex' in r.headers.get('X-Robots-Tag','').lower()
   return
  except Exception:
   if time.monotonic()>deadline:raise
   time.sleep(3)

def run(browser):
 c=context(browser);p=c.new_page()
 for path in PAGES:
  for width in [320,375,390,430,768,1024,1440]:
   p.set_viewport_size({'width':width,'height':900});ready(p,path);layout(p,path,width)
   if width in [375,1440]:shot(p,'preview-'+(path.strip('/') or 'home')+'-'+str(width))
 for path in EXTRA:
  for width in [375,1440]:
   p.set_viewport_size({'width':width,'height':900});ready(p,path);layout(p,path,width)
 # Desktop dropdown uses its existing focus-within behaviour.
 ready(p,'/');p.locator('nav a[href="/property-owners-investors"]').first.focus()
 expect(p.locator('nav a[href="/commercial-property-leasing"]')).to_be_visible()
 expect(p.locator('nav a[href="/commercial-property-leasing"]')).to_have_text('Landlord Leasing')
 # Actual owner entry path, with real keyboard navigation and unchanged routing.
 p.set_viewport_size({'width':375,'height':850});ready(p,'/')
 p.locator('.nav-toggle').click();expect(p.locator('.nav-toggle')).to_have_attribute('aria-expanded','true')
 link=p.locator('nav a[href="/property-owners-investors"]').first;link.focus();p.keyboard.press('Enter');p.wait_for_url(ORIGIN+'/property-owners-investors')
 p.locator('main a[href="/commercial-property-leasing"]').first.click();p.wait_for_url(ORIGIN+'/commercial-property-leasing')
 cta=p.locator('a[data-cta="leasing:hero"]');expect(cta).to_have_text('Discuss Leasing Support');expect(cta).to_have_attribute('href','/contact?service=leasing#form-card')
 cta.click();p.wait_for_url(ORIGIN+'/contact?service=leasing#form-card')
 expect(p.locator('form').first).to_be_visible();report['checks'].append({'journey':'home > owner hub > landlord leasing > existing contact form','result':'pass; no submission'})
 for path in ['/tenant-representation','/commercial-lease-negotiation-brisbane','/buyers-agency-owner-occupiers','/commercial-property-leasing']:
  ready(p,path)
  policy=p.locator('main a[href="/commercial-property-management#representation-and-conflicts"]').first
  policy.focus();p.keyboard.press('Enter');p.wait_for_url(ORIGIN+'/commercial-property-management#representation-and-conflicts')
  h=p.locator('#representation-and-conflicts h2');expect(h).to_be_visible();p.wait_for_timeout(250)
  assert h.bounding_box()['y']>=p.locator('header').bounding_box()['height']-2,(path,'sticky header obscures policy')
  expect(p.locator('#representation-and-conflicts')).to_contain_text('Before accepting or continuing')
  expect(p.locator('#representation-and-conflicts')).to_contain_text('Disclosure does not remove a conflict')
  report['checks'].append({'policy_entry':path,'result':'keyboard and anchor pass'})
 ready(p,'/commercial-property-leasing');d=p.locator('details').filter(has=p.locator('summary',has_text="Can you lease a property you don't manage?"))
 d.locator('summary').focus();p.keyboard.press('Enter');expect(d).to_have_attribute('open','');expect(d).to_contain_text('Existing standalone leasing appointments continue')
 p.keyboard.press('Space');assert d.get_attribute('open') is None
 # Booking parent and its fallback only. No provider requests, appointments or slots.
 ready(p,'/tenant-representation');booking=p.locator('main a[href="/book-a-call"]').first;booking.click();p.wait_for_url(ORIGIN+'/book-a-call');expect(p.locator('h1')).to_be_visible()
 report['checks'].append({'booking':'Existing parent loads; provider blocked deliberately; no slots selected or booking submitted'})
 # Static initial HTML remains usable and linked without JavaScript.
 n=context(browser,javascript=False);q=n.new_page()
 for path in PAGES:
  ready(q,path);assert len(q.locator('main').inner_text())>500;assert q.locator('footer a[href="/commercial-property-leasing"]').inner_text()=='Landlord Leasing'
 report['checks'].append({'no_javascript':'10 material pages retain initial HTML and footer links'})
 # Baseline visual references are local git snapshots, fulfilled in the browser.
 b=context(browser,baseline=True);z=b.new_page()
 for path in ['/','/property-owners-investors','/commercial-property-leasing','/commercial-property-management','/tenant-representation']:
  for width in [375,1440]:
   z.set_viewport_size({'width':width,'height':900});ready(z,path);shot(z,'baseline-'+(path.strip('/') or 'home')+'-'+str(width))
 for x in [c,n,b]:x.close()
 assert not report['writes'],report['writes']
 assert not report['page_errors'],report['page_errors']
 assert not report['asset_failures'],report['asset_failures']
try:
 if MIRROR:
  mirror,ORIGIN=start_mirror();report['browser_origin']=ORIGIN
 wait_preview()
 with sync_playwright() as pw:
  browser=getattr(pw,ENGINE).launch(headless=True);run(browser);browser.close()
except Exception as e:
 report['errors'].append(str(e));report['traceback']=traceback.format_exc();print(report['traceback'])
finally:
 (OUT/'report.json').write_text(json.dumps(report,indent=2))
 print(json.dumps({'engine':ENGINE,'mode':report['mode'],'checks':len(report['checks']),'blocked_requests':len(report['blocked']),'writes':report['writes'],'page_errors':report['page_errors'],'asset_failures':report['asset_failures'],'baseline_findings':report['baseline_findings'],'errors':report['errors']},indent=2))
if report['errors']:raise SystemExit(1)
