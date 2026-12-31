import json, os, sys, re, threading, http.server, functools, pathlib, urllib.parse
from playwright.sync_api import sync_playwright
root=pathlib.Path(os.environ.get('QA_ROOT',pathlib.Path(__file__).resolve().parent))
orig=os.environ.get('BASE_URL')
candidate=os.environ.get('PREVIEW_URL')
engine=os.environ.get('ENGINE','chromium')
out=root / ('results-'+engine);out.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
host=f'http://127.0.0.1:{server.server_port}'
base=orig or host+'/baseline.html'; test=candidate or host+'/candidate.html'
font=(root/'assets/fonts/rc-local-fonts.v1.css').read_text().replace('url(/assets/fonts/',f'url({host}/assets/fonts/')
geom="""() => { const w=document.documentElement.clientWidth, err=[];
if(document.documentElement.scrollWidth>w+1) err.push('document overflow '+document.documentElement.scrollWidth);
const scope=document.querySelector('main')||document.body;
const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
while(walker.nextNode()){ const n=walker.currentNode,e=n.parentElement;if(!n.textContent.trim()||!e||e.closest('script,style,svg,noscript,.table-scroll,.chart-scroll,.site-nav,.site-header,.site-footer,.sr-only,.calc-sr-status,[hidden]'))continue;
 const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||!e.getClientRects().length)continue;
 const range=document.createRange();range.selectNodeContents(n);for(const r of range.getClientRects()){if(r.width<1||r.height<1)continue;if(r.left<-1||r.right>w+1){err.push('viewport text '+n.textContent.trim().slice(0,70)+' '+Math.round(r.left)+' '+Math.round(r.right));break}
 let a=e;while(a&&a!==document.body){const cs=getComputedStyle(a),b=a.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(cs.overflowX)&&b.width>4&& (r.left < b.left-2||r.right>b.right+2)){err.push('clipped '+n.textContent.trim().slice(0,60)+' by '+a.className);break}a=a.parentElement;} }
 if(err.length>25)break;
}
for(const a of document.querySelectorAll('.rc-example-table th,.rc-example-table td'))if(a.scrollWidth>a.clientWidth+1)err.push('cell overflow '+a.textContent);
for(const s of document.querySelectorAll('.table-scroll,.chart-scroll'))if(s.scrollWidth>s.clientWidth+1&&s.tabIndex!==0)err.push('unfocusable scroll');
for(const a of document.querySelectorAll('.pos-row,.result-stats .stat,.grp-total,.mini-grid .kv-row,.adv-block')) {
 const b=a.getBoundingClientRect(),s=getComputedStyle(a);const zoom=a.getBoundingClientRect().width/a.offsetWidth || 1;const left=b.left+parseFloat(s.paddingLeft)*zoom,right=b.right-parseFloat(s.paddingRight)*zoom;
 const w=document.createTreeWalker(a,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const n=w.currentNode,e=n.parentElement;if(!n.textContent.trim()||!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;const r=document.createRange();r.selectNodeContents(n);for(const t of r.getClientRects())if(t.width>1&&(t.left<left-3||t.right>right+3))err.push('component overflow '+a.className+' '+n.textContent.trim().slice(0,50));}
}
return [...new Set(err)]; }"""
def ctx(b,w,zoom=1):
 c=b.new_context(viewport={'width':w,'height':900 if w>700 else 844},device_scale_factor=1,has_touch=w<700,is_mobile=w<700,ignore_https_errors=False,service_workers='block')
 allowed=[urllib.parse.urlsplit(u).netloc for u in [base,test,host]]
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com': return r.fulfill(status=200,content_type='text/css',body=font,headers={'access-control-allow-origin':'*'})
  if r.request.method=='GET' and u.netloc in allowed and (u.path in ['/lease-vs-buy','/baseline.html','/candidate.html'] or re.search(r'\.(css|js|woff2|png|jpg|webp|svg|ico)$',u.path)): return r.continue_()
  return r.abort()
 c.route('**/*',route)
 p=c.new_page()
 p.on('pageerror',lambda e: print('PAGEERROR',str(e)[:300]))
 return c,p
