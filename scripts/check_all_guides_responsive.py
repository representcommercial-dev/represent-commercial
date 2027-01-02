#!/usr/bin/env python3
"""Read-only full-directory mobile/desktop QA, isolated local assets and no writes.
Run with Playwright Chromium/WebKit installed. Split into shards in preview CI.
"""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from test_guide_editorial_standard import cards

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("GUIDE_QA_OUTPUT", "/tmp/rc-all-guides-qa"))
ENGINE = os.environ.get("GUIDE_QA_ENGINE", "chromium")
SHARD = int(os.environ.get("GUIDE_QA_SHARD", "0"))
SHARDS = int(os.environ.get("GUIDE_QA_SHARDS", "1"))
WIDTHS = (320, 375, 390, 393, 430, 768, 1440)
CHECK = r"""() => {
 const main=document.querySelector('main'), viewport=innerWidth, errors=[], scrollTables=new Set();
 const rect=e=>e.getBoundingClientRect();
 const visible=e=>e&&e.getClientRects().length&&rect(e).height>0&&getComputedStyle(e).visibility!=='hidden';
 if(document.documentElement.scrollWidth>viewport+2)errors.push('page overflow: '+document.documentElement.scrollWidth);
 const h=main.querySelector('h1'),accent=h?.querySelector('.italic');
 if(main.querySelectorAll('h1').length!==1||!visible(h)||!visible(accent))errors.push('missing title/accent');
 else {
  const hs=getComputedStyle(h),as=getComputedStyle(accent);
  if(!hs.fontFamily.includes('Barlow Condensed')||!as.fontFamily.includes('Cormorant Garamond')||as.fontStyle!=='italic')errors.push('title typography');
 }
 const byline=main.querySelector('.ar-by'), metadata=byline?.querySelector('.guide-reading-meta'), portrait=byline?.querySelector('img');
 if(!visible(byline)||!visible(metadata)||!visible(metadata?.querySelector('time'))||!visible(portrait)||byline.querySelectorAll('.guide-reading-meta').length!==1)errors.push('missing visible date, reading time or author portrait');
 else {
  const r=rect(byline),m=rect(metadata),p=rect(portrait);
  if(m.left<r.left-2||m.right>r.right+2||m.top<r.top-2||m.bottom>r.bottom+2)errors.push('date and reading time out of author block');
  if(m.left<p.right-2&&m.right>p.left+2&&m.top<p.bottom-2&&m.bottom>p.top+2)errors.push('date and reading time overlap author portrait');
 }
 for(const block of main.querySelectorAll('.guide-compare,.sm-compare')){
  const cap=block.querySelector('.guide-compare__caption,.sm-compare__caption');
  if(!cap||!visible(cap)||rect(cap).width<rect(block).width*.9)errors.push('comparison caption width');
  for(const row of block.querySelectorAll('.guide-compare__row,.sm-compare__row')){
   if(row.scrollWidth>row.clientWidth+2)errors.push('comparison row overflow');
   const children=[...row.children].filter(visible);
   for(const child of children){
    if(child.scrollWidth>child.clientWidth+2||rect(child).left<rect(row).left-2||rect(child).right>rect(row).right+2)errors.push('comparison cell overflow: '+child.textContent.trim().slice(0,60));
   }
   if(viewport<=700)for(let i=1;i<children.length;i++)if(rect(children[i]).top<rect(children[i-1]).bottom-1)errors.push('comparison mobile overlap');
  }
 }
 // Native captions are also subject to width checks. In a deliberately
 // scrollable numeric table the caption must span at least the visible area.
 let captionsChecked=0;
 for(const cap of main.querySelectorAll('table>caption')){
  const table=cap.parentElement;
  if(!visible(table))continue;
  let width=rect(table).width;
  for(let p=table.parentElement;p&&p!==main;p=p.parentElement){
   const cs=getComputedStyle(p);
   if(['auto','scroll'].includes(cs.overflowX)&&p.scrollWidth>p.clientWidth+2)width=Math.min(width,p.clientWidth);
  }
  captionsChecked++;
  const r=rect(cap);
  if(!visible(cap)||r.width<width*.9)errors.push('native table caption width: '+cap.textContent.trim().slice(0,100)+' ('+Math.round(r.width)+' / '+Math.round(width)+')');
 }
 // Prospective prose-list component: native marker, inset from paragraph,
 // and a shared hanging indent. Legacy bespoke lists are not restyled here.
 let indentedListsChecked=0;
 const proseLists=[...main.querySelectorAll('article ul.guide-bullets,article ol.guide-bullets')];
 if(['/commercial-tenant-onboarding-queensland','/commercial-property-budget-queensland'].includes(location.pathname)){
  // Related guides is a separate navigation component, added sitewide by #266.
  // Its native marker and indentation are still checked by proseLists below.
  const ordinary=[...main.querySelectorAll('article .ar-sec:not(#related-guides) > ul,article .ar-sec:not(#related-guides) > ol')];
  if(ordinary.length!==2||ordinary.some(l=>!l.classList.contains('guide-bullets')))errors.push('new guide prose list missing approved indentation component');
 }
 for(const list of proseLists){
  if(!visible(list))continue;
  indentedListsChecked++;
  const lr=rect(list),cs=getComputedStyle(list),indent=parseFloat(cs.paddingInlineStart);
  const expectedType=list.tagName==='UL'?'disc':'decimal';
  if(indent<27||cs.listStylePosition!=='outside'||cs.listStyleType!==expectedType)errors.push('prose list marker or indentation');
  for(const item of list.children){
   if(item.tagName!=='LI'||!visible(item))continue;
   const ir=rect(item),isc=getComputedStyle(item);
   const itemInset=ir.left+parseFloat(isc.paddingInlineStart)-lr.left;
   if(itemInset<31||ir.right>lr.right+2||isc.display!=='list-item'||isc.listStyleType!==expectedType||isc.listStylePosition!=='outside')errors.push('prose list item hanging indent or marker: '+item.textContent.trim().slice(0,70));
  }
 }
 const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);let n,count=0;
 const clipping=new Set();
 while(n=walker.nextNode()){
  const e=n.parentElement,t=n.textContent.trim();
  if(!t||!visible(e)||e.closest('script,style,noscript,[aria-hidden="true"]'))continue;
  const range=document.createRange();range.selectNodeContents(n);
  for(const r of range.getClientRects()){
   if(r.width<.5||r.height<.5)continue;count++;
   let scroll=false,clip=false,hidden=false;
   for(let p=e;p&&p!==main;p=p.parentElement){
    const cs=getComputedStyle(p),b=rect(p);
    // Deliberately visually hidden, screen-reader-accessible column headers in stacked tables.
    if(p.tagName==='THEAD'&&cs.position==='absolute'&&p.clientWidth<=1&&p.clientHeight<=1&&cs.clipPath!=='none'){hidden=true;break;}
    if(!['hidden','clip','auto','scroll'].includes(cs.overflowX))continue;
    if(r.left<b.left-2||r.right>b.left+p.clientWidth+2){
     if(['auto','scroll'].includes(cs.overflowX)&&p.scrollWidth>p.clientWidth+2&&e.closest('table')&&!e.closest('.guide-compare,.sm-compare')){
      scroll=true;scrollTables.add((p.className||p.tagName).toString());break;
     }
     if(['auto','scroll'].includes(cs.overflowX)&&p.scrollWidth>p.clientWidth+2&&e.closest('svg')&&p.matches('.dq-chart-scroll[tabindex="0"][role="region"][aria-label][aria-describedby]')&&visible(document.getElementById(p.getAttribute('aria-describedby')))){
      scroll=true;break;
     }
     clip=true;break;
    }
   }
   if(!hidden&&(clip||(!scroll&&(r.left<-2||r.right>viewport+2))))clipping.add(t.slice(0,100));
  }
 }
 for(const a of main.querySelectorAll('a.btn,button.btn,button.form-submit')){
  if(!visible(a))continue;
  const r=rect(a);
  if(r.width<=0||r.height<44||r.left<-2||r.right>viewport+2)errors.push('CTA bounds: '+a.textContent.trim());
 }
 const faq=[...main.querySelectorAll('details')];
 if(faq.some(d=>!d.open))errors.push('FAQ not expanded');
 return {width:viewport,documentWidth:document.documentElement.scrollWidth,textRects:count,captionsChecked,indentedListsChecked,errors:[...new Set(errors)],clipped:[...clipping],scrollableNativeTables:[...scrollTables]};
}"""

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def translate_path(self,path):
        result=Path(super().translate_path(path))
        if result.is_dir(): return str(result/"index.html")
        if not result.exists() and result.with_suffix(".html").exists():return str(result.with_suffix(".html"))
        return str(result)
    def do_POST(self): self.send_error(405)
    do_PUT=do_PATCH=do_DELETE=do_POST

