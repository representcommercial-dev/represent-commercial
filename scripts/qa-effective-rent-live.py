import os, sys, re, json, math, pathlib, urllib.parse
from playwright.sync_api import sync_playwright
root=pathlib.Path(os.environ['QA_ROOT'])
candidate=os.environ.get('PREVIEW_URL','https://represent.au').rstrip('/')
base='https://aaeb7d91.represent-commercial.pages.dev';slug='/effective-rent';engine=os.getenv('ENGINE','chromium')
out=root/('results-'+engine);out.mkdir(exist_ok=True)
paths=['/','/effective-rent','/tenant-representation','/commercial-lease-negotiation-checklist-brisbane','/commercial-lease-incentives-brisbane','/how-to-negotiate-a-rent-free-period-commercial-lease','/how-to-negotiate-a-commercial-lease-fit-out-contribution','/occupancy-cost','/renewal-vs-relocation','/guides','/insights','/tools','/commercial-property-faqs','/contact','/book-a-call']
origins={urllib.parse.urlsplit(x).netloc for x in (candidate,base)}
fontdir=root/'assets/fonts'
font=(fontdir/'rc-local-fonts.v1.css').read_text()
booking='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr'
geom="""() => {const W=document.documentElement.clientWidth,errs=[],main=document.querySelector('main');
if(document.documentElement.scrollWidth>W+1)errs.push('page overflow '+document.documentElement.scrollWidth+' vs '+W);
const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&!e.closest('script,style,svg,noscript,.sr-only,[hidden]');
let walk=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);while(walk.nextNode()){let n=walk.currentNode,e=n.parentElement;if(!n.textContent.trim()||!vis(e)||e.closest('.table-scroll,.effective-example-scroll'))continue;
let r=document.createRange();r.selectNodeContents(n);for(let b of r.getClientRects()){if(b.width<1||b.height<1)continue;if(b.left<-1||b.right>W+1)errs.push('viewport '+n.textContent.trim().slice(0,80));
let a=e;while(a&&a!==document.body){let s=getComputedStyle(a),c=a.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(s.overflowX)&&c.width>4&&(b.left<c.left-2||b.right>c.right+2)){errs.push('clipped '+n.textContent.trim().slice(0,65)+' by '+a.className);break}a=a.parentElement}
}}
for(const el of main.querySelectorAll('.card,.calc-col,.field,.input-shell,.result-stats,.lead-card,.effective-example-figure,.effective-example-scroll,.guide-bullets,.table-scroll')){if(!vis(el))continue;let b=el.getBoundingClientRect();if(b.left<-1||b.right>W+1)errs.push('box overflow '+el.className+' '+b.left+' '+b.right)}
const fig=main.querySelector('.effective-example-figure'),cap=fig.querySelector('figcaption');if(Math.abs(cap.getBoundingClientRect().width-fig.getBoundingClientRect().width)>3)errs.push('caption not full width');
for(const a of main.querySelectorAll('.guide-bullets')){const s=getComputedStyle(a);if(parseFloat(s.paddingInlineStart)!==28||s.listStyleType!=='disc'||s.listStylePosition!=='outside')errs.push('list styling');for(const li of a.children){let k=getComputedStyle(li);if(k.display!=='list-item'||parseFloat(k.paddingInlineStart)!==4||parseFloat(k.marginBottom)!==8)errs.push('list indentation');}}
for(const s of main.querySelectorAll('.stat__v')){if(s.scrollWidth>s.clientWidth+1)errs.push('stat overflow '+s.textContent)}
for(const a of main.querySelectorAll('button.reset-btn,button.lead-btn,.fold>summary,.grp>summary,.calculator-booking a,#rent-seg button')){let b=a.getBoundingClientRect();if(!vis(a)||b.height<43.5||b.left<-1||b.right>W+1)errs.push('control geometry '+a.className+' '+b.height)}
return [...new Set(errs)].slice(0,50)}"""
def context(b,w):
 c=b.new_context(viewport={'width':w,'height':900 if w>=768 else 844}, device_scale_factor=1,is_mobile=w<768,has_touch=w<768,reduced_motion='reduce',timezone_id='Australia/Brisbane',service_workers='block')
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com':
   origin=urllib.parse.urlsplit(r.request.frame.url);body=font.replace('url(/assets/fonts/',f'url({origin.scheme}://{origin.netloc}/assets/fonts/')
   return r.fulfill(status=200,content_type='text/css',body=body,headers={'access-control-allow-origin':'*'})
  if u.path.startswith('/assets/fonts/') and (fontdir/pathlib.Path(u.path).name).is_file():
   return r.fulfill(status=200,content_type='font/woff2',path=fontdir/pathlib.Path(u.path).name,headers={'access-control-allow-origin':'*'})
  if u.netloc in origins and r.request.method=='GET' and (u.path in paths or u.path.startswith(('/assets/','/cdn-cgi/scripts/')) or u.path.lower().endswith(('.css','.js','.png','.jpg','.jpeg','.webp','.svg','.ico','.woff','.woff2'))):
   return r.continue_()
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* mock; no external traffic */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA calendar mock; no submissions.</body></html>')
  return r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 return c,p,errors
