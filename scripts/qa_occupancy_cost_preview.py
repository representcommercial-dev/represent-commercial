import re, json, os, sys, subprocess, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base = subprocess.check_output(['git','show','0181c85fc4093b13eb75c4a9fe583e5ce7bfc148:occupancy-cost.html'])
expected = subprocess.check_output(['git','show','67dcf73236d0114230682ba244180cad05ca2111:occupancy-cost.html'])
assert Path('occupancy-cost.html').read_bytes() == expected
def tag_bytes(p, b): return re.findall(p,b,re.S|re.I)
def scripts(b): return [t for t in tag_bytes(rb'<script\b[^>]*>.*?</script>',b) if b'type="application/ld+json"' not in t.split(b'>',1)[0]]
assert scripts(base)==scripts(expected)
assert tag_bytes(rb'<(?:input|button|select)\b[^>]*>',base)==tag_bytes(rb'<(?:input|button|select)\b[^>]*>',expected)
assert tag_bytes(rb'<form\b.*?</form>',base)==tag_bytes(rb'<form\b.*?</form>',expected)
print("Exact candidate; 12 scripts, 35 controls and form unchanged")
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        p=urlsplit(self.path)
        if p.path=='/occupancy-cost' and p.query=='qa=baseline':
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(base);return
        if p.path=='/occupancy-cost': self.path='/occupancy-cost.html'
        if p.path=='/': self.path='/index.html'
        super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
host=f'http://127.0.0.1:{server.server_port}'
engine=sys.argv[1]
out=Path('qa-occupancy');out.mkdir(exist_ok=True)
sizes=[320,375,390,393,430,768,1440]
fields=['r-head','r-main','r-interp','r-cross','s-best','s-save','s-rate','s-person','opt-rows','yr-head','yr-rows']
def snapshot(page): return {i:page.locator('#'+i).inner_text() for i in fields}
def fill(page,d):
    for k,v in d.items(): page.locator('#'+k).fill(str(v))
def tab(page): return page.locator('#opt-rows tr').all_inner_texts()
def cell(page,row,col): return page.locator('#opt-rows tr').nth(row).locator('td').nth(col).inner_text()
def money(n): return '$'+format(int(n+0.5),',')
def assert_num(page,row,total,annual):
    assert cell(page,row,5)==money(total),(cell(page,row,5),total)
    assert cell(page,row,6)==money(annual),(cell(page,row,6),annual)
def model_test(page):
    results={}
    results['default']=snapshot(page)
    for row,(area,rent,og,inc,fit) in enumerate([(1200,185,48,3,120000),(1450,165,42,6,220000),(980,210,55,2,60000)]):
        total=sum(area*(rent+og)*1.035**y for y in range(5))-area*rent*inc/12+fit
        assert_num(page,row,total,total/5)
    fill(page,{'term':5,'rev':0,'staff':10,'a-area':200,'a-rent':300,'a-og':60,'a-inc':3,'a-fit':30000,'a-bays':0,'b-area':0,'c-area':0})
    assert_num(page,0,375000,75000)
    assert page.locator('#s-rate').inner_text()=='$375.00'
    assert page.locator('#s-person').inner_text()=='$7,500'
    results['worked']=snapshot(page)
    page.locator('[data-amort="upfront"]').click()
    assert_num(page,0,375000,75000)
    assert results['worked']['yr-rows']!=snapshot(page)['yr-rows']
    assert page.locator('[data-amort="upfront"]').get_attribute('aria-pressed')=='true'
    results['upfront']=snapshot(page)
    fill(page,{'staff':0,'a-area':1000,'a-rent':150,'a-og':40,'a-inc':0,'a-fit':0,'a-bays':0,'b-area':1150,'b-rent':140,'b-og':40,'b-inc':0,'b-fit':0,'b-bays':0})
    assert_num(page,0,950000,190000);assert_num(page,1,1035000,207000)
    assert page.locator('#s-save').inner_text()=='$85k'
    assert page.locator('#s-person').inner_text()=='N/A'
    results['lower_rate']=snapshot(page)
    fill(page,{'term':3,'rev':10,'a-area':100,'a-rent':200,'a-og':50,'a-inc':2,'a-fit':6000,'a-bays':2,'a-bayrate':100,'b-area':0})
    total=sum((25000+2400)*1.1**y for y in range(3))-20000*2/12+6000
    assert_num(page,0,total,total/3)
    results['parking_review']=snapshot(page)
    fill(page,{'a-area':0});assert page.locator('#r-main').inner_text()=='N/A'
    results['all_excluded']=snapshot(page)
    page.locator('#reset-btn').click()
    assert snapshot(page)==results['default']
    assert page.locator('[data-amort="spread"]').get_attribute('aria-pressed')=='true'
    return results
