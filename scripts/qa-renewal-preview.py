import json,os,pathlib,re,sys,urllib.parse,math
from playwright.sync_api import sync_playwright
root=pathlib.Path(os.environ['QA_ROOT']);engine=os.environ['ENGINE'];candidate=os.environ['PREVIEW_URL'].rstrip('/');base='https://represent.au';slug='/renewal-vs-relocation'
out=root/('results-'+engine);out.mkdir(exist_ok=True)
paths=['/','/renewal-vs-relocation','/renew-or-relocate-commercial-premises-brisbane','/tenant-representation','/occupancy-cost','/effective-rent','/guides','/insights','/tools','/commercial-property-faqs','/contact','/book-a-call','/how-much-does-a-commercial-buyers-agent-cost-brisbane']
origins={urllib.parse.urlsplit(x).netloc for x in (candidate,base)}
font=(root/'assets/fonts/rc-local-fonts.v1.css').read_text()
booking='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr'
geom="""() => {const W=document.documentElement.clientWidth,errs=[],main=document.querySelector('main');
if(document.documentElement.scrollWidth>W+1)errs.push('page overflow '+document.documentElement.scrollWidth+' vs '+W);
const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&!e.closest('script,style,svg,noscript,.sr-only,[hidden]');
let walk=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);while(walk.nextNode()){let n=walk.currentNode,e=n.parentElement;if(!n.textContent.trim()||!vis(e)||e.closest('.table-scroll,.renewal-example-scroll'))continue;
let r=document.createRange();r.selectNodeContents(n);for(let b of r.getClientRects()){if(b.width<1||b.height<1)continue;if(b.left<-1||b.right>W+1)errs.push('viewport '+n.textContent.trim().slice(0,80));
let a=e;while(a&&a!==document.body){let s=getComputedStyle(a),c=a.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(s.overflowX)&&c.width>4&&(b.left<c.left-2||b.right>c.right+2)){errs.push('clipped '+n.textContent.trim().slice(0,65)+' by '+a.className);break}a=a.parentElement}
}}
for(const el of main.querySelectorAll('.card,.calc-col,.field,.input-shell,.result-stats,.lead-card,.rc-static-example,.renewal-example-figure,.renewal-example-scroll,.guide-bullets')){if(!vis(el))continue;let b=el.getBoundingClientRect();if(b.left<-1||b.right>W+1)errs.push('box overflow '+el.className+' '+b.left+' '+b.right)}
const fig=main.querySelector('.renewal-example-figure'),cap=fig.querySelector('figcaption');if(Math.abs(cap.getBoundingClientRect().width-fig.getBoundingClientRect().width)>3)errs.push('caption not full width');
for(const a of main.querySelectorAll('.guide-bullets')){const s=getComputedStyle(a);if(parseFloat(s.paddingInlineStart)!==28||s.listStyleType!=='decimal'||s.listStylePosition!=='outside')errs.push('list styling');for(const li of a.children){let k=getComputedStyle(li);if(k.display!=='list-item'||parseFloat(k.paddingInlineStart)!==4)errs.push('list indentation');}}
for(const a of main.querySelectorAll('button.reset-btn,button.lead-btn,.fold>summary,.grp>summary,.calculator-booking a')){let b=a.getBoundingClientRect();if(!vis(a)||b.height<43.5||b.left<-1||b.right>W+1)errs.push('control geometry '+a.className+' '+b.height)}
return [...new Set(errs)].slice(0,50)}"""
def context(b,w):
 c=b.new_context(viewport={'width':w,'height':900 if w>=768 else 844},device_scale_factor=1,is_mobile=w<768,has_touch=w<768,reduced_motion='reduce',timezone_id='Australia/Brisbane',service_workers='block')
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com':
   origin=urllib.parse.urlsplit(r.request.frame.url);body=font.replace('url(/assets/fonts/',f'url({origin.scheme}://{origin.netloc}/assets/fonts/')
   return r.fulfill(status=200,content_type='text/css',body=body,headers={'access-control-allow-origin':'*'})
  if r.request.method=='GET' and u.netloc in origins and (u.path in paths or u.path.startswith(('/assets/','/cdn-cgi/scripts/')) or u.path.lower().endswith(('.css','.js','.png','.jpg','.jpeg','.webp','.svg','.ico','.woff','.woff2'))):return r.continue_()
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* mock; no external traffic */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA calendar mock; no real appointment slots or submissions.</body></html>')
  return r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 return c,p,errors
