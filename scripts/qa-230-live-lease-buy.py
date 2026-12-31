import json, os, sys, re, threading, http.server, functools, pathlib, urllib.parse
from playwright.sync_api import sync_playwright
root=pathlib.Path(os.environ['QA_ROOT']); engine=os.environ['ENGINE']; slug='guide-lease-vs-buy'
out=root/('results-'+engine);out.mkdir(exist_ok=True)
host='https://represent.au'
font=(root/'assets/fonts/rc-local-fonts.v1.css').read_text().replace('url(/assets/fonts/',f'url({host}/assets/fonts/')
booking='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr'
public={'/','/guide-lease-vs-buy','/lease-vs-buy','/buyers-agency-owner-occupiers','/tenant-representation','/guides','/insights','/contact','/book-a-call','/how-do-i-find-commercial-premises-for-my-business-in-brisbane','/renew-or-relocate-commercial-premises-brisbane','/commercial-property-management-report'}
report=[]
geom="""() => {const W=document.documentElement.clientWidth,errs=[], main=document.querySelector('main')||document.body;
if(document.documentElement.scrollWidth>W+1)errs.push('page overflow '+document.documentElement.scrollWidth);
const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&!e.closest('script,style,svg,noscript,.sr-only,[hidden]');
const rects=n=>{const r=document.createRange();r.selectNodeContents(n);return [...r.getClientRects()]};
const iter=(a,fn)=>{let walk=document.createTreeWalker(a,NodeFilter.SHOW_TEXT);while(walk.nextNode()){let n=walk.currentNode,e=n.parentElement;if(n.textContent.trim()&&vis(e))for(const r of rects(n))if(r.width>1&&r.height>1)fn(n,e,r)}};
iter(main,(n,e,r)=>{if(e.closest('.table-scroll,.dq-chart-scroll'))return;if(r.left<-1||r.right>W+1)errs.push('viewport '+n.textContent.trim().slice(0,65));let a=e;
while(a&&a!==document.body){const s=getComputedStyle(a),b=a.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(s.overflowX)&&b.width>4&&(r.left<b.left-2||r.right>b.right+2)){errs.push('clipped '+n.textContent.trim().slice(0,50)+' by '+a.className);break}a=a.parentElement}});
for(const a of main.querySelectorAll('.ar,.dq-answer,.guide-compare,.guide-compare__row>dt,.guide-compare__row>dd,.dq-table th,.dq-table td,.ar-kv dt,.ar-kv dd,.ar-cta,.guide-enquiry .ge-intro,.guide-enquiry .ge-card,.ar-judge')){
if(!vis(a))continue;const b=a.getBoundingClientRect(),s=getComputedStyle(a),z=b.width/a.offsetWidth||1,L=b.left+parseFloat(s.paddingLeft)*z,R=b.right-parseFloat(s.paddingRight)*z;
iter(a,(n,e,r)=>{if(e.closest('.dq-chart-scroll')||(e.closest('.table-scroll')&&!a.matches('.dq-table th,.dq-table td')))return;if(r.left<L-3||r.right>R+3)errs.push('component '+a.className+' '+n.textContent.trim().slice(0,70))})}
for(const a of main.querySelectorAll('table caption,.guide-compare__caption,.dq-financial-caption')){if(!vis(a))continue;const b=a.getBoundingClientRect(),t=(a.closest('.dq-financial-comparison')||a.closest('.dq-table-scroll')||a.closest('table,.guide-compare')).getBoundingClientRect();if(b.width<t.width-4||b.left<t.left-3||b.right>t.right+3)errs.push('caption width '+b.width+' vs '+t.width)}
for(const a of main.querySelectorAll('.guide-bullets')){const s=getComputedStyle(a);if(parseFloat(s.paddingInlineStart)!==28||!['disc','decimal'].includes(s.listStyleType)||s.listStylePosition!=='outside')errs.push('list styling');for(const li of a.children){let k=getComputedStyle(li);if(k.display!=='list-item'||parseFloat(k.paddingInlineStart)!==4)errs.push('list indentation');}}
for(const a of main.querySelectorAll('.ar-cta a.btn,.guide-enquiry a.btn,details.faq__item>summary,.guide-enquiry button[type=submit]')){const b=a.getBoundingClientRect();if(!vis(a)||b.height<43.5||b.left<-1||b.right>W+1)errs.push('CTA geometry '+a.textContent.trim())}
return [...new Set(errs)].slice(0,40)}"""
def context(b,w):
 c=b.new_context(viewport={'width':w,'height':900 if w>700 else 844},device_scale_factor=1,has_touch=w<700,is_mobile=w<700,reduced_motion='reduce',service_workers='block')
 def route(r):
  u=urllib.parse.urlsplit(r.request.url)
  if u.hostname=='fonts.googleapis.com':return r.fulfill(status=200,content_type='text/css',body=font,headers={'access-control-allow-origin':'*'})
  if r.request.method=='GET' and u.netloc==urllib.parse.urlsplit(host).netloc and (u.path in public or u.path.startswith(('/assets/','/cdn-cgi/scripts/')) or re.search(r'\.(css|js|png|jpg|jpeg|webp|svg|ico|woff2?)
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* Mocked existing calendar loader. No external traffic. */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA-only mock calendar. No appointment slots or submissions.</body></html>')
  return r.abort()
 c.route('**/*',route)
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 return c,p,errors
def loadpage(p,url,zoom=1,expand=True):
 res=p.goto(url,wait_until='domcontentloaded',timeout=40000);assert res.status==200,(url,res.status)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 p.evaluate("""async()=>{for(let y=0;y<document.body.scrollHeight;y+=Math.max(350,innerHeight-150)){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(r))}""")
def guide_checks(p):
 assert p.locator('h1').count()==1
 assert 'lease or buy premises?' in p.locator('h1 span.italic').inner_text()
 assert p.locator('.ar-stand').inner_text().startswith('Buying commercial premises is generally worth considering')
 e=p.locator('#local-market-evidence + p')
 for val in ('$161/m²', '$4,731/m²', '52 leases and 54 sales', '$179/m²', '$3,973/m²'):assert val in e.inner_text(),val
 assert e.locator('a[href="/Acacia%20Ridge#market"]').count()==1
 assert e.locator('a[href="/Brendale#market"]').count()==1
 assert p.locator('.guide-compare__row').count()==6
 assert p.locator('.guide-compare__row dd .guide-compare__label').count()==12
 for v in ('$119,000','$159,400','$1,042,193','$1,069,558','$1,500,392','$1,798,721'):assert v in p.locator('.dq-table').inner_text(),v
 assert p.locator('.dq-table').get_attribute('aria-labelledby')=='financial-table-caption'
 assert p.locator('#financial-table-caption').inner_text()=='Illustrative comparison of continuing to lease and buying the unit'
 table=p.locator('.dq-table-scroll')
 assert table.get_attribute('tabindex')=='0' and table.get_attribute('aria-describedby')=='financial-table-scroll-hint'
 table.focus();assert table.evaluate('(e)=>document.activeElement===e')
 # Every numeric string must fit on one line inside its own cell, including enlarged mobile text.
 assert p.locator('.dq-table tbody td').evaluate_all("""cells=>cells.every(e=>{let r=document.createRange();r.selectNodeContents(e);let b=e.getBoundingClientRect(),a=[...r.getClientRects()];return a.length===1 && a[0].left>=b.left-1 && a[0].right<=b.right+1})"""),'numeric cell wraps or overflows'
 if table.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
  table.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert table.evaluate('(e)=>e.scrollLeft>0')
  assert table.evaluate('(e)=>{let b=e.getBoundingClientRect(),c=e.querySelector("tbody tr.is-result:last-child td:last-child").getBoundingClientRect();return c.right<=b.right+2&&c.left>=b.left-2}'),'last numeric cell unreachable'
  table.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('#worked-example a[href="/lease-vs-buy"]').count()==1
 assert p.locator('.dq-chart-scroll').get_attribute('tabindex')=='0'
 chart=p.locator('.dq-chart-scroll')
 chart.focus();assert chart.evaluate('(e)=>document.activeElement===e')
 if chart.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
  chart.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert chart.evaluate('(e)=>e.scrollLeft>0')
  chart.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('#faq details[open]').count()==4
 for selector,destination,label in [('.ar-cta a.btn','/buyers-agency-owner-occupiers#enquiry','Discuss My Property Requirements'),('.guide-enquiry-invite a','#guide-enquiry','Discuss your lease or buy decision'),('.guide-enquiry .guide-booking-option a','/book-a-call','Book a Discovery Call')]:
  a=p.locator(selector);assert a.count()==1 and a.get_attribute('href')==destination and a.inner_text().strip()==label,selector
  assert a.is_visible(),selector
  if destination=='/book-a-call':assert a.get_attribute('data-discovery-call')=='guide'
  a.focus();assert a.evaluate("(e)=>document.activeElement===e")
 assert p.locator('form#guide-form input[name=email][required]').count()==1
 assert p.locator('form#guide-form input[name=first_name][required]').count()==1
 assert p.locator('#guide-form').get_attribute('data-opportunity-type')=='Acquisition Advisory'
 p.evaluate('document.activeElement.blur();scrollTo(0,0)')
with sync_playwright() as pw:
 b=getattr(pw,engine).launch(headless=True)
 for w,z in [(1440,1),(768,1),(390,1),(375,1),(320,1.25)]:
  c,p,errs=context(b,w);loadpage(p,host+'/'+slug,z);guide_checks(p);e=p.evaluate(geom)+errs
  print(w,z,e,flush=True);report.append({'width':w,'zoom':z,'errors':e})
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   if (w,z)==(320,1.25):
    # WebKit caps one image at 32767 pixels; capture every visible region in document order instead.
    regions=p.locator('main > section[data-screen-label="Article header"], main > section[data-screen-label="Direct answer"], .ar-toc, .ar > section.ar-sec, .ar > div.guide-enquiry-invite, #guide-enquiry, footer')
    assert regions.count()>=13,regions.count()
    for index in range(regions.count()):
     regions.nth(index).screenshot(path=str(out/f'candidate-320-1.25-part-{index:02}.png'))
   else:
    p.screenshot(path=str(out/f'candidate-{w}-{z}.png'),full_page=True)
   p.locator('.ar-hero').screenshot(path=str(out/f'candidate-hero-{w}-{z}.png'))
   p.locator('#occupancy-cost').screenshot(path=str(out/f'candidate-comparison-{w}-{z}.png'))
   table=p.locator('.dq-table-scroll')
   table.screenshot(path=str(out/f'candidate-financial-table-{w}-{z}.png'))
   if table.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
    table.evaluate('(e)=>e.scrollLeft=e.scrollWidth')
    table.screenshot(path=str(out/f'candidate-financial-table-right-{w}-{z}.png'))
    table.evaluate('(e)=>e.scrollLeft=0')
   p.locator('#local-market-evidence + p').screenshot(path=str(out/f'candidate-evidence-{w}-{z}.png'))
  c.close()
 # Compare existing style and baseline guide at desktop and mobile; representative routes without submissions.
 for w in (1440,390):
  for path,sel in [('how-do-i-find-commercial-premises-for-my-business-in-brisbane','.ar-hero'),('renew-or-relocate-commercial-premises-brisbane','.ar-hero'),('commercial-property-management-report','.ar-hero')]:
   c,p,errs=context(b,w);loadpage(p,host+'/'+path);p.locator(sel).screenshot(path=str(out/f'reference-{path}-{w}.png'));assert not errs,(path,errs);c.close()
  for path in ['','buyers-agency-owner-occupiers','tenant-representation','guides','insights','lease-vs-buy','contact','book-a-call']:
   c,p,errs=context(b,w);loadpage(p,host+'/'+path,expand=False)
   assert p.locator('h1').count()==1,(path,w)
   assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),(path,w,'overflow')
   assert not errs,(path,w,errs)
   if path=='lease-vs-buy':
    assert '3,819,717' in p.locator('main').inner_text(), 'existing default calculator result'
   c.close()
 # Follow exact closing booking link and mock calendar load, no real calendar request or slot selection.
 c,p,errs=context(b,390);loadpage(p,host+'/'+slug);p.locator('.guide-enquiry .guide-booking-option a').click();p.wait_for_url(host+'/book-a-call')
 assert p.locator('#discovery-load').is_visible()
 assert p.locator('a[data-discovery-call="calendar-fallback"]').get_attribute('href')==booking
 p.locator('#discovery-load').click()
 p.locator('#discovery-calendar iframe').wait_for(state='visible',timeout=15000)
 assert p.locator('#discovery-calendar iframe').get_attribute('src')==booking
 assert 'Choose a time' in p.locator('#discovery-status').inner_text()
 assert not errs,errs
 p.screenshot(path=str(out/'booking-mocked.png'),full_page=True);c.close();b.close()
 (out/'report.json').write_text(json.dumps(report,indent=2))
 print('Production browser and representative routes, booking destination/mock calendar passed; no external provider traffic or submissions',flush=True)
 if any(x['errors'] for x in report):sys.exit(1)
,u.path,re.I)):return r.continue_()
  if r.request.method=='GET' and r.request.url=='https://link.msgsndr.com/js/form_embed.js':return r.fulfill(status=200,content_type='text/javascript',body='/* Mocked existing calendar loader. No external traffic. */')
  if r.request.method=='GET' and r.request.url==booking:return r.fulfill(status=200,content_type='text/html',body='<html><body>QA-only mock calendar. No appointment slots or submissions.</body></html>')
  return r.abort()
 c.route('**/*',route)
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 return c,p,errors
def loadpage(p,url,zoom=1,expand=True):
 res=p.goto(url,wait_until='domcontentloaded',timeout=40000);assert res.status==200,(url,res.status)
 if zoom!=1:p.add_style_tag(content='body{zoom:'+str(zoom)+'}')
 if expand:p.evaluate("() => document.querySelectorAll('main details').forEach(x=>x.open=true)")
 p.evaluate("""async () => {await document.fonts.ready;await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'),document.fonts.load('italic 400 40px "Cormorant Garamond"'),document.fonts.load('400 16px "DM Sans"')]);}""")
 assert p.evaluate("""() => ['700 40px "Barlow Condensed"','italic 400 40px "Cormorant Garamond"','400 16px "DM Sans"'].every(x=>document.fonts.check(x))""")
 p.evaluate("""async()=>{for(let y=0;y<document.body.scrollHeight;y+=Math.max(350,innerHeight-150)){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(r))}""")
