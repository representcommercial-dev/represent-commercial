#!/usr/bin/env python3
"""Read-only preview heading QA. Never submits a form or chooses a booking."""
import argparse, base64, concurrent.futures, json, re, time
from pathlib import Path
from urllib.parse import urlsplit, unquote
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from check_management_owner_preview import HostedBrowser, GUARD
from test_site_typography import validate, ASSET, ROOT

REPRESENTATIVE = {
    '/', '/commercial-property-management', '/tenant-representation',
    '/commercial-property-leasing', '/commercial-asset-management',
    '/buyers-agency-owner-occupiers', '/commercial-lease-negotiation-brisbane',
    '/how-to-choose-commercial-property-manager-brisbane',
    '/commercial-lease-security-bank-guarantees-queensland',
    '/commercial-property-management-report',
    '/changing-commercial-property-managers-brisbane',
    '/why-commercial-property-not-leasing', '/guides', '/about',
    '/commercial-property-faqs', '/commercial-property-performance-review',
    '/contact', '/refer-a-client', '/Brendale', '/lease-vs-buy',
    '/booking', '/book-a-call', '/buying-engineering-metal-fabrication-premises-brisbane',
}
BLOCKED = [
    '*://*.googletagmanager.com/*', '*://*.google-analytics.com/*',
    '*://*.googleadservices.com/*', '*://*.doubleclick.net/*',
    '*://*.facebook.net/*', '*://*.facebook.com/*', '*://*.clarity.ms/*',
    '*://*.cloudflareinsights.com/*', '*://*.web3forms.com/*',
    '*://*.leadconnectorhq.com/*', '*://*.msgsndr.com/*',
    '*://*/api/*', '*://*/cdn-cgi/rum*',
]
CHECK = r"""
const main=document.querySelector('main');
const h=main?.querySelector('h1');
const a=h?.querySelector('.italic');
const visible=e=>e && e.getClientRects().length && getComputedStyle(e).visibility!=='hidden'
  && e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0;
const info=e=> {
 const c=getComputedStyle(e),r=e.getBoundingClientRect(),range=document.createRange();
 range.selectNodeContents(e);
 return {text:e.textContent.trim().replace(/\s+/g,' '),tag:e.tagName,cls:e.className,
  font:c.fontFamily,size:parseFloat(c.fontSize),line:c.lineHeight,color:c.color,
  fontStyle:c.fontStyle,weight:c.fontWeight,transform:c.textTransform,
  width:r.width,height:r.height,top:r.top,
  bounds:[...range.getClientRects()].map(x=>[x.left,x.right,x.top,x.bottom])};
};
const headings=[...main.querySelectorAll('h1,h2,h3')].filter(visible).map(info);
const outside=headings.filter(e=>e.bounds.some(x=>x[0]<-2||x[1]>innerWidth+2));
return {title:h&&info(h),accent:a&&info(a),count:main.querySelectorAll('h1').length,
 outside:outside.map(e=>({tag:e.tag,text:e.text,cls:e.cls})),
 width:innerWidth,docWidth:document.documentElement.scrollWidth,
 css:[...document.styleSheets].some(s=>s.href?.endsWith('/styles.v4-typography.css')),
 fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),
 blockedWrites:window.__qaBlockedWrites||[]};
"""
def get(url):
    with urlopen(Request(url, headers={'User-Agent':'Represent-typography-preview-QA'}), timeout=30) as r:
        return r.read(), r.headers

def check_preview(origin, paths):
    css = (ROOT/ASSET.lstrip('/')).read_bytes()
    # Cloudflare can report deployment success before all routes have propagated.
    deadline=time.time()+300
    while True:
        try:
            html, headers=get(origin+'/')
            assert 'noindex' in headers.get('X-Robots-Tag','').lower(), 'preview must remain noindex'
            validate(html.decode())
            assert get(origin+ASSET)[0]==css, 'served CSS differs from checkout'
            break
        except Exception:
            if time.time()>deadline: raise
            time.sleep(8)
    def verify(path):
        html,_=get(origin+path)
        local=(ROOT/((unquote(path.strip('/')) or 'index')+'.html')).read_text()
        a=validate(html.decode()); b=validate(local)
        assert a==b, path+' hosted H1 differs'
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(verify,paths))
    print(f'Hosted source: {len(paths)} H1 roles, texts, accents and stylesheet checked',flush=True)

