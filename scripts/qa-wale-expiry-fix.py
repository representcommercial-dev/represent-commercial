import json, os, pathlib, re, sys, urllib.parse
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
root=pathlib.Path(os.environ['QA_ROOT']); engine=os.environ['ENGINE']; candidate=os.environ['PREVIEW_URL'].rstrip('/'); base='https://represent.au'; slug='/wale-calculator'
out=root/('results-'+engine);out.mkdir(exist_ok=True)
public={'/','/wale-calculator','/commercial-asset-management','/buyers-agency-investors','/commercial-lease-expiry-management-queensland','/commercial-property-performance-review','/commercial-property-management','/commercial-property-faqs','/insights','/guides','/tools','/lease-vs-buy','/contact','/book-a-call','/tenant-representation'}
origins={urllib.parse.urlsplit(x).netloc for x in (candidate,base)}
booking='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr'
font=(root/'assets/fonts/rc-local-fonts.v1.css').read_text()
geom="""() => {const W=document.documentElement.clientWidth,errs=[],main=document.querySelector('main');
if(document.documentElement.scrollWidth>W+1)errs.push('page overflow '+document.documentElement.scrollWidth+' vs '+W);
const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&!e.closest('script,style,svg,noscript,.sr-only,[hidden]');
let walk=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);while(walk.nextNode()){let n=walk.currentNode,e=n.parentElement;if(!n.textContent.trim()||!vis(e)||e.closest('.table-scroll,.wale-example-scroll'))continue;
let r=document.createRange();r.selectNodeContents(n);for(let b of r.getClientRects()){if(b.width<1||b.height<1)continue;if(b.left<-1||b.right>W+1)errs.push('viewport '+n.textContent.trim().slice(0,80));
let a=e;while(a&&a!==document.body){let s=getComputedStyle(a),c=a.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(s.overflowX)&&c.width>4&&(b.left<c.left-2||b.right>c.right+2)){errs.push('clipped '+n.textContent.trim().slice(0,65)+' by '+a.className);break}a=a.parentElement}
}}
for(const el of main.querySelectorAll('.card,.calc-col,.sched-row,.input-shell,.result-stats,.prof-row,.wale-example-figure,.lead-card')){if(!vis(el))continue;let b=el.getBoundingClientRect();if(b.left<-1||b.right>W+1)errs.push('box overflow '+el.className+' '+b.left+' '+b.right)}
const cap=main.querySelector('#wale-example-caption'),fig=main.querySelector('.wale-example-figure');if(Math.abs(cap.getBoundingClientRect().width-fig.getBoundingClientRect().width)>3)errs.push('caption not full width');
for(const a of main.querySelectorAll('.guide-bullets')){const s=getComputedStyle(a);if(parseFloat(s.paddingInlineStart)!==28||s.listStyleType!=='decimal'||s.listStylePosition!=='outside')errs.push('list styling');for(const li of a.children){let k=getComputedStyle(li);if(k.display!=='list-item'||parseFloat(k.paddingInlineStart)!==4)errs.push('list indentation');}}
for(const a of main.querySelectorAll('button.add-row,button.row-del,button.reset-btn,button.lead-btn,.fold>summary')){let b=a.getBoundingClientRect();if(!vis(a)||b.height<43.5||b.left<-1||b.right>W+1)errs.push('control geometry '+a.className+' '+b.height)}
return [...new Set(errs)].slice(0,30)}"""
def context(b,w):
 c=b.new_context(viewport={'width':w,'height':900 if w>=768 else 844},device_scale_factor=1,is_mobile=w<768,has_touch=w<768,reduced_motion='reduce',timezone_id='Australia/Brisbane',service_workers='block')
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com':
   origin=urllib.parse.urlsplit(r.request.frame.url); body=font.replace('url(/assets/fonts/',f'url({origin.scheme}://{origin.netloc}/assets/fonts/')
   return r.fulfill(status=200,content_type='text/css',body=body,headers={'access-control-allow-origin':'*'})
  if r.request.method=='GET' and u.netloc in origins and (u.path in public or u.path.startswith(('/assets/','/cdn-cgi/scripts/')) or u.path.lower().endswith(('.css','.js','.png','.jpg','.jpeg','.webp','.svg','.ico','.woff','.woff2'))):return r.continue_()
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* mock; no external traffic */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA calendar mock, no appointment slots or submissions.</body></html>')
  return r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 # deterministic synthetic calculation date shared with baseline, never a real lease schedule
 p.clock.set_fixed_time(datetime(2027,1,1,12,0,tzinfo=timezone.utc))
 return c,p,errors
def load(p,url,zoom=1,expand=True):
 res=p.goto(url,wait_until='domcontentloaded',timeout=45000);assert res and res.status==200,(url,res.status if res else None)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 if url.endswith(slug):p.wait_for_function("document.querySelectorAll('.sched-row').length===3 && document.querySelector('#r-count').textContent==='3'")
def snapshot(p):
 ids=['r-wale','r-income','r-count','r-excl','r-interp','r-next','s-12','s-36','s-top','p-count','p-avg','p-first','p-last','p-income','prof','detail-rows']
 return {x:p.locator('#'+x).inner_text() for x in ids}