def guide_checks(p):
 assert p.locator('h1').count()==1
 assert 'lease or buy premises?' in p.locator('h1 span.italic').inner_text()
 assert p.locator('.ar-stand').inner_text().startswith('Buying commercial premises is generally worth considering')
 e=p.locator('#local-market-evidence + p')
 for val in ('$161/m²', '$4,731/m²', '52 leases and 54 sales', '$179/m²', '$3,973/m²'):assert val in e.inner_text(),val
 assert e.locator('a[href="/Acacia%20Ridge#market"]').count()==1
 assert e.locator('a[href="/Brendale#market"]').count()==1
 assert p.locator('.guide-compare__row').count()==6
 assert p.locator('.guide-compare__row dd .guide-compare__label').count()==12
 for v in ('$119,000','$159,400','$1,042,193','$1,069,558','$1,500,392','$1,798,721'):assert v in p.locator('.dq-table').inner_text(),v
 assert p.locator('.dq-table').get_attribute('aria-labelledby')=='financial-table-caption'
 assert p.locator('#financial-table-caption').inner_text()=='Illustrative comparison of continuing to lease and buying the unit'
 table=p.locator('.dq-table-scroll')
 assert table.get_attribute('tabindex')=='0' and table.get_attribute('aria-describedby')=='financial-table-scroll-hint'
 table.focus();assert table.evaluate('(e)=>document.activeElement===e')
 # Every numeric string must fit on one line inside its own cell, including enlarged mobile text.
 assert p.locator('.dq-table tbody td').evaluate_all("""cells=>cells.every(e=>{let r=document.createRange();r.selectNodeContents(e);let b=e.getBoundingClientRect(),a=[...r.getClientRects()];return a.length===1 && a[0].left>=b.left-1 && a[0].right<=b.right+1})"""),'numeric cell wraps or overflows'
 if table.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
  table.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert table.evaluate('(e)=>e.scrollLeft>0')
  assert table.evaluate('(e)=>{let b=e.getBoundingClientRect(),c=e.querySelector("tbody tr.is-result:last-child td:last-child").getBoundingClientRect();return c.right<=b.right+2&&c.left>=b.left-2}'),'last numeric cell unreachable'
  table.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('#worked-example a[href="/lease-vs-buy"]').count()==1
 assert p.locator('.dq-chart-scroll').get_attribute('tabindex')=='0'
 chart=p.locator('.dq-chart-scroll')
 chart.focus();assert chart.evaluate('(e)=>document.activeElement===e')
 if chart.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
  chart.evaluate('(e)=>e.scrollLeft=e.scrollWidth');assert chart.evaluate('(e)=>e.scrollLeft>0')
  chart.evaluate('(e)=>e.scrollLeft=0')
 assert p.locator('#faq details[open]').count()==4
 for selector,destination,label in [('.ar-cta a.btn','/buyers-agency-owner-occupiers#enquiry','Discuss My Property Requirements'),('.guide-enquiry-invite a','#guide-enquiry','Discuss your lease or buy decision'),('.guide-enquiry .guide-booking-option a','/book-a-call','Book a Discovery Call')]:
  a=p.locator(selector);assert a.count()==1 and a.get_attribute('href')==destination and a.inner_text().strip()==label,selector
  assert a.is_visible(),selector
  if destination=='/book-a-call':assert a.get_attribute('data-discovery-call')=='guide'
  a.focus();assert a.evaluate("(e)=>document.activeElement===e")
 assert p.locator('form#guide-form input[name=email][required]').count()==1
 assert p.locator('form#guide-form input[name=first_name][required]').count()==1
 assert p.locator('#guide-form').get_attribute('data-opportunity-type')=='Acquisition Advisory'
 p.evaluate('document.activeElement.blur();scrollTo(0,0)')
