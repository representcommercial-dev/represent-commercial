"""Read-only regression for the two labelled property-management comparisons.

Run against an isolated local origin; no production traffic, tracking, forms or
appointments. WebKit here is the browser engine, not a physical iPhone.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
import json
from contextlib import suppress
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GUIDE = os.environ.get("GUIDE_QA_PATH", "/self-managing-commercial-property-brisbane")
OUT = Path(os.environ.get("GUIDE_QA_OUTPUT", "/tmp/rc-self-management-qa"))
WIDTHS = (320, 375, 390, 393, 430, 768, 1440)
CHECK = """() => {
 const errors=[], main=document.querySelector('main'), viewport=innerWidth;
 const rect=e=>e.getBoundingClientRect();
 const visible=e=>e.getClientRects().length&&rect(e).height>0&&getComputedStyle(e).visibility!=='hidden';
 const overflow=(el,label)=>{if(el.scrollWidth>el.clientWidth+2)errors.push(label+' scrollWidth '+el.scrollWidth+' > '+el.clientWidth)};
 if(document.documentElement.scrollWidth>viewport+2)errors.push('page overflow');
 if(document.querySelectorAll('h1').length!==1)errors.push('H1 count');
 // Verify the new assignment guide's approved terminal accent in the rendered browser.
 let heading=null;
 if(location.pathname==='/commercial-lease-assignment-subletting-queensland'){
   const h=main.querySelector('h1'), accents=[...h.querySelectorAll('span.italic')], accent=accents[0];
   if(!accent||accents.length!==1||!visible(accent)){
     errors.push('missing single visible heading accent');
   }else{
     const hs=getComputedStyle(h), as=getComputedStyle(accent);
     heading={text:h.textContent.trim(),accent:accent.textContent.trim(),
       primaryFont:hs.fontFamily,primaryWeight:hs.fontWeight,primaryTransform:hs.textTransform,
       accentFont:as.fontFamily,accentStyle:as.fontStyle,accentWeight:as.fontWeight,accentColor:as.color};
     if(heading.text!=='Queensland commercial lease assignments and subletting'||
        heading.accent!=='assignments and subletting'||
        h.lastChild!==accent)errors.push('wrong terminal accent');
     if(!heading.primaryFont.includes('Barlow Condensed')||heading.primaryWeight!=='700'||
        heading.primaryTransform!=='uppercase')errors.push('wrong primary heading typography');
     if(!heading.accentFont.includes('Cormorant Garamond')||heading.accentStyle!=='italic'||
        heading.accentWeight!=='400'||heading.accentColor!=='rgb(201, 168, 76)')errors.push('wrong gold italic accent typography');
   }
 }

 const blocks=[...main.querySelectorAll('.sm-compare')];
 if(blocks.length!==2)errors.push('comparison count');
 blocks.forEach((block,i)=>{
   const cap=block.querySelector('.sm-compare__caption'), rows=[...block.querySelectorAll('.sm-compare__row')];
   if(rows.length!==[5,4][i])errors.push('row count '+i);
   if(!cap||!visible(cap)||rect(cap).width<rect(block).width*.9)errors.push('caption width '+i);
   if(cap)overflow(cap,'caption '+i);
   overflow(block,'comparison '+i);
   rows.forEach((row,j)=>{
     const term=row.querySelector('dt'), values=[...row.querySelectorAll('dd')];
     if(!term||values.length!==2||values.some(d=>!d.querySelector('.sm-compare__label')||!d.querySelector('.sm-compare__value')))errors.push('labels missing '+i+':'+j);
     overflow(row,'row '+i+':'+j);
     for(const child of row.querySelectorAll('dt,dd,.sm-compare__label,.sm-compare__value')){
       overflow(child,'child '+i+':'+j+' '+child.textContent.slice(0,35));
       if(rect(child).left<rect(row).left-2||rect(child).right>rect(row).right+2)errors.push('child outside row '+i+':'+j);
     }
     if(viewport<=700&&values.length===2&&(rect(values[0]).top<rect(term).bottom-1||rect(values[1]).top<rect(values[0]).bottom-1))errors.push('mobile overlap '+i+':'+j);
   });
 });
 // Every visible text node in the article/hero/TOC/CTAs; detect *internal* clipping,
 // not just document overflow. Ignore off-screen decorative or hidden nodes.
 const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
 let node, count=0;
 while(node=walker.nextNode()){
   if(!node.textContent.trim())continue;
   const e=node.parentElement;
   if(!visible(e)||e.closest('script,style,noscript,[aria-hidden="true"]'))continue;
   const range=document.createRange();range.selectNodeContents(node);
   for(const r of range.getClientRects()){
     if(r.width<.5||r.height<.5)continue;
     count++;
     if(r.left < -2||r.right > viewport+2)errors.push('viewport text '+node.textContent.trim().slice(0,70));
     for(let p=e;p&&p!==main;p=p.parentElement){
       const cs=getComputedStyle(p);
       if(!['hidden','clip','auto','scroll'].includes(cs.overflowX))continue;
       const box=rect(p);
       if(r.left<box.left-2||r.right>box.left+p.clientWidth+2)errors.push('clipped text '+node.textContent.trim().slice(0,70));
     }
   }
 }
 const ctas=[...main.querySelectorAll('a.btn')].filter(visible);
 if(ctas.length<4)errors.push('missing CTA');
 for(const a of ctas){const r=rect(a);if(r.width<=0||r.height<44||r.left<-2||r.right>viewport+2)errors.push('CTA bounds '+a.textContent.trim());}
 return {width:viewport,documentWidth:document.documentElement.scrollWidth,textRects:count,rows:blocks.map(b=>b.querySelectorAll('.sm-compare__row').length),ctas:ctas.length,heading,errors:[...new Set(errors)]};
}"""

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def translate_path(self,path):
        result=Path(super().translate_path(path))
        if result.is_dir(): return str(result / "index.html")
        if not result.exists() and result.with_suffix(".html").exists(): return str(result.with_suffix(".html"))
        return str(result)
    def do_POST(self): self.send_error(405)
    do_PUT=do_PATCH=do_DELETE=do_POST

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}"
    localfonts=(ROOT/"assets/fonts/rc-local-fonts.v1.css").read_text().replace("url('/assets/",f"url('{origin}/assets/").replace('url("/assets/',f'url("{origin}/assets/').replace('url(/assets/',f'url({origin}/assets/')
    failures=[]; results=[]
    try:
        with sync_playwright() as pw:
            for engine in ("webkit","chromium"):
                browser=getattr(pw,engine).launch()
                try:
                    for width in WIDTHS:
                        mobile=width<=430
                        context=browser.new_context(viewport={"width":width,"height":844 if mobile else 1000},is_mobile=mobile,has_touch=mobile,device_scale_factor=1,service_workers="block")
                        def route(r):
                            if r.request.url.startswith(origin+"/") and r.request.method in ("GET","HEAD"): r.continue_()
                            elif r.request.url.startswith("https://fonts.googleapis.com/"): r.fulfill(status=200,content_type="text/css",body=localfonts)
                            else: r.abort()
                        context.route("**/*",route)
                        page=context.new_page()
                        try:
                            response=page.goto(origin+GUIDE,wait_until="domcontentloaded",timeout=25000)
                            assert response and response.ok
                            page.evaluate("document.fonts.ready")
                            # Native FAQ expansion is read-only; check both closed and expanded copy.
                            for detail in page.locator("main details").all():
                                if not detail.evaluate("e=>e.open"):
                                    detail.locator("summary").click()
                            for label,scale in (("normal",None),("enlarged",125)) if mobile else (("normal",None),):
                                if scale:
                                    page.add_style_tag(content=f"html {{ -webkit-text-size-adjust: {scale}%; text-size-adjust: {scale}%; }}")
                                result=page.evaluate(CHECK); result.update(engine=engine,variant=label)
                                results.append(result)
                                print(json.dumps(result),flush=True)
                                failures.extend(f"{engine} {width} {label}: {e}" for e in result["errors"])
                                if label=="normal" and width in (393,1440):
                                    page.screenshot(path=str(OUT/f"{engine}-{width}-complete.png"),full_page=True,animations="disabled")
                                    if GUIDE=="/commercial-lease-assignment-subletting-queensland":
                                        page.locator("main h1").screenshot(path=str(OUT/f"{engine}-{width}-heading.png"),animations="disabled")
                                    for section in ("#comparison","#worked-example"):
                                        page.locator(section).screenshot(path=str(OUT/f"{engine}-{width}-{section[1:]}.png"),animations="disabled")
                        finally: context.close()
                finally: browser.close()
    finally:
        server.shutdown(); server.server_close()
        (OUT/"results.json").write_text(json.dumps(results,indent=2))
    if failures: raise SystemExit("\n".join(failures))
    print(f"PASS: {len(results)} engine/viewport/text-size combinations; all nine comparison rows and every visible main-content text line checked.")

if __name__=="__main__": main()
