import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const output=process.env.SDK_QA_OUTPUT;
assert.ok(output&&path.isAbsolute(output));fs.mkdirSync(output,{recursive:true});
const {chromium}=await import(pathToFileURL(path.join(process.env.SDK_PLAYWRIGHT_MODULE,'index.mjs')).href);
const browser=await chromium.launch({executablePath:process.env.SDK_CHROME_BIN,headless:false,args:[
 '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-default-browser-check',
 '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE www.googletagmanager.com',
]});
const ids=new Set(['G-D0RB6DF7H3','AW-18457265873']);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const fixtureHost='https://represent.au',previewHost='https://preview.represent-commercial.pages.dev';
const campaigns=[{path:'/buy-business-premises',folder:'buy-business-premises',loader:'measurement.live.v7.js',frame:'bbp-google-visitor-frame',api:'RCBusinessPremisesMeasurement'},
 {path:'/buy-business-premises-brisbane',folder:'buy-premises-ads',loader:'measurement.v2.js',frame:'bpa-google-visitor-frame',api:'RCPremisesAdsMeasurement'}];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.ico':'image/x-icon','.json':'application/json'};
const summaries=[],layouts=[];
function sdkRequest(req){try{const u=new URL(req.url());return req.method()==='GET'&&req.resourceType()==='script'&&u.origin==='https://www.googletagmanager.com'&&['/gtag/js','/gtag/destination'].includes(u.pathname)&&u.searchParams.getAll('id').length===1&&ids.has(u.searchParams.get('id'))&&!u.username&&!u.password;}catch{return false;}}
function events(captures){const result=[];for(const c of captures){const u=new URL(c.url),base=new URLSearchParams(u.search);if(base.get('tid')!=='G-D0RB6DF7H3')continue;const parts=(c.body||'').split('\n').filter(Boolean);for(const body of parts.length?parts:['']){const q=new URLSearchParams(base);for(const [k,v]of new URLSearchParams(body))q.set(k,v);if(q.has('en'))result.push({name:q.get('en'),ms:q.has('_et')?Number(q.get('_et')):null,percent:q.get('epn.percent_scrolled'),time:c.time});}}return result;}
const fixture=c=>`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Isolated candidate test</title><style>body{font:16px system-ui}#space{height:2800px}</style></head><body><label for="canary">Synthetic field</label><input id="canary" type="email"><div id="space">Synthetic page, no enquiry submission.</div><p>End.</p><script src="/rc-measurement.v1.js"></script><script src="/assets/buy-business-premises/url-data.v1.js"></script><script src="/assets/campaign-engagement.v1.js"></script><script src="/assets/${c.folder}/${c.loader}"></script></body></html>`;
async function setup(c,{sdk=false,full=false,query='',width=1280}={}){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900}}),captures=[],network=[],errors=[];
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());const record={method:req.method(),type:req.resourceType(),origin:u.origin,path:u.pathname,action:'blocked'};network.push(record);
  if(sdk&&sdkRequest(req)){record.action='sdk-read';return route.continue();}
  if(sdk&&['analytics.google.com','www.google-analytics.com','region1.google-analytics.com','stats.g.doubleclick.net','www.google.com','www.google.com.au','www.googleadservices.com','googleads.g.doubleclick.net'].includes(u.hostname)){
   captures.push({url:req.url(),body:req.postData()||'',time:Date.now()});record.action='captured-in-memory';return route.fulfill({status:204,body:''});
  }
  if(req.method()==='GET'&&[fixtureHost,previewHost].includes(u.origin)){
   if(u.pathname==='/sdk-away'){record.action='fixture';return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic away</title><p>No tracking.</p>'});}
   if(!full&&u.pathname===c.path){record.action='fixture';return route.fulfill({contentType:'text/html',body:fixture(c)});}
   let name=u.pathname==='/'?'index.html':u.pathname.slice(1);
   if(!path.extname(name)&&fs.existsSync(path.join(root,name+'.html')))name+='.html';
   if(name.endsWith('/'))name+='index.html';
   const file=path.resolve(root,name),rel=path.relative(root,file),ext=path.extname(file);
   if(!rel.startsWith('..')&&!rel.split(path.sep).some(p=>p.startsWith('.'))&&!/^(api|functions|scripts|private)\//.test(rel)&&mime[ext]&&fs.existsSync(file)&&fs.statSync(file).isFile()){
    record.action='source-fixture';return route.fulfill({contentType:mime[ext],body:fs.readFileSync(file)});
   }
  }
  return route.abort('blockedbyclient');
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
 await page.goto((sdk?fixtureHost:previewHost)+c.path+query,{waitUntil:'load'});await page.bringToFront();
 return {context,page,captures,network,errors};
}
try{
 for(const width of [1280,390])for(const c of campaigns){
  const t=await setup(c,{sdk:true,width});
  try{
   await t.page.locator('#canary').fill('SDK_CANARY_DO_NOT_SEND@synthetic.invalid');
   await t.page.waitForFunction(id=>{const f=document.getElementById(id);return f?.contentWindow?.rcCampaignFrameMetrics&&f.contentWindow.google_tag_manager;},c.frame);
   await pause(6500);
   assert.equal(events(t.captures).filter(e=>e.name==='scroll').length,0,'No automatic empty-frame scroll');
   assert.equal(events(t.captures).filter(e=>e.name==='page_view').length,1,'Existing page view survives');
   const shape=await t.page.evaluate(id=>{const f=document.getElementById(id),s=getComputedStyle(f),d=f.contentDocument;return {visibility:s.visibility,pointer:s.pointerEvents,inert:f.inert,width:f.getBoundingClientRect().width,height:f.getBoundingClientRect().height,forms:d.forms.length,focus:d.hasFocus(),scrollHeight:d.documentElement.scrollHeight,viewport:d.documentElement.clientHeight};},c.frame);
   assert.equal(shape.visibility,'hidden');assert.equal(shape.pointer,'none');assert.equal(shape.inert,true);assert.equal(shape.width,1);assert.equal(shape.height,1);assert.equal(shape.forms,0);assert.equal(shape.focus,false);assert.ok(shape.scrollHeight>shape.viewport);
   await pause(5500);await t.page.mouse.move(100,700);await t.page.mouse.wheel(0,4000);await pause(6000);
   let collected=events(t.captures),scroll=collected.filter(e=>e.name==='scroll');assert.equal(scroll.length,1,'One real parent 90% scroll');assert.equal(scroll[0].percent,'90');assert.ok(scroll[0].ms>=9000&&scroll[0].ms<22000,'Real parent foreground time reaches SDK');
   await t.page.mouse.wheel(0,50);await pause(500);assert.equal(events(t.captures).filter(e=>e.name==='scroll').length,1);
   const away=await t.context.newPage();const awayCdp=await t.context.newCDPSession(away);await awayCdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});await away.goto(fixtureHost+'/sdk-away');await away.bringToFront();await pause(6500);
   const hidden=await t.page.evaluate(()=>({visibility:document.visibilityState,focus:document.hasFocus()}));assert.ok(hidden.visibility==='hidden'||!hidden.focus,'Real tab switch must suspend the collector');
   const beforeReturn=events(t.captures).filter(e=>e.name==='passive_engagement').length;
   await t.page.bringToFront();await t.page.locator('#canary').click();await pause(2200);
   await t.page.evaluate(()=>window.RCCampaignEngagement.create({window}).flush());await pause(6000);
   collected=events(t.captures);const active=collected.filter(e=>e.name==='passive_engagement');assert.ok(active.length>beforeReturn);assert.ok(active.at(-1).ms>=1000&&active.at(-1).ms<6000,'Background dwell is excluded');
   await t.page.evaluate(api=>window[api].snapshot({id:'bp-00000000-0000-4000-8000-000000000001',payload:{first_name:'RC Tracking Check',email:'qa@synthetic.invalid'}}),c.api);await pause(500);
   assert.equal(await t.page.locator('#'+c.frame).count(),0,'QA recognition removes measurement frame');
   assert.ok(!JSON.stringify(t.captures).includes('SDK_CANARY_DO_NOT_SEND'),'No field-value leakage');
   assert.equal(collected.filter(e=>/form_start|form_submit|booked|confirmed|generate_lead/.test(e.name)).length,0);
   assert.equal(t.errors.length,0);assert.ok(t.network.filter(r=>r.action==='sdk-read').every(r=>r.method==='GET'&&r.origin==='https://www.googletagmanager.com'));
   const summary={path:c.path,width,passed:true,shape,events:collected,backgroundState:hidden,automaticScrollBeforeParent:0,realParentScrollCount:1,fieldCanaryAbsent:true,qaStopped:true,liveCollectionRequests:0};summaries.push(summary);console.log('CORRECTION_RESULT '+JSON.stringify(summary));
  }catch(error){const diagnostic={path:c.path,width,passed:false,error:String(error),events:events(t.captures),liveCollectionRequests:0};fs.writeFileSync(path.join(output,c.folder+'-'+width+'-failure.json'),JSON.stringify(diagnostic,null,2));console.log('CORRECTION_DIAGNOSTIC '+JSON.stringify(diagnostic));throw error;}finally{await t.context.close();}
  const q=await setup(c,{sdk:true,query:'?rc_test=1'});try{await pause(500);assert.equal(await q.page.locator('#'+c.frame).count(),0);assert.equal(q.network.filter(r=>r.action==='sdk-read').length,0);}finally{await q.context.close();}
 }
 for(const width of [375,390,768,1440])for(const c of campaigns){
  const t=await setup(c,{full:true});try{
   await t.page.setViewportSize({width,height:width>=1000?1000:844});await t.page.evaluate(()=>document.fonts.ready);await pause(900);
   const r=await t.page.evaluate(()=>({width:innerWidth,pageWidth:document.documentElement.scrollWidth,h1:document.querySelectorAll('h1').length,forms:[...document.forms].map(f=>({id:f.id,action:f.getAttribute('action'),names:[...f.elements].map(x=>x.name)}))}));assert.ok(r.pageWidth<=r.width,'No page overflow');assert.equal(r.h1,1);assert.equal(t.network.filter(r=>r.action==='sdk-read').length,0,'Preview gate blocks SDK');layouts.push({path:c.path,...r});
   if([390,1440].includes(width))await t.page.screenshot({path:path.join(output,c.folder+'-'+width+'.png')});
  }finally{await t.context.close();}
 }
 fs.writeFileSync(path.join(output,'correction-results.json'),JSON.stringify({passed:true,chrome:browser.version(),summaries,layouts,liveCollectionRequests:0},null,2)+'\n');console.log('PASS: candidate parent time, real scroll, background exclusion, QA gate and eight responsive layouts.');
}finally{await browser.close();}