with sync_playwright() as pw:
 b=getattr(pw,engine).launch(headless=True)
 for w,z in [(1440,1),(768,1),(430,1),(393,1),(390,1),(375,1),(320,1),(430,1.25),(393,1.25),(390,1.25),(375,1.25),(320,1.25)]:
  c,p,errs=context(b,w);loadpage(p,host+'/'+slug,z);guide_checks(p);e=p.evaluate(geom)+errs
  print(w,z,e,flush=True);report.append({'width':w,'zoom':z,'errors':e})
  if (w,z) in [(1440,1),(390,1),(320,1.25)]:
   if (w,z)==(320,1.25):
    # WebKit caps one image at 32767 pixels; capture every visible region in document order instead.
    regions=p.locator('main > section[data-screen-label="Article header"], main > section[data-screen-label="Direct answer"], .ar-toc, .ar > section.ar-sec, .ar > div.guide-enquiry-invite, #guide-enquiry, footer')
    assert regions.count()>=13,regions.count()
    for index in range(regions.count()):
     regions.nth(index).screenshot(path=str(out/f'candidate-320-1.25-part-{index:02}.png'))
   else:
    p.screenshot(path=str(out/f'candidate-{w}-{z}.png'),full_page=True)
   p.locator('.ar-hero').screenshot(path=str(out/f'candidate-hero-{w}-{z}.png'))
   p.locator('#occupancy-cost').screenshot(path=str(out/f'candidate-comparison-{w}-{z}.png'))
   table=p.locator('.dq-table-scroll')
   table.screenshot(path=str(out/f'candidate-financial-table-{w}-{z}.png'))
   if table.evaluate('(e)=>e.scrollWidth>e.clientWidth+2'):
    table.evaluate('(e)=>e.scrollLeft=e.scrollWidth')
    table.screenshot(path=str(out/f'candidate-financial-table-right-{w}-{z}.png'))
    table.evaluate('(e)=>e.scrollLeft=0')
   p.locator('#local-market-evidence + p').screenshot(path=str(out/f'candidate-evidence-{w}-{z}.png'))
  c.close()
 # Compare existing style and baseline guide at desktop and mobile; representative routes without submissions.
 for w in (1440,390):
  for path,sel in [('baseline.html','.ar-hero'),('how-do-i-find-commercial-premises-for-my-business-in-brisbane','.ar-hero'),('renew-or-relocate-commercial-premises-brisbane','.ar-hero'),('commercial-property-management-report','.ar-hero')]:
   c,p,errs=context(b,w);loadpage(p,host+'/'+path);p.locator(sel).screenshot(path=str(out/f'reference-{path}-{w}.png'));assert not errs,(path,errs);c.close()
  for path in ['','buyers-agency-owner-occupiers','tenant-representation','guides','insights','lease-vs-buy','contact','book-a-call']:
   c,p,errs=context(b,w);loadpage(p,host+'/'+path,expand=False)
   assert p.locator('h1').count()==1,(path,w)
   assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),(path,w,'overflow')
   assert not errs,(path,w,errs)
   if path=='lease-vs-buy':
    assert '3,819,717' in p.locator('main').inner_text(), 'existing default calculator result'
   c.close()
 # Follow exact closing booking link and mock calendar load, no real calendar request or slot selection.
 c,p,errs=context(b,390);loadpage(p,host+'/'+slug);p.locator('.guide-enquiry .guide-booking-option a').click();p.wait_for_url(host+'/book-a-call')
 assert p.locator('#discovery-load').is_visible()
 assert p.locator('a[data-discovery-call="calendar-fallback"]').get_attribute('href')==booking
 p.locator('#discovery-load').click()
 p.locator('#discovery-calendar iframe').wait_for(state='visible',timeout=15000)
 assert p.locator('#discovery-calendar iframe').get_attribute('src')==booking
 assert 'Choose a time' in p.locator('#discovery-status').inner_text()
 assert not errs,errs
 p.screenshot(path=str(out/'booking-mocked.png'),full_page=True);c.close();b.close()
 (out/'report.json').write_text(json.dumps(report,indent=2))
 print('Representative and booking destination/mock calendar checks passed; no external provider traffic or submissions',flush=True)
 if any(x['errors'] for x in report):sys.exit(1)
