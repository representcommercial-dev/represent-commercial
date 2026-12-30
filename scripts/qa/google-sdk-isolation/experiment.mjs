export default async ({browser,scenarios,waitMs=12000,viewport={width:1280,height:900},bootstrap='ga4'}) => {
 const TARGET='G-D0RB6DF7H3';
 const CASES=scenarios||['top-level','hidden-frame','visible-unfocused-frame','focused-frame'];
 const LOADER=bootstrap==='campaign'?'AW-18457265873':TARGET;
 const WAIT_MS=waitMs;
 const reports=[];
 const allowedIds=new Set([TARGET,'AW-18457265873']);
 const fixture='https://measurement-fixture.invalid';
 const allowedScript=(request)=>{
  try {const u=new URL(request.url());return request.method()==='GET'&&request.resourceType()==='script'&&u.origin==='https://www.googletagmanager.com'&&!u.username&&!u.password&&['/gtag/js','/gtag/destination'].includes(u.pathname)&&u.searchParams.getAll('id').length===1&&allowedIds.has(u.searchParams.get('id'));}catch{return false;}
 };
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function installTransportStubs() {
  const local=[];
  const capture=(transport,url,body)=>{
   const item={id:location.href+'|'+performance.timeOrigin+'|'+local.length,frame:location.href,transport,url:String(url),timeMs:Math.round(performance.now()),body:null};local.push(item);
   const emit=()=>{console.log('__ISOLATED_SDK_CAPTURE__'+JSON.stringify(item));try{window.__captureSDKTransport({...item});}catch{}};
   emit();
   const save=value=>{item.body=String(value??'');emit();};
   if(body&&typeof body.text==='function')Promise.resolve(body.text()).then(save,()=>save('[unreadable body]'));else save(body);
  };
  Object.defineProperty(window,'__isolatedTransportLog',{value:local});
  Object.defineProperty(navigator,'sendBeacon',{configurable:false,writable:false,value:function(url,body){capture('beacon',url,body);return true;}});
  Object.defineProperty(window,'fetch',{configurable:false,writable:false,value:function(input,init){capture('fetch',input?.url||input,init?.body);return Promise.resolve(new Response(null,{status:204}));}});
  class BlockedXHR extends EventTarget {
   open(method,url){this.method=method;this.url=url;}
   setRequestHeader(){}
   send(body){capture('xhr',this.url,body);throw new Error('Isolated SDK test: XHR never reaches a network');}
   abort(){}
  }
  Object.defineProperty(window,'XMLHttpRequest',{configurable:false,writable:false,value:BlockedXHR});
  Object.defineProperty(window,'WebSocket',{configurable:false,writable:false,value:class{constructor(){throw new Error('Isolated SDK test: WebSocket disabled');}}});
  Object.defineProperty(window,'EventSource',{configurable:false,writable:false,value:class{constructor(){throw new Error('Isolated SDK test: EventSource disabled');}}});
  Object.defineProperty(window,'open',{configurable:false,writable:false,value:()=>null});
 }
 const html=child=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://www.googletagmanager.com; style-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; frame-src https://measurement-fixture.invalid; form-action 'none'; object-src 'none'; base-uri 'none'"><title>Synthetic SDK ${child?'child':'parent'} control</title><style>body{font:16px system-ui;margin:${child?'8':'24'}px}button{padding:14px}#space{height:2400px}iframe{width:400px;height:180px;max-width:100%}iframe[hidden]{display:none}</style></head><body>${child?'':"<button id=focus-control type=button>Parent focus control</button><div id=space>Synthetic content only. No business enquiry or booking controls.</div><p>End of synthetic page.</p>"}</body></html>`;
 try {
  for(const scenario of CASES) {
   const context=await browser.newContext({serviceWorkers:'block',viewport});
   const network=[],captures=[],errors=[],loadedScripts=[],captureIndex=new Map();
   const record=item=>{if(captureIndex.has(item.id))Object.assign(captures[captureIndex.get(item.id)],item);else{captureIndex.set(item.id,captures.length);captures.push(item);}};
   let page;
   try {
    await context.exposeBinding('__captureSDKTransport',(_source,item)=>record(item));
    await context.addInitScript(installTransportStubs);
    await context.route('**/*',async route=>{
     const request=route.request();const record={method:request.method(),type:request.resourceType(),url:request.url(),action:'blocked'};network.push(record);
     try {
      const u=new URL(request.url());
      if(request.method()==='GET'&&request.resourceType()==='document'&&u.origin===fixture&&['/parent','/child','/away'].includes(u.pathname)&&!u.search){record.action='fixture_fulfilled';await route.fulfill({status:200,contentType:'text/html',body:html(u.pathname==='/child')});return;}
      if(allowedScript(request)){record.action='sdk_static_read';await route.continue();return;}
     }catch(error){errors.push('Route handling: '+String(error));}
     await route.abort('blockedbyclient');
    });
    page=await context.newPage();
    page.on('console',message=>{const text=message.text();if(text.startsWith('__ISOLATED_SDK_CAPTURE__')){try{record(JSON.parse(text.slice('__ISOLATED_SDK_CAPTURE__'.length)));}catch{errors.push('Invalid local transport capture');}}});
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{if(allowedScript(r.request()))loadedScripts.push({url:r.url(),status:r.status()});});
    await page.goto(fixture+'/parent',{waitUntil:'load'});
    await page.bringToFront();
    // Prove the transport overrides before any SDK is introduced, on a nonexistent host.
    const boundary=await page.evaluate(async()=>{
     navigator.sendBeacon('https://transport-proof.invalid/collect','proof-beacon');
     const response=await fetch('https://transport-proof.invalid/collect',{method:'POST',body:'proof-fetch'});
     let xhrBlocked=false;try{const x=new XMLHttpRequest();x.open('POST','https://transport-proof.invalid/collect');x.send('proof-xhr');}catch{xhrBlocked=true;}
     return {stubs:window.__isolatedTransportLog.length,fetchStatus:response.status,xhrBlocked,forms:document.forms.length};
    });
    if(boundary.stubs!==3||boundary.fetchStatus!==204||!boundary.xhrBlocked||boundary.forms!==0)throw new Error('Pre-SDK transport boundary failed');
    let sdkFrame=page.mainFrame();
    if(scenario!=='top-level') {
     await page.evaluate(({hidden,url})=>{const f=document.createElement('iframe');f.id='measurement-frame';f.title='Synthetic form-free SDK child';f.hidden=hidden;f.tabIndex=-1;f.setAttribute('aria-hidden',String(hidden));f.src=url;document.body.prepend(f);},{hidden:scenario==='hidden-frame',url:fixture+'/child'});
     const element=await page.waitForSelector('#measurement-frame',{state:'attached'});sdkFrame=await element.contentFrame();await sdkFrame.waitForSelector('body',{state:'attached'});
    }
    await page.locator('#focus-control').click();
    await sdkFrame.evaluate(({id,loader,bootstrap})=>{
     window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments);};
     gtag('js',new Date());
     const config={send_page_view:false,page_location:'https://measurement-fixture.invalid/campaign',page_referrer:'',page_title:'Isolated synthetic SDK control',client_id:'101.101',allow_google_signals:false,allow_ad_personalization_signals:false};
     if(bootstrap==='campaign')gtag('config',loader,config);
     gtag('config',id,config);
     gtag('event','page_view',{send_to:id,page_location:'https://measurement-fixture.invalid/campaign',page_referrer:'',page_title:'Isolated synthetic SDK control'});
    },{id:TARGET,loader:LOADER,bootstrap});
    await sdkFrame.addScriptTag({url:'https://www.googletagmanager.com/gtag/js?id='+LOADER});
    if(scenario==='focused-frame')await page.locator('#measurement-frame').click({position:{x:40,y:40}});
    const initial=await sdkFrame.evaluate(()=>({visibility:document.visibilityState,focus:document.hasFocus(),forms:document.forms.length,viewport:{width:innerWidth,height:innerHeight},runtimePresent:!!window.google_tag_manager}));
    await delay(WAIT_MS);
    // Local-only diagnostic event to let the actual SDK attach its own elapsed time.
    // All collection remains stubbed. No event is transmitted or configured in Google.
    await sdkFrame.evaluate(id=>gtag('event','sdk_isolation_checkpoint',{send_to:id}),TARGET);
    await page.mouse.move(100,Math.min(700,viewport.height-100));await page.mouse.wheel(0,2700);await delay(6000);
    const beforeNavigation=await sdkFrame.evaluate(()=>({visibility:document.visibilityState,focus:document.hasFocus(),captured:window.__isolatedTransportLog.length,scrollTop:document.scrollingElement.scrollTop,scrollHeight:document.scrollingElement.scrollHeight,clientHeight:document.scrollingElement.clientHeight}));
    const parentScroll=await page.evaluate(()=>({scrollTop:document.scrollingElement.scrollTop,scrollHeight:document.scrollingElement.scrollHeight,clientHeight:document.scrollingElement.clientHeight}));
    if(scenario==='focused-frame'){await page.locator('#focus-control').click();await delay(6000);}
    await page.goto(fixture+'/away',{waitUntil:'load'});await delay(700);
    const sdkLoaded=loadedScripts.some(x=>x.status===200&&x.url.includes('/gtag/js?id='+LOADER));
    const unsafe=network.filter(x=>!['blocked','fixture_fulfilled','sdk_static_read'].includes(x.action)||x.action==='sdk_static_read'&&!allowedScript({url:()=>x.url,method:()=>x.method,resourceType:()=>x.type}));
    if(unsafe.length)throw new Error('Unapproved network continuation');
    reports.push({scenario,waitMs:WAIT_MS,boundary,initial,beforeNavigation,parentScroll,navigationCompleted:true,sdkLoaded,loadedScripts,captures,network,errors,externallyContinuedOnlySdkScripts:unsafe.length===0});
   } finally {await context.close();}
  }
  return {bootstrap,viewport,method:'Actual Google tag SDK in fresh browser contexts, synthetic documents and client identifier; transport replaced before SDK load; browser routing defaults to abort and only exact Google SDK script reads can continue; CSP blocks connections/images.',reports,productionPagesLoaded:false,liveAnalyticsCollectionAllowed:false,liveFormsOrBookings:0};
 } finally {await browser.close();}
}
;