def load(p,url,zoom=1,expand=True):
 res=p.goto(url,wait_until='domcontentloaded',timeout=45000);assert res and res.status==200,(url,res.status if res else None)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 if url.endswith(slug):p.wait_for_function("document.querySelectorAll('#yr-rows tr').length===5 && document.querySelector('#r-main').textContent!=='$0'")
 return res
IDS=['area','term','face','rev','og','free','abate','contrib','other','disc']
DEFAULT=[1200,5,185,3.5,48,8,0,180000,0,7]
EXAMPLE=[1000,5,100,0,0,6,0,0,0,0]
CASES=[('default',DEFAULT,'net'),('worked',EXAMPLE,'net'),('no_incentives',[1000,5,100,0,25,0,0,0,0,0],'net'),
 ('gross',[1000,5,140,0,25,6,0,0,0,0],'gross'),('reviews_combined_discount',[1100,7,215,3.5,45,5,3,75000,15000,7],'net'),
 ('gross_reviews_discount',[1100,7,260,3.5,45,5,3,75000,15000,7],'gross'),
 ('excess_free',[1000,1,100,0,25,18,0,0,0,0],'net'),('fractional_term',[500,5.6,200,2.5,30,3.5,2,20000,0,5],'net')]
def chg(p,values,basis):
 p.locator('#rent-seg [data-rent="net"]').click()
 for k,v in zip(IDS,values):p.locator('#'+k).fill(str(v))
 p.locator(f'#rent-seg [data-rent="{basis}"]').click()
def snap(p):
 ids='g-face g-inc r-head lab-main lab-term r-main r-interp r-cross r-face r-eff s-incpc s-incval s-effpa lab-effpa s-pv k-free k-abate lab-abate k-contrib k-other k-inc lab-ways lab-x-face lab-x-gross lab-x-eff lab-x-effgross k-x-face k-x-gross k-x-eff k-x-effgross k-x-gap lab-face rent-hint'.split()
 v={k:p.locator('#'+k).text_content() for k in ids}
 for k in ['yr-rows','term-rows']:v[k]=p.locator('#'+k+' tr').evaluate_all("(rows)=>rows.map(r=>[...r.cells].map(c=>c.textContent))")
 v['og-visible']=p.locator('#f-og').is_visible()
 v['net-pressed']=p.locator('[data-rent="net"]').get_attribute('aria-pressed')
 return v
