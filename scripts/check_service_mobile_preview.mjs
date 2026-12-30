import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(process.env.RC_MOBILE_QA_ROOT||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const out=path.resolve(process.env.RC_MOBILE_QA_OUTPUT_DIR||path.join(os.tmpdir(),'rc-mobile-conversion-review'));
const phase=process.argv[2]||'before';
const destination=path.join(out,phase);fs.mkdirSync(destination,{recursive:true});
const services=[
  "/business-premises",
  "/tenant-representation",
  "/buyers-agency-owner-occupiers",
  "/commercial-buyer-advisory",
  "/property-owners-investors",
  "/buyers-agency-investors",
  "/commercial-property-management",
  "/commercial-property-leasing",
  "/commercial-asset-management",
  "/buyers-agency",
  "/commercial-lease-negotiation-brisbane"
];
const pages=['/',...services,'/book-a-call','/how-to-negotiate-a-warehouse-lease-in-brisbane','/can-i-buy-the-building-my-business-rents'];
const allowedPages=new Set([...pages,'/contact','/guides']);
const writes=[],missing=[],blocked=[];
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD'){writes.push(req.url);res.writeHead(405);res.end();return;}
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const name=allowedPages.has(pathname)?(pathname==='/'?'index.html':pathname.slice(1)+'.html'):pathname.slice(1);
 const file=path.resolve(root,name),rel=path.relative(root,file),ext=path.extname(file);
 if(rel.startsWith('..')||rel.split(path.sep).some(p=>p.startsWith('.'))||/^(api|functions|scripts|releases)\//.test(rel)||!mime[ext]||!fs.existsSync(file)){
  missing.push(pathname);res.writeHead(404);res.end();return;
 }
 const data=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[ext],'Content-Length':data.length,'X-Robots-Tag':'noindex'});res.end(req.method==='HEAD'?undefined:data);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'rc-mobile-review-'));