def capture(browser, out, path, width):
    shot=browser.cdp('Page.captureScreenshot', {'format':'png','captureBeyondViewport':False})
    name=(unquote(path.strip('/')) or 'home').replace(' ','-')
    (out/f'{name}-{width}.png').write_bytes(base64.b64decode(shot['data']))

def browser_worker(origin, paths, out):
    b=HostedBrowser()
    observations=[]
    try:
        b.cdp('Network.setBlockedURLs', {'urls':BLOCKED})
        b.cdp('Page.addScriptToEvaluateOnNewDocument', {'source':GUARD})
        b.cdp('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
        for index,path in enumerate(paths):
            widths=(320,375,390,768,1440) if path in REPRESENTATIVE else (375,1440)
            b.viewport(1440,1000)
            b.navigate(origin+path)
            for width in widths:
                b.viewport(width,1000 if width>=1024 else 844)
                b.js("window.scrollTo({top:0,behavior:'instant'});")
                b.call('POST','/execute/async',{'script':"const done=arguments[arguments.length-1];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)));",'args':[]})
                d=b.js(CHECK)
                e=[]
                if d['count']!=1 or not d['title'] or not d['accent'] or not d['css']:e.append('missing H1, accent or shared sheet')
                if d['title'] and ('Barlow Condensed' not in d['title']['font'] or d['title']['weight']!='700' or d['title']['size']<34):e.append('incorrect primary title type or size')
                if d['accent'] and ('Cormorant Garamond' not in d['accent']['font'] or d['accent']['fontStyle']!='italic'):e.append('incorrect accent type')
                if d['title'] and any(x[0]<-2 or x[1]>width+2 for x in d['title']['bounds']):e.append('H1 clipping/overflow')
                if not any('Barlow Condensed' in f for f in d['fonts']) or not any('Cormorant Garamond' in f for f in d['fonts']):e.append('brand fonts unavailable')
                if d['blockedWrites']:e.append('unexpected attempted write')
                # Compare any existing incidental heading/document overflow to the
                # live baseline. It is never silently considered a candidate pass.
                if d['docWidth']>width+1 or d['outside']:
                    b.viewport(width,1000 if width>=1024 else 844)
                    b.navigate('https://represent.au'+path)
                    before=b.js(CHECK)
                    old={(p['tag'],p['text']) for p in before['outside']}
                    introduced=[p for p in d['outside'] if (p['tag'],p['text']) not in old]
                    if d['docWidth']>max(width+1,before['docWidth']+1):e.append('new page overflow')
                    if introduced:e.append('new heading overflow: '+str(introduced))
                    d['baselineOverflow']={'width':before['docWidth'],'headings':before['outside']}
                    b.navigate(origin+path)
                if path in REPRESENTATIVE and width in (375,1440):capture(b,out,path,width)
                observations.append({'path':path,'width':width,'errors':e,**d})
                if e: print('FAIL',path,width,e,flush=True)
            if index%10==0:print('Checked',path,flush=True)
    finally:b.close()
    return observations

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--host',required=True)
    p.add_argument('--output',type=Path,required=True)
    args=p.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    paths=[urlsplit(x.text).path for x in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')]
    check_preview(args.host,paths)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        runs=ex.map(lambda items:browser_worker(args.host,items,args.output),[paths[i::4] for i in range(4)])
        results=[r for run in runs for r in run]
    (args.output/'responsive.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
    errors=[{'path':r['path'],'width':r['width'],'errors':r['errors']} for r in results if r['errors']]
    print(f'{len(results)} browser checks; {len(errors)} failures',flush=True)
    if errors:raise SystemExit(1)
if __name__=='__main__':main()