def capture(page, filename):
    height=page.evaluate("document.documentElement.scrollHeight")
    if height<=32000:
        page.screenshot(path=str(OUT/filename),full_page=True,animations="disabled")
    else:
        for i,fraction in enumerate((0,.25,.5,.75,1)):
            page.evaluate("(f)=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f)",fraction)
            page.screenshot(path=str(OUT/filename.replace(".png",f"-part-{i+1}.png")),animations="disabled")
        page.evaluate("scrollTo(0,0)")

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    paths=[p for p,_,_ in cards((ROOT/"guides.html").read_text())][SHARD::SHARDS]
    assert paths
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}"
    fonts=(ROOT/"assets/fonts/rc-local-fonts.v1.css").read_text().replace("url('/assets/",f"url('{origin}/assets/").replace('url("/assets/',f'url("{origin}/assets/').replace("url(/assets/",f"url({origin}/assets/")
    results=[]
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,ENGINE).launch()
            try:
                for mobile in (True,False):
                    group=[w for w in WIDTHS if (w<=430)==mobile]
                    context=browser.new_context(viewport={"width":group[0],"height":844 if mobile else 1000},is_mobile=mobile,has_touch=mobile,device_scale_factor=1,service_workers="block",reduced_motion="reduce")
                    def route(r):
                        if r.request.url.startswith(origin+"/") and r.request.method in ("GET","HEAD"):
                            r.continue_()
                        elif r.request.url.startswith("https://fonts.googleapis.com/"):
                            r.fulfill(status=200,content_type="text/css",body=fonts)
                        else:r.abort()
                    context.route("**/*",route)
                    page=context.new_page()
                    for path in paths:
                        page.set_viewport_size({"width":group[0],"height":844 if mobile else 1000})
                        response=page.goto(origin+path,wait_until="domcontentloaded",timeout=30000)
                        assert response and response.ok,path
                        page.evaluate("document.fonts.ready")
                        page.evaluate("document.querySelectorAll('main details').forEach(e=>e.open=true)")
                        for width in group:
                            page.set_viewport_size({"width":width,"height":844 if mobile else 1000})
                            for variant in (("normal","enlarged") if mobile else ("normal",)):
                                style=None
                                if variant=="enlarged":
                                    style=page.add_style_tag(content="html {-webkit-text-size-adjust:125%;text-size-adjust:125%}")
                                result=page.evaluate(CHECK)
                                result.update(engine=ENGINE,path=path,variant=variant,expectedWidth=width)
                                if result["width"]!=width: result["errors"].append("layout viewport width mismatch")
                                results.append(result)
                                if variant=="normal" and width in (390,1440) and path in {
                                    "/how-to-assess-commercial-tenant-brisbane",
                                    "/how-to-choose-commercial-property-manager-brisbane",
                                    "/what-does-a-commercial-property-manager-do",
                                    "/how-much-does-a-commercial-buyers-agent-cost-brisbane",
                                    "/what-does-a-commercial-buyers-agent-do",
                                    "/how-do-i-find-commercial-premises-for-my-business-in-brisbane",
                                    "/commercial-property-management-fees-reddit",
                                    "/changing-commercial-property-managers-brisbane",
                                    "/cost-to-lease-commercial-property-brisbane",
                                    "/buy-warehouse-trade-business-brisbane",
                                    "/commercial-property-inspection-checklist-queensland",
                                    "/how-to-expand-your-restaurant-brand-brisbane-south-east-queensland",
                                    "/commercial-property-management-report",
                                    "/managing-commercial-strata-property-queensland",
                                    "/managing-vacant-commercial-property-brisbane",
                                    "/commercial-tenant-onboarding-queensland",
                                    "/commercial-property-budget-queensland",
                                }:
                                    capture(page,f"{path[1:]}-{width}-complete.png")
                                if result["errors"] or result["clipped"]:
                                    print("FAIL",json.dumps(result),flush=True)
                                    if width in (320,390,1440) and variant=="normal":
                                        capture(page,f"{path[1:]}-{width}-failure.png")
                                if style:style.evaluate("e=>e.remove()")
                        print("Checked",ENGINE,"mobile" if mobile else "desktop",path,flush=True)
                    context.close()
            finally:browser.close()
    finally:
        server.shutdown();server.server_close()
        (OUT/"results.json").write_text(json.dumps(results,indent=2))
    failures=[x for x in results if x["errors"] or x["clipped"]]
    print(f"{ENGINE} shard {SHARD}: {len(paths)} guides, {len(results)} combinations, {len(failures)} failures",flush=True)
    if failures:raise SystemExit(1)

if __name__=="__main__":main()