def money(x):return ('−' if x<0 else '')+'$'+format(abs(math.floor(x+0.5)),',d')
def expected(v,basis,result):
 area,term,face,rev,og,free,abate,contrib,other,disc=v;N=max(1,min(25,math.floor(term+0.5)));annual=area*face;ds=1+disc/100
 total=sum(annual*(1+rev/100)**i for i in range(N));inc=annual*free/12+annual*abate/100*N+contrib+other
 true=(total-inc)/N/area
 assert result['r-main']==money(true),(v,result['r-main'],true)
 assert result['k-inc']==money(inc),(v,result['k-inc'],inc)
 assert result['og-visible']==(basis=='net') and result['net-pressed']==('true' if basis=='net' else 'false')
 assert len(result['yr-rows'])==N and len(result['term-rows'])==4
 remain=annual*free/12;pv=-(contrib+other)/ds**.5;cum=0
 for i,row in enumerate(result['yr-rows']):
  f=annual*(1+rev/100)**i;ab=min(annual*abate/100,f);deduct=min(remain,f-ab);remain-=deduct;pay=f-ab-deduct;cum+=pay
  assert (row[1],row[3],row[5])==(money(f),money(pay),money(cum)),(v,i,row,f,pay,cum)
  pv+=pay/ds**(i+.5)
 ann=sum(ds**(-(i+.5)) for i in range(N))
 assert result['s-pv']==money(pv/ann/area),(v,result['s-pv'],pv/ann/area)
 if basis=='net':assert result['k-x-effgross']==money(true+og)+'/m²',(v,result['k-x-effgross'])
 if remain>1:assert 'exceeds the rent payable' in result['r-cross']
def run(b):
 results={};basevals={};errorsall=[]
 c,p,errors=context(b,1440);load(p,base+slug)
 for label,v,basis in CASES:
  chg(p,v,basis);basevals[label]=snap(p);expected(v,basis,basevals[label])
 assert not errors,errors
 c.close();print('BASELINE PASS',flush=True)
 c,p,errors=context(b,1440);r=load(p,candidate+slug)
 assert p.locator('.cg .guide-bullets').count()==1
 assert p.locator('h1 .italic').inner_text().lower()=='after the incentive?'
 assert p.locator('section.section--hero .lede').inner_text().startswith('Effective rent is the average annual rent per square metre')
 assert len(p.locator('.effective-example-scroll tr').all())==4
 for label,v,basis in CASES:
  chg(p,v,basis);results[label]=snap(p);assert results[label]==basevals[label],(label,results[label],basevals[label]);expected(v,basis,results[label])
 p.locator('#reset-btn').click();assert snap(p)==basevals['default']
 assert p.locator('#effective-rent-email').evaluate('(e)=>e.required && e.type==="email" && !e.checkValidity()')
 assert p.locator('#lead-btn').inner_text()=='Discuss the Deal'
 assert p.locator('.calculator-booking a').get_attribute('href')=='/book-a-call'
 assert not errors,errors
 c.close()
 (out/'regression.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));print('REGRESSION PASS: 8 cases; reset/form/booking',flush=True)
 layouts=[]
 for w,z in [(1440,1),(1024,1),(768,1),(430,1),(393,1),(390,1),(375,1),(320,1),(390,1.25),(320,1.25)]:
  c,p,errors=context(b,w);r=load(p,candidate+slug,z);errs=p.evaluate(geom);print(f'LAYOUT {w} {z}: {errs}',flush=True)
  for region in p.locator('.table-scroll,.effective-example-scroll').all():
   assert region.evaluate('(e)=>e.scrollWidth>=e.clientWidth && ["auto","scroll"].includes(getComputedStyle(e).overflowX)')
   assert region.get_attribute('tabindex')=='0'
  layouts.append({'width':w,'zoom':z,'issues':errs,'pageerrors':errors,'title':p.title()})
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   for tag,selector in [('hero','section.section--hero'),('input','.calc-grid > .card'),('result','.result-card'),('mini','.mini-grid'),('schedules','.table-card'),('method','.fold--method'),('guidance','.cg'),('lead','.calc-cta')]:
    p.locator(selector).screenshot(path=str(out/f'{w}-{z}-{tag}.png'),timeout=15000)
  c.close()
 (out/'layouts.json').write_text(json.dumps(layouts,indent=2))
 assert all(not x['issues'] and not x['pageerrors'] for x in layouts),layouts
 print('ALL LAYOUTS PASS',flush=True)
if __name__=='__main__':
 with sync_playwright() as p:
  b=getattr(p,engine).launch(**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox','--ignore-certificate-errors']} if engine=='chromium' and os.getenv('LOCAL') else {}))
  run(b);b.close()
