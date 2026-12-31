import json,os,pathlib,urllib.parse,re
from playwright.sync_api import sync_playwright
from check_all_guides_responsive import CHECK
root=pathlib.Path(os.environ['QA_ROOT']);engine=os.environ['ENGINE'];host=os.environ['PREVIEW_URL'].rstrip('/');base='https://b25fe4cc.represent-commercial.pages.dev'
slug='/cost-to-lease-commercial-property-brisbane';out=root/('results-'+engine);out.mkdir(exist_ok=True)
paths={'/',slug,'/commercial-property-leasing','/why-commercial-property-not-leasing','/how-to-choose-commercial-leasing-agent-brisbane','/how-to-market-commercial-property-for-lease-brisbane','/commercial-property-performance-review','/vacancy-vs-rent-reduction','/effective-rent','/commercial-property-faqs','/guides','/insights','/contact','/book-a-call','/how-do-i-find-commercial-premises-for-my-business-in-brisbane','/renew-or-relocate-commercial-premises-brisbane'}
origins={urllib.parse.urlsplit(x).netloc for x in (host,base)}
fontdir=root/'assets/fonts';font=(fontdir/'rc-local-fonts.v1.css').read_text()
booking='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr'
def context(b,w):
 c=b.new_context(viewport={'width':w,'height':844 if w<=430 else 1000},device_scale_factor=1,is_mobile=w<=430,has_touch=w<=430,reduced_motion='reduce',service_workers='block',timezone_id='Australia/Brisbane')
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com':
   o=urllib.parse.urlsplit(r.request.frame.url)
   return r.fulfill(status=200,content_type='text/css',body=font.replace('url(/assets/fonts/',f'url({o.scheme}://{o.netloc}/assets/fonts/'),headers={'access-control-allow-origin':'*'})
  if u.path.startswith('/assets/fonts/') and (fontdir/pathlib.Path(u.path).name).is_file():
   return r.fulfill(status=200,content_type='font/woff2',path=fontdir/pathlib.Path(u.path).name,headers={'access-control-allow-origin':'*'})
  if r.request.method=='GET' and u.netloc in origins and (u.path in paths or u.path.startswith(('/assets/','/cdn-cgi/scripts/')) or u.path.lower().endswith(('.css','.js','.png','.jpg','.jpeg','.webp','.svg','.ico','.woff','.woff2'))):
   return r.continue_()
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* mock for read-only QA */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA calendar mock. No appointment slots or submissions.</body></html>')
  return r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));return c,p,errors