def row(p,i,name,rent,exp):
 e=p.locator('.sched-row').nth(i);e.locator('.r-name').fill(name);e.locator('.r-rent').fill(rent);e.locator('.r-exp').fill(exp)
def get_bands(p):
 return {p.locator('.prof-k').nth(i).text_content().strip():p.locator('.prof-v').nth(i).inner_text().splitlines()[0].strip() for i in range(p.locator('.prof-k').count())}
def reconcile(bands, expected):
 assert abs(sum(float(v.replace('%','')) for v in bands.values())-expected)<.01,bands
def regression(p,corrected,w):
 s={'default':snapshot(p)}
 assert s['default']['r-count']=='3' and s['default']['p-income']=='$245,000'
 p.locator('.row-del').last.click()
 p.locator('#asat').fill('2027-01-01');row(p,0,'Tenant A','300000','2032-01-01');row(p,1,'Tenant B','100000','2028-01-01')
 s['worked']=snapshot(p)
 assert [s['worked'][k] for k in ('r-wale','p-income','s-12','s-36','s-top')]==['4.00','$400,000','25.0%','25.0%','75.0%'],s['worked']
 p.locator('.sched-row').nth(0).locator('.r-exp').fill('2031-01-01');p.locator('.sched-row').nth(1).locator('.r-exp').fill('2031-01-01')
 s['same_expiry']=snapshot(p);assert s['same_expiry']['r-wale']=='4.00' and s['same_expiry']['s-12']=='0.0%' and '100.0%' in s['same_expiry']['prof']
 p.locator('.sched-row').nth(0).locator('.r-exp').fill('2032-01-01');p.locator('.sched-row').nth(1).locator('.r-exp').fill('2026-01-01')
 s['already_expired']=snapshot(p)
 assert [s['already_expired'][k] for k in ('r-wale','s-12','s-top')]==['3.75','25.0%','75.0%'],s['already_expired']
 # Verify the real legacy error and corrected allocation independently.
 bands=get_bands(p)
 assert bands['Expired / holding over']=='25.0%' and bands['0 – 1 yr']==('0.0%' if corrected else '25.0%'),bands
 assert bands['3 – 5 yrs']=='75.0%',bands
 reconcile(bands,100.0 if corrected else 125.0)
 if corrected:
  p.locator('#prof').screenshot(path=str(out/f'expired-profile-{w}.png'))
  p.locator('.result-card').screenshot(path=str(out/f'expired-results-{w}.png'))
  assert not p.evaluate(geom),p.evaluate(geom)
 s['already_expired_bands']=bands
 # Exact calculation date is expired in the existing detail table.
 row(p,1,'Tenant B','100000','2027-01-01')
 s['same_day']=snapshot(p);bands=get_bands(p)
 assert s['same_day']['r-wale']=='3.75' and 'expired' in s['same_day']['detail-rows'].lower()
 assert bands.get('Expired / holding over','0.0%')==('25.0%' if corrected else '0.0%') and bands['0 – 1 yr']==('0.0%' if corrected else '25.0%'),bands
 reconcile(bands,100.0)
 s['same_day_bands']=bands
 row(p,1,'Tenant B','100000','2027-01-02')
 s['tomorrow']=snapshot(p);bands=get_bands(p);assert bands['0 – 1 yr']=='25.0%' and 'Expired / holding over' not in bands,bands
 reconcile(bands,100.0)
 row(p,0,'Tenant A','300000','2026-01-01');row(p,1,'Tenant B','100000','2027-01-01')
 s['all_expired']=snapshot(p);bands=get_bands(p)
 assert s['all_expired']['r-wale']=='0.00' and s['all_expired']['s-12']=='100.0%' and s['all_expired']['s-36']=='100.0%'
 assert bands['Expired / holding over']==('100.0%' if corrected else '75.0%') and bands['0 – 1 yr']==('0.0%' if corrected else '100.0%'),bands
 reconcile(bands,100.0 if corrected else 175.0)
 s['all_expired_bands']=bands
 row(p,0,'Tenant A','300000','2032-01-01');row(p,1,'Tenant B','100000','2026-01-01')
 p.locator('#add-row').click();assert p.locator('.sched-row').count()==3
 row(p,2,'Incomplete','','');s['incomplete']=snapshot(p);assert s['incomplete']['r-count']=='2' and '1 incomplete row excluded' in s['incomplete']['r-excl']
 p.locator('.row-del').last.click()
 p.locator('.row-del').last.click();p.locator('.row-del').last.click()
 s['empty']=snapshot(p);assert s['empty']['r-wale']=='0.00' and s['empty']['r-count']=='0'
 p.locator('#reset-btn').click();s['reset']=snapshot(p);assert s['reset']==s['default']
 assert p.locator('form#lead-form input[type=email][required]').count()==1
 assert not p.locator('#lead-form').evaluate('(e)=>e.checkValidity()')
 p.locator('#wale-calculator-email').fill('qa@example.invalid');assert p.locator('#lead-form').evaluate('(e)=>e.checkValidity()')
 return s