def route(rt):
    u=rt.request.url
    if u.startswith(host+'/') and rt.request.method in ['GET','HEAD']: rt.continue_()
    elif 'fonts.googleapis.com/css' in u and Path('assets/fonts/rc-local-fonts.v1.css').exists():
        css=Path('assets/fonts/rc-local-fonts.v1.css').read_text().replace('url(/assets/fonts/', 'url('+host+'/assets/fonts/')
        rt.fulfill(status=200,content_type='text/css',body=css)
    else: rt.abort()
with sync_playwright() as pw:
    browser=getattr(pw,engine).launch()
    report=[]
    def context(width,height):
        ctx=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=1,is_mobile=width<600,has_touch=width<600)
        ctx.route('**/*',route)
        return ctx
    ctx=context(1440,900)
    p=ctx.new_page()
    p.goto(host+'/occupancy-cost?qa=baseline',wait_until='load')
    p.evaluate('document.fonts.ready')
    p.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
    baseline=model_test(p)
    p.screenshot(path=out/'baseline-1440.png',full_page=True,animations='disabled')
    p.goto(host+'/occupancy-cost',wait_until='load')
    p.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
    candidate=model_test(p)
    assert candidate==baseline
    print('PASS all 6 model scenarios, baseline/candidate identical, reset and independent arithmetic')
    ctx.close()
    baseline_ctx=context(320,844)
    p=baseline_ctx.new_page()
    p.goto(host+'/occupancy-cost?qa=baseline',wait_until='load')
    p.evaluate('document.fonts.ready')
    p.add_style_tag(content='html { -webkit-text-size-adjust:125% !important; text-size-adjust:125% !important; }')
    p.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
    print('Baseline 320px enlarged text:',p.evaluate('({vw:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})'),flush=True)
    baseline_ctx.close()
    for width in sizes:
        for enlarged in ([False,True] if width<600 else [False]):
            ctx=context(width,900 if width>600 else 844)
            page=ctx.new_page()
            page.goto(host+'/occupancy-cost',wait_until='load')
            page.evaluate('document.fonts.ready')
            assert page.evaluate("""() => [...document.fonts].some(f=>f.family.includes('Barlow Condensed') && f.status==='loaded') && [...document.fonts].some(f=>f.family.includes('Cormorant Garamond') && f.status==='loaded')"""), 'Site font assets did not load'
            if enlarged:
                page.add_style_tag(content='html { -webkit-text-size-adjust:125% !important; text-size-adjust:125% !important; }')
            page.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
            assert snapshot(page)==baseline['default']
            result=page.evaluate("""() => {
              const vw=document.documentElement.clientWidth, errors=[];
              if(document.documentElement.scrollWidth > vw+2) errors.push('document overflow '+document.documentElement.scrollWidth+' > '+vw);
              for(const e of document.querySelectorAll('h1,.cg h2,.cg h3,.cg p,.cg li,.cg-t caption,.cg-t td,.cg-t th,.field label,.hint,.stat,.calc-cta a,.calc-body input,.calc-body button')){
                const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;
                if(r.left<-2||r.right>vw+2)errors.push('outside viewport '+e.tagName+' '+e.textContent.slice(0,55));
                if(e.scrollWidth>e.clientWidth+3 && e.clientWidth>0 && !['INPUT','BUTTON'].includes(e.tagName))errors.push('inner overflow '+e.tagName+' '+e.textContent.slice(0,55));
              }
              for(const t of document.querySelectorAll('.cg-t')){
                const c=t.caption.getBoundingClientRect(), r=t.getBoundingClientRect();
                if(c.width<r.width-2||c.right>vw+2)errors.push('caption width');
              }
              return {vw,scrollWidth:document.documentElement.scrollWidth,errors,hero:document.querySelector('h1').innerText,
              captions:[...document.querySelectorAll('.cg-t caption')].map(c=>c.innerText),
              result:document.querySelector('#r-interp').innerText,
              intentionalScrolling:[...document.querySelectorAll('.table-scroll')].map(x=>({width:x.clientWidth,contents:x.scrollWidth,focus:x.tabIndex}))};
            }""")
            report.append({'width':width,'enlarged':enlarged,**result})
            print(engine,width,enlarged,json.dumps(result),flush=True)
            if width==320 and enlarged:
                page.screenshot(path=out/'candidate-320-enlarged.png',full_page=True,animations='disabled')
            if width in [390,1440] and not enlarged:
                page.screenshot(path=out/f'candidate-{width}.png',full_page=True,animations='disabled')
                if width==390:
                    page.goto(host+'/occupancy-cost?qa=baseline',wait_until='load')
                    page.evaluate('document.fonts.ready')
                    page.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
                    page.screenshot(path=out/'baseline-390.png',full_page=True,animations='disabled')
            ctx.close()
    (out/'results.json').write_text(json.dumps(report,indent=2))
    assert all(not r['errors'] for r in report), json.dumps([r for r in report if r['errors']])
    print(f'PASS {len(report)} responsive viewport/text-size checks in {engine}')
    browser.close()