def load(p,url,zoom=1,expand=True):
 res=p.goto(url,wait_until='domcontentloaded',timeout=45000);assert res and res.status==200,(url,res.status if res else None)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 if url.endswith(slug):p.wait_for_function("document.querySelectorAll('#yr-rows tr').length===5 && document.querySelector('#k-r-total').textContent!=='$0'")
IDS=['term','rev','curarea','r-rent','r-og','r-inc','r-cap','n-area','n-rent','n-og','n-inc','n-fit','n-move','n-mg','n-overlap']
DEFAULT=[5,3.5,1200,182,48,2,45000,1150,168,44,8,380000,65000,85000,2]
EXAMPLE=[5,0,500,240,0,1.5,10000,500,210,0,6,85000,20000,30000,0]
DIFF=[7,3.25,1000,185,48,2,10000,900,140,40,5,65000,12000,15000,2]
RELOC=[5,0,500,240,0,0,10000,500,180,0,6,10000,5000,10000,0]
LEVEL=[5,0,500,200,30,0,0,500,200,30,0,0,0,0,0]
NEAR_BASE=[1,0,1,100,0,0,0,1,100,0,0,0,0,0,0]
def near(rent):
 v=NEAR_BASE.copy();v[8]=rent;return v
INTERMEDIATE=[2,0,1,100,0,0,10,1,110,0,0,0,0,0,0]
FINAL_TIE=EXAMPLE.copy();FINAL_TIE[11]=72500
CASES=[('default',DEFAULT),('worked',EXAMPLE),('different_areas_reviews_overlap',DIFF),('relocation_cheaper',RELOC),('equal_cost',LEVEL),
 ('near_positive',near(100.6)),('near_negative',near(99.4)),('one_dollar_positive',near(101)),('one_dollar_negative',near(99)),('intermediate_tie',INTERMEDIATE),('mixed_final_tie',FINAL_TIE)]
def chg(p,values):
 for k,v in zip(IDS,values):p.locator('#'+k).fill(str(v))
def snap(p):
 ids=['g-renew','g-upfront','r-head','r-label','r-main','r-interp','r-cross','r-renew','r-reloc','s-rm2','s-nm2','s-upfront','s-be','k-r-gross','k-r-inc','k-r-cap','k-r-total','k-n-gross','k-n-inc','k-n-cap','k-n-over','k-n-total','yr-rows']
 v={k:p.locator('#'+k).text_content() for k in ids if k!='yr-rows'}
 v['rows']=p.locator('#yr-rows tr').evaluate_all("(rows)=>rows.map(r=>[...r.cells].map(c=>c.textContent))")
 return v
def money(x):return ('−' if x<0 else '')+'$'+format(math.floor(abs(x)+0.5),',d')
def expected(values):
 N,rev,ca,rr,ro,ri,rc,na,nr,no,ni,nf,nm,ng,ov=values
 N=max(1,min(25,int(N+0.5)));S=sum((1+rev/100)**j for j in range(N))
 rg=ca*(rr+ro)*S; riv=ri/12*ca*rr;rt=rg-riv+rc
 ncap=nf+nm+ng;over=ov/12*ca*(rr+ro);gross=na*(nr+no)*S;niv=ni/12*na*nr;nt=gross-niv+ncap+over
 denom=na*(S-ni/12);be=nr-(nt-rt)/denom if denom>0 else 0
 return {'k-r-gross':money(rg),'k-r-inc':'('+money(riv)+')','k-r-cap':money(rc),'k-r-total':money(rt),'k-n-gross':money(gross),'k-n-inc':'('+money(niv)+')','k-n-cap':money(ncap),'k-n-over':money(over),'k-n-total':money(nt),'s-be':money(be),'r-label':'The two options are level' if abs(nt-rt)<1 else ('Renewing costs less' if nt>rt else 'Relocating costs less')}