def candidate_checks(p):
 assert p.locator('h1').count()==1 and p.locator('h1 span.italic').inner_text()=='WALE calculator'
 assert p.locator('.lede').inner_text().startswith('Weighted average lease expiry (WALE) is')
 e=p.locator('#interpreting-wale');assert e.locator('ol.guide-bullets>li').count()==3
 for link in ['/commercial-asset-management#asset-report-example','/buyers-agency-investors#what-nick-assesses','/commercial-lease-expiry-management-queensland','/commercial-property-performance-review']:
  assert e.locator(f'a[href="{link}"]').count()==1,link
 for v in ('$300,000','$100,000','$400,000','4.00 years WALE'):assert v in p.locator('.rc-example-table').inner_text(),v
 assert p.locator('.rc-example-table').get_attribute('aria-labelledby')=='wale-example-caption'
 for sel in ('.wale-example-scroll','.table-scroll'):
  t=p.locator(sel);assert t.get_attribute('tabindex')=='0'
  t.focus();assert t.evaluate('(e)=>document.activeElement===e')
  if t.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
   t.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert t.evaluate('(e)=>e.scrollLeft>0')
   t.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('.rc-example-table tbody td:nth-child(2)').evaluate_all("""cells=>cells.every(e=>{let r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1})""")
 assert 'one band only' in p.locator('#prof+ p').inner_text() and 'on or before the calculation date' in p.locator('#prof+ p').inner_text()
 assert p.locator('#lead-form button[type=submit]').inner_text()=='Discuss Your Portfolio'
 p.evaluate('document.activeElement.blur();scrollTo(0,0)')
report=[];scenarios={}
with sync_playwright() as pw:
 b=getattr(pw,engine).launch(headless=True)
 for w,z in [(1440,1),(768,1),(430,1),(390,1),(375,1),(320,1),(390,1.25),(320,1.25)]:
  c,p,errors=context(b,w);load(p,candidate+slug,z);candidate_checks(p);issues=p.evaluate(geom)+errors
  if w<=460:
   assert p.locator('.sched-row').first.locator('.input-shell').nth(2).evaluate('(e)=>e.getBoundingClientRect().width >= e.parentElement.getBoundingClientRect().width-1'), 'narrow date does not span whole tenancy row'
  report.append({'width':w,'zoom':z,'errors':issues});print('geometry',w,z,issues,flush=True)
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   p.screenshot(path=str(out/f'full-{w}-{z}.png'),full_page=True)
   for label,sel in [('hero','.section--hero'),('schedule','.calc-grid>.calc-col:first-child>.card:first-child'),('profile','.calc-grid>.calc-col:first-child>.card:nth-child(2)'),('results','.result-card'),('detail','.table-card'),('example','#how-to-calculate-wale'),('evidence','#interpreting-wale'),('method','.fold--method'),('enquiry','.calc-cta')]:
    p.locator(sel).screenshot(path=str(out/f'{label}-{w}-{z}.png'))
   for label,sel in [('static','.wale-example-scroll'),('dynamic','.table-scroll')]:
    t=p.locator(sel)
    if t.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
     t.evaluate('(e)=>e.scrollLeft=e.scrollWidth');t.screenshot(path=str(out/f'{label}-right-{w}-{z}.png'));t.evaluate('(e)=>e.scrollLeft=0')
  c.close()
 for w in (1440,390):
  vals=[]
  for name,url in [('baseline',base),('candidate',candidate)]:
   c,p,errors=context(b,w);load(p,url+slug);vals.append(regression(p,name=='candidate',w));assert not errors,errors
   c.close()
  for k in vals[0]:
   if k.endswith('_bands'):continue
   if k in ('already_expired','same_day','all_expired','incomplete'):
    assert {x:v for x,v in vals[0][k].items() if x!='prof'}=={x:v for x,v in vals[1][k].items() if x!='prof'},(w,k,'non-profile regression')
   else:assert vals[0][k]==vals[1][k],(w,k,'baseline regression')
  scenarios[str(w)]={'baseline':vals[0],'candidate':vals[1]}
  print('baseline/candidate match outside expiry bands',w,'worked WALE',vals[1]['worked']['r-wale'],'legacy/corrected expired profile',vals[0]['already_expired_bands'],vals[1]['already_expired_bands'],flush=True)
 for w in (1440,390):
  for path in ['/','/commercial-asset-management','/buyers-agency-investors','/commercial-lease-expiry-management-queensland','/commercial-property-performance-review','/insights','/guides','/tools','/lease-vs-buy','/contact','/book-a-call']:
   c,p,errors=context(b,w);load(p,candidate+path,expand=False);assert p.locator('h1').count()==1,(path,w);assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),(path,w,'overflow');assert not errors,(path,w,errors);c.close()
 b.close()
(out/'report.json').write_text(json.dumps({'geometry':report,'regressions':scenarios,'note':'Expired and calculation-date rows allocated once in candidate; all non-profile results preserved.'},indent=2))
if any(x['errors'] for x in report):sys.exit(1)