const binary=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome');
const chrome=spawn(binary,[
 '--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,
 '--no-first-run','--no-default-browser-check','--disable-background-networking',
 '--disable-component-update','--disable-sync','--disable-default-apps',
 '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
 'about:blank'
],{stdio:['ignore','ignore','pipe']});
let chromeErrors='';chrome.stderr.on('data',v=>{chromeErrors+=v.toString();});
let ws;let nextId=0;const pending=new Map(),handlers=new Map();let mockCalendar=false;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++nextId;const timer=setTimeout(()=>{pending.delete(id);reject(new Error('CDP timeout '+method));},30000);
 pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
});
const on=(method,fn)=>{if(!handlers.has(method))handlers.set(method,[]);handlers.get(method).push(fn);};
const evaluate=async expression=>{
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;
};
const nav=async p=>{
 await send('Page.navigate',{url:origin+p});
 for(let i=0;i<100;i++){
  if(await evaluate('location.pathname==='+JSON.stringify(p)+' && document.readyState==="complete"'))break;
  if(i===99)throw Error('Navigation failed '+p);await delay(50);
 }
 await evaluate('document.fonts.ready.then(()=>true)');
 await evaluate(`window.scrollTo({top:0,left:0,behavior:'instant'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);
 await evaluate(`Promise.race([Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))),new Promise(resolve=>setTimeout(resolve,3000))]).then(()=>true)`);
 await delay(100);
};
const viewport=async (width,dpr=1)=>send('Emulation.setDeviceMetricsOverride',{width,height:width>=1000?1000:844,deviceScaleFactor:dpr,mobile:width<768});
const screenshot=async name=>{
 const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(destination,name+'.png'),Buffer.from(r.data,'base64'));
};
const collect=`(()=>{
 const main=document.querySelector('main'),hero=main.querySelector('section'),img=hero?.querySelector('img');
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};};
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0;
 const links=[...main.querySelectorAll('a[href]')];
 const bookings=links.filter(a=>a.getAttribute('href')==='/book-a-call');
 return {path:location.pathname,width:innerWidth,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,
  h1:main.querySelector('h1')?.innerText,h1Count:main.querySelectorAll('h1').length,
  heroImage:img?{src:img.getAttribute('src'),currentSrc:img.currentSrc.replace(location.origin,''),...rect(img),loading:img.loading,priority:img.fetchPriority,naturalWidth:img.naturalWidth}:null,
  bookingLinks:bookings.map(a=>({text:a.innerText.trim(),tracking:a.dataset.discoveryCall||null,visible:!!visible(a),...rect(a)})),
  forms:[...main.querySelectorAll('form')].map(f=>({id:f.id,action:f.getAttribute('action'),fields:[...f.querySelectorAll('input,select,textarea')].map(e=>({id:e.id,name:e.name,required:e.required,type:e.type}))})),
  brokenImages:[...main.querySelectorAll('img')].filter(i=>i.complete&&!i.naturalWidth&&visible(i)).map(i=>i.getAttribute('src')),
  overflows:[...main.querySelectorAll('*')].filter(e=>visible(e)&&e.getBoundingClientRect().right>innerWidth+2&&!e.closest('table')).slice(0,6).map(e=>({tag:e.tagName,class:e.className,...rect(e)})),
  unnamedControls:[...main.querySelectorAll('button,input:not([type=hidden]),select,textarea')].filter(e=>visible(e)&&!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!(e.labels?.length)&&!['submit','button'].includes(e.type)).map(e=>e.id),
  fonts:document.fonts.status,resources:performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin)).map(r=>({url:r.name.replace(location.origin,''),duration:r.duration,bytes:r.encodedBodySize})),
  paint:performance.getEntriesByType('paint').map(e=>({name:e.name,time:e.startTime})),metrics:window.rcLabMetrics||{}}
})()`;
const report={phase,baseline:'598dcc05cfe10ffc1b6e1a00853b1175f37131bd',origin,method:'Isolated local Chrome; production HTML/assets, external integrations denied; DPR 1 plus selected DPR 2/3 checks. Lab diagnostics, not field Core Web Vitals or conversion rates.',layouts:[],density:[],performance:[],interactions:[],exceptions:[]};
let traceComplete;
try{
 let devtools;
 for(let i=0;i<300;i++){
  const file=path.join(profile,'DevToolsActivePort');if(fs.existsSync(file)){devtools=fs.readFileSync(file,'utf8').split('\n');break;}
  if(chrome.exitCode!==null)throw Error('Chrome exited '+chromeErrors.slice(-500));await delay(100);
 }
 if(!devtools)throw Error('Chrome did not start '+chromeErrors.slice(-500));
 const target=await fetch('http://127.0.0.1:'+devtools[0]+'/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}else for(const fn of handlers.get(m.method)||[])Promise.resolve(fn(m.params)).catch(e=>{if(m.method==='Fetch.requestPaused'&&/Invalid InterceptionId/.test(String(e)))report.cancelledInterceptions=(report.cancelledInterceptions||0)+1;else report.handlerError=String(e);});};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 on('Runtime.exceptionThrown',e=>report.exceptions.push(e.exceptionDetails.text+': '+(e.exceptionDetails.exception?.description||'')));
 on('Tracing.tracingComplete',result=>traceComplete?.(result));
 on('Fetch.requestPaused',async e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'&&e.request.method!=='HEAD'){writes.push(e.request.url);return send('Fetch.failRequest',{requestId:e.requestId,errorReason:'BlockedByClient'});}
  if(mockCalendar&&u.href==='https://link.msgsndr.com/js/form_embed.js')return send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from('/* Isolated calendar loader stub. No real vendor request. */').toString('base64')});
  if(mockCalendar&&u.href==='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr')return send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/html'}],body:Buffer.from('<!doctype html><html><body><p>Isolated calendar fixture. No appointment can be created.</p></body></html>').toString('base64')});
  if(u.origin===origin&&!/^\/(api|functions|_routing|admin|private)(\/|$)/.test(u.pathname))return send('Fetch.continueRequest',{requestId:e.requestId});
  blocked.push(u.origin+u.pathname);return send('Fetch.failRequest',{requestId:e.requestId,errorReason:'BlockedByClient'});
 });
 await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.rcLabMetrics={lcp:null,shifts:[],longTasks:[]};
new PerformanceObserver(l=>{for(const e of l.getEntries())window.rcLabMetrics.lcp={time:e.startTime,tag:e.element?.tagName,id:e.element?.id,url:e.url,size:e.size};}).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.rcLabMetrics.shifts.push({time:e.startTime,value:e.value});}).observe({type:'layout-shift',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries())window.rcLabMetrics.longTasks.push({time:e.startTime,duration:e.duration});}).observe({type:'longtask',buffered:true});`});
 for(const width of [375,390,768,1440]){
  await viewport(width);
  for(const p of pages){
   await nav(p);const r=await evaluate(collect);report.layouts.push(r);
   if([375,1440].includes(width)&&['/tenant-representation','/buyers-agency-owner-occupiers','/commercial-lease-negotiation-brisbane','/commercial-property-management'].includes(p))await screenshot(p.slice(1)+'-'+width);
  }
  console.log(JSON.stringify({phase,width,pages:pages.length,overflow:report.layouts.filter(r=>r.width===width&&r.documentWidth>width+1).map(r=>r.path)}));
 }
 for(const dpr of [2,3]){await viewport(390,dpr);for(const p of ['/tenant-representation','/commercial-property-management']){await nav(p);report.density.push(await evaluate(collect));}}
 // Repeatable cold-cache 4x-CPU mobile lab sample. No field/INP claim.
 await viewport(390);await send('Network.setCacheDisabled',{cacheDisabled:true});
 await send('Emulation.setCPUThrottlingRate',{rate:4});
 await send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
 for(const p of ['/tenant-representation','/commercial-property-management']){
  for(let iteration=1;iteration<=3;iteration++){
   if(iteration===1)await send('Tracing.start',{categories:'devtools.timeline,loading,blink.user_timing',transferMode:'ReturnAsStream'});
   await nav(p);await delay(1000);const r=await evaluate(collect);report.performance.push({...r,iteration});
   if(iteration===1){
    const complete=new Promise(resolve=>{traceComplete=resolve;});await send('Tracing.end');
    const result=await complete;let data='';
    while(true){const part=await send('IO.read',{handle:result.stream});data+=part.data;if(part.eof)break;}
    await send('IO.close',{handle:result.stream});
    fs.writeFileSync(path.join(destination,p.slice(1)+'-trace.json'),data);traceComplete=null;
   }
  }
 }
 await send('Emulation.setCPUThrottlingRate',{rate:1});await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 // Native keyboard/menu/FAQ controls and guide -> service -> booking, without submitting.
 await nav('/how-to-negotiate-a-warehouse-lease-in-brisbane');
 const service=await evaluate(`(()=>{const a=document.querySelector('main a[href="/tenant-representation"]');a.focus();return {href:a.getAttribute('href'),focused:document.activeElement===a};})()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await delay(400);
 if(await evaluate('location.pathname')!=='/tenant-representation')throw Error('Guide -> tenant service did not navigate');
 await evaluate(`document.querySelector('main a[href="/book-a-call"]').focus()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await delay(400);
 if(await evaluate('location.pathname')!=='/book-a-call')throw Error('Service -> booking did not navigate');
 report.interactions.push({guideToServiceToBooking:true,keyboard:true,service});
 mockCalendar=true;await nav('/book-a-call');
 await evaluate(`document.querySelector('#discovery-load').focus()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await delay(600);
 const booking=await evaluate(`({iframe:document.querySelector('#discovery-calendar iframe')?.getAttribute('src'),status:document.querySelector('#discovery-status').textContent,focus:document.activeElement.id,gtagEvents:(window.dataLayer||[]).filter(e=>e[0]==='event').map(e=>e[1])})`);
 if(!booking.iframe||booking.gtagEvents.some(e=>/booked|Lead/.test(e)))throw Error('Booking fixture failed '+JSON.stringify(booking));
 report.interactions.push({mockedCalendar:booking,liveCalendarRequested:false});
 await nav('/commercial-lease-negotiation-brisbane');
 await evaluate("document.querySelector('.nav-toggle').focus()");
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 const menuOpened=await evaluate("document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='true'");
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 const menuClosed=await evaluate("document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='false' && document.activeElement.classList.contains('nav-toggle')");
 if(!menuOpened||!menuClosed)throw Error('Keyboard mobile menu failed');
 report.interactions.push({mobileMenuKeyboard:true});
 const summary=await evaluate(`(()=>{const s=document.querySelector('main details summary');s.focus();return s.parentElement.open;})()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 report.interactions.push({nativeDisclosureKeyboard:await evaluate('document.activeElement.parentElement.open')!==summary});
 report.chrome=await send('Browser.getVersion');
 report.writes=writes;report.missing=[...new Set(missing)];report.blockedOrigins=[...new Set(blocked)];
 report.summary={layouts:report.layouts.length,overflow:report.layouts.filter(r=>r.documentWidth>r.width+1).map(r=>({path:r.path,width:r.width,actual:r.documentWidth})),brokenImages:report.layouts.filter(r=>r.brokenImages.length),unnamedControls:report.layouts.filter(r=>r.unnamedControls.length).map(r=>({path:r.path,ids:r.unnamedControls})),performanceSamples:report.performance.length,writes:writes.length};
 fs.writeFileSync(path.join(destination,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary));
 if(writes.length)throw Error('Unexpected write request blocked');
 if(report.handlerError)throw Error('Browser harness failure '+report.handlerError);
 if(report.interactions.some(r=>r.nativeDisclosureKeyboard===false))throw Error('Keyboard disclosure failed');
} catch(error){
 report.error=String(error);report.writes=writes;report.missing=[...new Set(missing)];
 fs.writeFileSync(path.join(destination,'report.json'),JSON.stringify(report,null,2));throw error;
} finally{
 ws?.close();for(const p of pending.values())clearTimeout(p.timer);pending.clear();chrome.kill('SIGTERM');server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