def load(p,url,variant='normal',expand=True):
 r=p.goto(url,wait_until='domcontentloaded',timeout=45000);assert r and r.status==200,(url,r.status if r else None)
 if variant=='enlarged':p.add_style_tag(content='html{-webkit-text-size-adjust:125%;text-size-adjust:125%}')
 if variant=='zoom':p.add_style_tag(content='body{zoom:1.25}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 p.evaluate("async()=>{for(let y=0;y<document.body.scrollHeight;y+=Math.max(350,innerHeight-150)){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(r))}")
 return r
def snapshot(p):
 return {'total':p.locator('#ex-total').inner_text(),'cells':p.locator('#ex-grid i').count(),'grid':p.locator('#ex-grid').is_visible(),'week':p.locator('#ex-weeks').input_value(),'rent':p.locator('#ex-rent').input_value()}
def flows(p):
 cases=[('default',1000,8,'$8,000',8),('changed',1250,12,'$15,000',12),('zero',1250,0,'$0',0),('partial_weeks',1000,2.5,'$2,500',3),('cap',1000,600,'$520,000',52)]
 result={}
 for name,r,w,t,c in cases:
  p.locator('#ex-rent').fill(str(r));p.locator('#ex-weeks').fill(str(w))
  s=snapshot(p);assert s['total']==t and s['cells']==c and s['grid']==bool(c),(name,s)
  result[name]=s
 p.locator('#ex-rent').fill('1000');p.locator('#ex-weeks').fill('8');assert snapshot(p)==result['default']
 return result
def checks(p):
 assert p.locator('h1').count()==1 and p.locator('h1 .italic').inner_text()=='lease out commercial property?'
 stand=p.locator('.ar-stand').inner_text()
 for v in ['Owners leasing out commercial property should budget','13% plus GST for one to three years','14% plus GST for four years','15% plus GST for five years','excluding GST and lease incentives']:assert v in stand,v
 direct=p.locator('.dq-answer').inner_text()
 for v in ['no single industry-wide commission','$50,000','$6,500 plus $650 GST ($7,150 including GST)','at cost, with no mark-up','written appointment','other terms or renewals']:assert v in direct,v
 assert p.locator('.dq-answer a[href="/commercial-property-leasing#leasing-appointment"]').count()==1
 assert p.locator('#ex-total').inner_text()=='$8,000';assert p.locator('#ex-grid i').count()==8
 assert p.locator('main details[open]').count()==6
 for sel,dest,label in [('.guide-enquiry-invite a','#guide-enquiry','Discuss your lease costs'),('a[data-cta="cost-to-lease:mid"]','/commercial-property-performance-review','Request My Free Property Review'),('a[data-cta="cost-to-lease:strategy"]','#guide-form','Discuss your lease costs'),('.guide-enquiry .guide-booking-option a','/book-a-call','Book a Discovery Call')]:
  a=p.locator(sel);assert a.count()==1 and a.is_visible() and a.get_attribute('href')==dest and a.inner_text().strip()==label,(sel,dest,label)
  if dest=='/book-a-call':assert a.get_attribute('data-discovery-call')=='guide'
  a.focus();assert a.evaluate('(e)=>document.activeElement===e')
 assert p.locator('#guide-form').get_attribute('data-opportunity-type')=='Leasing Only'
 assert p.locator('#guide-form input[name=service_line]').input_value()=='Property Management & Leasing'
 assert p.locator('#guide-form input[name=enquiry_service]').input_value()=='Commercial Property Leasing'
 assert p.locator('#guide-form input[name=email][required]').count()==1
 assert p.locator('#guide-form input[name=first_name][required]').count()==1
 p.evaluate('document.activeElement.blur();scrollTo(0,0)')
def calculator_bounds(p):
 return p.evaluate("""() => {
 const box=document.querySelector('.lc-ex').getBoundingClientRect();
 const errors=[];
 for(const e of document.querySelectorAll('.lc-ex__in, .lc-ex__in input, .lc-ex__in span, .lc-ex__total span, .lc-ex__total b, .lc-weeks i')){
   const r=e.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   if(r.left<box.left-2||r.right>box.right+2||r.right>innerWidth+2)errors.push(e.id||e.textContent.trim()||e.className);
   if(e.tagName==='I' && e.scrollWidth>e.clientWidth+2)errors.push('clipped grid label '+e.textContent);
 }
 return errors;
 }""")
def capture(p,w,v):
 # Full document capture for all main sections; separate focused screenshots for readability.
 if p.evaluate('document.documentElement.scrollHeight')<=30000:
  p.screenshot(path=str(out/f'candidate-{w}-{v}-complete.png'),full_page=True,animations='disabled')
 else:
  regions=p.locator('main > section[data-screen-label="Article header"], main > section[data-screen-label="Direct answer"], .ar-toc, .ar > section.ar-sec, .ar > div.guide-enquiry-invite, #guide-enquiry, footer')
  for i in range(regions.count()):regions.nth(i).screenshot(path=str(out/f'candidate-{w}-{v}-part-{i:02}.png'),animations='disabled')
 for tag,sel in [('hero','.ar-hero'),('answer','.dq-answer'),('vacancy','#vacancy'),('close','#guide-enquiry')]:
  p.locator(sel).screenshot(path=str(out/f'{w}-{v}-{tag}.png'),animations='disabled')
def run(b):
 layouts=[];regression={};refs=[]
 for url,key in [(base+slug,'baseline'),(host+slug,'preview')]:
  c,p,errors=context(b,1440);load(p,url);regression[key]=flows(p);assert not errors,errors;c.close()
 assert regression['baseline']==regression['preview']
 (out/'regression.json').write_text(json.dumps(regression,indent=2))
 print('Vacancy calculator baseline/preview: five scenarios identical',flush=True)
 variants=[(w,v) for w in [320,375,390,393,430,768,1440] for v in (['normal','enlarged'] if w<=430 else ['normal'])]+[(320,'zoom'),(390,'zoom')]
 for w,v in variants:
  c,p,errors=context(b,w);load(p,host+slug,v);checks(p)
  # getBoundingClientRect is scaled by CSS zoom; clientWidth and offsetWidth are not.
  needle = 'r.right>b.left+p.clientWidth+2'
  assert needle in CHECK
  check = CHECK.replace(needle, 'r.right>b.left+p.clientWidth*(b.width/(p.offsetWidth||b.width))+2') if v=='zoom' else CHECK
  q=p.evaluate(check)
  q['errors']+=calculator_bounds(p)
  if w<=430:
   assert flows(p)==regression['baseline']
   q['errors']+=calculator_bounds(p)
   # Verify the longest regression total does not escape the example card.
   p.locator('#ex-weeks').fill('520')
   q['errors']+=calculator_bounds(p)
   p.locator('#ex-weeks').fill('8')
   p.evaluate('document.activeElement.blur();scrollTo(0,0)')
  q.update(expectedWidth=w,variant=v,pageerrors=errors)
  if q['width']!=w:q['errors'].append('viewport mismatch')
  layouts.append(q);print(w,v,q['errors'],q['clipped'],errors,flush=True)
  if (w,v) in [(1440,'normal'),(390,'normal'),(320,'zoom')]:capture(p,w,v)
  c.close()
 (out/'layouts.json').write_text(json.dumps(layouts,indent=2))
 for w in (1440,390):
  for dest in [slug,'/how-do-i-find-commercial-premises-for-my-business-in-brisbane','/renew-or-relocate-commercial-premises-brisbane']:
   c,p,errors=context(b,w);load(p,base+dest,expand=False)
   p.locator('.ar-hero').screenshot(path=str(out/f'reference-{dest[1:]}-{w}.png'))
   refs.append({'width':w,'page':dest,'errors':errors});assert not errors,errors;c.close()
  for dest in ['/', '/commercial-property-leasing','/guides','/insights','/commercial-property-performance-review','/vacancy-vs-rent-reduction','/contact','/book-a-call']:
   c,p,errors=context(b,w);load(p,host+dest,expand=False);assert p.locator('h1').count()==1,(dest,w)
   assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+2'),(dest,w)
   assert not errors,(dest,errors);c.close()
 c,p,errors=context(b,390);load(p,host+slug)
 p.locator('.guide-enquiry .guide-booking-option a').click();p.wait_for_url(host+'/book-a-call');assert p.locator('#discovery-load').is_visible()
 assert p.locator('a[data-discovery-call="calendar-fallback"]').get_attribute('href')==booking
 p.locator('#discovery-load').click();p.locator('#discovery-calendar iframe').wait_for(state='visible',timeout=15000)
 assert p.locator('#discovery-calendar iframe').get_attribute('src')==booking
 assert 'Choose a time' in p.locator('#discovery-status').inner_text()
 assert not errors,errors
 p.screenshot(path=str(out/'booking-mocked.png'),full_page=True);c.close()
 (out/'references.json').write_text(json.dumps(refs,indent=2))
 assert all(not a['errors'] and not a['clipped'] and not a['pageerrors'] for a in layouts),layouts
 print('Full guide checks, 14 configurations, comparative guide styles, relevant routes, mocked booking passed',flush=True)
if __name__=='__main__':
 with sync_playwright() as pw:
  b=getattr(pw,engine).launch(headless=True);run(b);b.close()