def signed_differences(values):
 N,rev,ca,rr,ro,ri,rc,na,nr,no,ni,nf,nm,ng,ov=values
 cum=0;rows=[]
 for i in range(N):
  r=ca*(rr+ro)*(1+rev/100)**i+((rc-ri/12*ca*rr) if i==0 else 0)
  n=na*(nr+no)*(1+rev/100)**i+((nf+nm+ng+ov/12*ca*(rr+ro)-ni/12*na*nr) if i==0 else 0)
  cum+=n-r;rows.append(cum)
 return rows
def assert_display(v,values):
 diffs=signed_differences(values)
 for row,d in zip(v['rows'],diffs):
  assert row[-1]==('Level' if abs(d)<1 else 'Renewal' if d>0 else 'Relocation'),(values,row,d)
 if abs(diffs[-1])<1:
  assert v['r-label']=='The two options are level',v
  assert 'in favour of' not in v['r-interp'],v
  assert ('with no cost difference' if diffs[-1]==0 else 'with a cost difference of less than $1') in v['r-interp'],v
 else:
  assert ('in favour of renewing' if diffs[-1]>0 else 'in favour of relocating') in v['r-interp'],v
def regression(p,is_candidate):
 s={}
 for name,values in CASES:
  if name!='default':chg(p,values)
  v=snap(p);e=expected(values)
  for k,vv in e.items():assert v[k]==vv,(name,k,v[k],vv)
  assert p.locator('#yr-rows tr').count()==values[0]
  if is_candidate:assert_display(v,values)
  s[name]=v
 assert s['worked']['k-r-total']=='$595,000' and s['worked']['k-n-total']=='$607,500'
 p.locator('#reset-btn').click();s['reset']=snap(p);assert s['reset']==s['default']
 assert p.locator('form#lead-form input[type=email][required]').count()==1
 assert not p.locator('#lead-form').evaluate('(e)=>e.checkValidity()')
 p.locator('#renewal-vs-relocation-email').fill('qa@example.invalid');assert p.locator('#lead-form').evaluate('(e)=>e.checkValidity()')
 return s
def check_candidate(p):
 assert p.locator('h1').count()==1 and p.locator('h1 span.italic').text_content()=='stay or move?'
 assert p.locator('.lede').inner_text().startswith('Renewing is cheaper when')
 e=p.locator('#renewal-decision-framework');assert e.count()==1
 assert p.locator('.cg ol.guide-bullets>li').count()==3
 for link in ['/tenant-representation#tenant-advisory-process','/tenant-representation#negotiation-advantage','/occupancy-cost']:
  assert p.locator(f'.cg a[href="{link}"]').count()==1,link
 for value in ('$595,000','$607,500','$12,500'):assert value in p.locator('#static-worked-example').inner_text(),value
 assert p.locator('figcaption#renewal-example-caption').count()==1
 assert p.locator('.rc-example-table').get_attribute('aria-labelledby')=='renewal-example-caption'
 for t in p.locator('.table-scroll,.renewal-example-scroll').all():
  assert t.get_attribute('tabindex')=='0';t.focus();assert t.evaluate('(e)=>document.activeElement===e')
  if t.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
   t.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert t.evaluate('(e)=>e.scrollLeft>0');t.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('.calculator-booking a[href="/book-a-call"]').count()==1
 assert p.locator('#lead-btn').inner_text()=='Discuss Your Options'
 p.evaluate('document.activeElement.blur();scrollTo(0,0)')