def openpage(p,url,zoom=1):
 p.goto(url,wait_until='domcontentloaded',timeout=45000)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 p.evaluate("() => document.querySelectorAll('main details, .calc-body details, .calc-cta details').forEach(x=>x.open=true)")
 p.evaluate('''async () => {await document.fonts.ready; await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}''')
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 p.wait_for_function("document.getElementById('r-ownpos').textContent !== '$0'")
def snapshot(p):
 return p.evaluate("""() => Object.fromEntries(['r-atyear','r-ownpos','r-leasepos','r-advwho','r-advval','r-cross','r-p5','r-p10','r-p15','r-p20','c-total','p-eq','p-proceeds','key-rows','year-rows'].map(id=>[id,document.getElementById(id).textContent]))""")
def flows(p):
 states={'default':snapshot(p)}
 for yrs in ('5','10','20'):
  p.locator('button[data-yrs="'+yrs+'"]').click();states[yrs]=snapshot(p)
 p.locator('button[data-mode=io]').click();states['io']=snapshot(p)
 p.locator('button[data-sale=yes]').click();states['sale']=snapshot(p)
 for k,v in dict(price='1000000',deposit='100',legal='0',dd='0',valn='0',fincost='0',othercost='0',oc='10000',rent='60000',leaseog='0',leasecosts='0',growth='0',rentinc='0',ocg='0',altret='0').items():
  p.locator('#'+k).fill(v)
 p.locator('#duty').fill('38025')
 p.locator('button[data-mode=pi]').click();p.locator('button[data-sale=no]').click();p.locator('button[data-yrs="5"]').click()
 states['cash']=snapshot(p); assert states['cash']['r-ownpos']=='$1,000,000' and states['cash']['r-leasepos']=='$788,025' and states['cash']['r-advval']=='+$211,975',states['cash']
 p.locator('#price').fill('0');assert p.locator('#calc-invalid-message').is_visible()
 p.locator('#reset-btn').click();states['reset']=snapshot(p);assert states['reset']==states['default']
 assert p.locator('.calculator-booking a[href="/book-a-call"][data-discovery-call="calculator"]').count()==1
 assert p.locator('form#lead-form input[type=email][required]').count()==1
 return states
with sync_playwright() as pw:
 b=getattr(pw,engine).launch(headless=True)
 report=[]
 for w,z in [(1440,1),(768,1),(430,1),(393,1),(390,1),(375,1),(320,1),(430,1.25),(393,1.25),(390,1.25),(375,1.25),(320,1.25)]:
  c,p=ctx(b,w,z);openpage(p,test,z)
  e=p.evaluate(geom)
  if w<=768:
   for sel in ['.chart-scroll','.table-scroll']:
    loc=p.locator(sel).first
    assert loc.get_attribute('tabindex')=='0'
    overflow=loc.evaluate('(e)=>e.scrollWidth>e.clientWidth')
    if sel=='.chart-scroll' or w<=430: assert overflow,sel
    if overflow:
     assert loc.evaluate('(e)=>{e.scrollLeft=e.scrollWidth;return e.scrollLeft>0}'),sel
     loc.evaluate('(e)=>e.scrollLeft=0')
   if (w,z)==(390,1):
    loc=p.locator('.chart-scroll');loc.evaluate('(e)=>e.scrollLeft=e.scrollWidth');loc.screenshot(path=str(out/'mobile-chart-scrolled.png'));loc.evaluate('(e)=>e.scrollLeft=0');p.evaluate('window.scrollTo(0,0)')
  report.append({'width':w,'zoom':z,'errors':e});print(w,z,e,flush=True)
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   p.screenshot(path=str(out/f'candidate-{w}-{z}.png'),full_page=True)
  c.close()
 for w in (1440,390):
  vals=[]
  for name,url in [('baseline',base),('candidate',test)]:
   c,p=ctx(b,w);openpage(p,url);p.locator('section.section--hero').screenshot(path=str(out/f'{name}-hero-{w}.png'))
   vals.append(flows(p));c.close()
  assert vals[0]==vals[1], 'scenario mismatch '+str(w)
 print('Model scenarios equal, cash example verified; default:',{k:v for k,v in vals[1]['default'].items() if k not in ['key-rows','year-rows']},flush=True)
 (out/'report.json').write_text(json.dumps(report,indent=2));b.close()
 if any(x['errors'] for x in report):sys.exit(1)
