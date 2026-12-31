import json, re, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
host='https://represent.au'
source=Path('occupancy-cost.html').read_text()
def engine(s):
    return next(x for x in re.findall(r'<script\b[^>]*>[\s\S]*?</script>',s,re.I) if 'var DEFAULTS = { term:' in x)
req=urllib.request.Request(host+'/occupancy-cost',headers={'User-Agent':'Represent-Publication-QA/1.0'})
with urllib.request.urlopen(req,timeout=35) as res:
    assert res.status==200 and res.geturl()==host+'/occupancy-cost'
    live=res.read().decode('utf-8')
    assert 'noindex' not in res.headers.get('X-Robots-Tag','').lower()
assert engine(source)==engine(live), 'Production calculator engine differs from merged source'
assert 'Check the inputs before comparing premises' in live and 'recorded 52 leases' in live
print('HTTP 200 and exact approved live engine, original evidence, no noindex response')
for path in ['/','/robots.txt','/sitemap.xml','/llms.txt','/book-a-call']:
    with urllib.request.urlopen(urllib.request.Request(host+path,headers={'User-Agent':'Represent-Publication-QA/1.0'}),timeout=35) as r:
        assert r.status==200, path
        t=r.read().decode('utf-8')
        if path=='/sitemap.xml':
            assert re.search(r'<loc>https://represent.au/occupancy-cost</loc>\s*<lastmod>2026-12-31</lastmod>',t)
        if path=='/llms.txt': assert 'https://represent.au/occupancy-cost' in t
        if path=='/book-a-call': assert 'Show available times' in t and 'discovery-load' in t
        print('GET',path,r.status)
engine_name=sys.argv[1]
out=Path('qa-live');out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=getattr(pw,engine_name).launch()
    def route(rt):
        url=rt.request.url
        if 'fonts.googleapis.com/css' in url:
            css=Path('assets/fonts/rc-local-fonts.v1.css').read_text().replace('url(/assets/fonts/','url('+host+'/assets/fonts/')
            rt.fulfill(status=200,content_type='text/css',body=css,headers={'Access-Control-Allow-Origin':'*'})
        elif url.startswith(host+'/') and rt.request.method in ['GET','HEAD']:
            rt.continue_()
        else:
            rt.abort()
    for width in [390,1440]:
        ctx=b.new_context(viewport={'width':width,'height':844 if width<600 else 900},device_scale_factor=1,is_mobile=width<600,has_touch=width<600)
        ctx.route('**/*',route)
        page=ctx.new_page()
        response=page.goto(host+'/occupancy-cost',wait_until='load',timeout=60000)
        assert response.status==200
        page.evaluate('document.fonts.ready')
        assert page.title()=='Commercial Rent & Occupancy Cost Calculator | Represent Commercial'
        assert page.locator('link[rel="canonical"]').get_attribute('href')==host+'/occupancy-cost'
        assert page.locator('#s-best').inner_text()=='Premises C'
        assert '$283,666' in page.locator('#r-interp').inner_text()
        assert page.locator('#s-rate').inner_text()=='$289.46'
        assert page.locator('#s-person').inner_text()=='$6,754'
        assert page.locator('[data-discovery-call="calculator"]').get_attribute('href')=='/book-a-call'
        assert page.locator('#lead-form').count()==1
        assert page.locator('#lead-form input[required]').count()>=2
        page.evaluate('document.querySelectorAll("details").forEach(x=>x.open=true)')
        result=page.evaluate("""() => {
          const vw=document.documentElement.clientWidth, failures=[];
          for(const e of document.querySelectorAll('h1,.cg h2,.cg h3,.cg p,.cg li,.cg-t caption,.cg-t td,.cg-t th,.field label,.hint,.stat,.calc-cta a,.calc-body input,.calc-body button')){
            let r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;
            if(r.left < -2 || r.right>vw+2)failures.push(e.tagName+' '+e.textContent.slice(0,40))
          }
          return {width:vw,scrollWidth:document.documentElement.scrollWidth,failures}
        }""")
        assert result['scrollWidth']<=result['width']+2 and not result['failures'],result
        page.screenshot(path=out/f'live-{width}.png',full_page=True,animations='disabled')
        # Input modifications are browser-local only. No submission or booking.
        for k,v in {'term':5,'rev':0,'staff':10,'a-area':200,'a-rent':300,'a-og':60,'a-inc':3,'a-fit':30000,'a-bays':0,'b-area':0,'c-area':0}.items():
            page.locator('#'+k).fill(str(v))
        assert '$75,000' in page.locator('#r-interp').inner_text()
        assert page.locator('#opt-rows tr').first.locator('td').nth(5).inner_text()=='$375,000'
        page.locator('[data-amort="upfront"]').click()
        assert '$75,000' in page.locator('#r-interp').inner_text()
        page.locator('#reset-btn').click()
        assert '$283,666' in page.locator('#r-interp').inner_text()
        print(engine_name,width,'PASS',json.dumps(result),'default, worked example, toggle, reset, CTA and form structure')
        ctx.close()
    b.close()