report=[];scenarios={}
with sync_playwright() as pw:
 b=getattr(pw,engine).launch(headless=True)
 for w,z in [(1440,1),(768,1),(430,1),(393,1),(390,1),(375,1),(320,1),(390,1.25),(320,1.25)]:
  c,p,errors=context(b,w);load(p,candidate+slug,z);check_candidate(p);issues=p.evaluate(geom)+errors
  # Each money value must remain readable as a complete token in the static table.
  packed=p.locator('.rc-example-table tbody td').evaluate_all("""cells=>cells.filter(e=>{let r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length!==1}).map(e=>e.textContent)""")
  print('geometry',w,z,issues,'wrapped money',packed,flush=True)
  report.append({'width':w,'zoom':z,'errors':issues,'wrapped_amounts':packed})
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   p.screenshot(path=str(out/f'full-{w}-{z}.png'),full_page=True)
   for label,sel in [('hero','.section--hero'),('inputs','.calc-grid>.card'),('result','.result-card'),('build-up','.mini-grid'),('year-by-year','.table-card'),('example','#static-worked-example'),('method','.fold--method'),('evidence','.cg'),('enquiry','.calc-cta')]:
    p.locator(sel).screenshot(path=str(out/f'{label}-{w}-{z}.png'))
   for label,t in [('table',p.locator('.table-scroll')),('example',p.locator('.renewal-example-scroll'))]:
    if t.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
     t.evaluate('(e)=>e.scrollLeft=e.scrollWidth');t.screenshot(path=str(out/f'{label}-right-{w}-{z}.png'));t.evaluate('(e)=>e.scrollLeft=0')
  chg(p,LEVEL);tie=snap(p);assert_display(tie,LEVEL)
  tie_issues=p.evaluate(geom)+errors
  print('tie geometry',w,z,tie_issues,flush=True)
  report[-1]['tie_errors']=tie_issues
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   p.evaluate('scrollTo(0,0)')
   p.locator('.result-card').screenshot(path=str(out/f'tie-result-{w}-{z}.png'))
   t=p.locator('.table-scroll');t.evaluate('(e)=>e.scrollLeft=e.scrollWidth');t.screenshot(path=str(out/f'tie-table-{w}-{z}.png'))
  c.close()
 for w in (1440,390):
  vals=[]
  for name,url in [('baseline',base),('candidate',candidate)]:
   c,p,errors=context(b,w);load(p,url+slug);res=regression(p,name=='candidate');assert not errors,errors;vals.append(res);c.close()
  for name,values in CASES+[('reset',DEFAULT)]:
   old,new=vals[0][name],vals[1][name]
   for k in old:
    if k=='rows':
     assert [r[:-1] for r in old[k]]==[r[:-1] for r in new[k]],(w,name,k)
     for r,s,d in zip(old[k],new[k],signed_differences(values)):
      if abs(d)>=1:assert r[-1]==s[-1],(w,name,r,s)
    elif k=='r-interp' and abs(signed_differences(values)[-1])<1:pass
    else:assert old[k]==new[k],(w,name,k,old[k],new[k])
  scenarios[str(w)]=vals[1];print('Identical numeric baseline and candidate; corrected only level outcome wording',w,'example:',vals[1]['worked']['k-r-total'],vals[1]['worked']['k-n-total'],'level:',vals[1]['equal_cost']['r-interp'],flush=True)
 for w in (1440,390):
  for path in paths:
   if path==slug:continue
   c,p,errors=context(b,w);load(p,candidate+path,expand=False)
   assert p.locator('h1').count()==1,(path,w);assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),(path,w,'overflow');assert not errors,(path,w,errors);c.close()
 b.close()
(out/'report.json').write_text(json.dumps({'geometry':report,'regressions':scenarios,'note':'Model, numeric results and non-level display verified against live baseline. Level outcome text and labels corrected. No lead or appointment submissions.'},indent=2))
if any(r['errors'] or r['wrapped_amounts'] or r['tie_errors'] for r in report):sys.exit(1)
