import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import experiment from './experiment.mjs';

const moduleDir=process.env.SDK_PLAYWRIGHT_MODULE;
const executablePath=process.env.SDK_CHROME_BIN;
const output=process.env.SDK_QA_OUTPUT;
assert.ok(moduleDir&&path.isAbsolute(moduleDir),'Use an isolated, pinned playwright-core installation');
assert.ok(executablePath&&fs.existsSync(executablePath),'Use the runner-provided Chrome');
assert.ok(output&&path.isAbsolute(output),'Use a runner-temporary output directory');
const {chromium}=await import(pathToFileURL(path.join(moduleDir,'index.mjs')).href);
fs.mkdirSync(output,{recursive:true});
const batches=[
 {name:'ga4-desktop',bootstrap:'ga4',scenarios:['top-level','hidden-frame','visible-unfocused-frame','focused-frame'],viewport:{width:1280,height:900}},
 {name:'campaign-bootstrap-desktop',bootstrap:'campaign',scenarios:['top-level','hidden-frame'],viewport:{width:1280,height:900}},
 {name:'campaign-bootstrap-narrow',bootstrap:'campaign',scenarios:['top-level','hidden-frame'],viewport:{width:390,height:844}},
];

function events(report){
 const rows=[];
 for(const capture of report.captures){
  const u=new URL(capture.url),base=new URLSearchParams(u.search);
  if(base.get('tid')!=='G-D0RB6DF7H3')continue;
  const bodies=String(capture.body||'').split('\n').filter(Boolean);
  for(const body of bodies.length?bodies:['']){
   const fields=new URLSearchParams(base);for(const [key,value]of new URLSearchParams(body))fields.set(key,value);
   if(!fields.has('en'))continue;
   rows.push({event:fields.get('en'),engagementMs:fields.has('_et')?Number(fields.get('_et')):null,
    scrollPercent:fields.get('epn.percent_scrolled'),atMs:capture.timeMs});
  }
 }
 return rows;
}

const summaries=[];
for(const batch of batches){
 const browser=await chromium.launch({executablePath,headless:true,args:[
  '--disable-background-networking','--disable-component-update','--disable-sync',
  '--no-first-run','--no-default-browser-check',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE www.googletagmanager.com',
 ]});
 const chromeVersion=browser.version();
 let result;
 try{result=await experiment({browser,...batch,waitMs:12000});}
 finally{await browser.close().catch(()=>{});}
 assert.equal(result.productionPagesLoaded,false);
 assert.equal(result.liveAnalyticsCollectionAllowed,false);
 assert.equal(result.liveFormsOrBookings,0);
 const reports=result.reports.map(report=>{
  assert.equal(report.sdkLoaded,true,'SDK must actually load');
  assert.equal(report.initial.runtimePresent,true,'SDK runtime must be present');
  assert.equal(report.initial.forms,0);
  assert.equal(report.externallyContinuedOnlySdkScripts,true);
  assert.equal(report.errors.length,0);
  assert.equal(report.boundary.stubs,3);
  const rows=events(report),checkpoint=rows.filter(r=>r.event==='sdk_isolation_checkpoint');
  assert.equal(checkpoint.length,1,'Every case must capture its local-only SDK checkpoint');
  if(report.scenario==='top-level'||report.scenario==='focused-frame'){
   assert.ok(checkpoint[0].engagementMs>=9000&&checkpoint[0].engagementMs<22000,
    'A focused positive control must capture SDK-computed engagement time');
  }
  return {scenario:report.scenario,waitMs:report.waitMs,initial:report.initial,
   beforeNavigation:report.beforeNavigation,parentScroll:report.parentScroll,events:rows,
   checkpointEngagementMs:checkpoint[0].engagementMs,
   sdkScripts:report.loadedScripts.map(r=>({path:new URL(r.url).pathname,id:new URL(r.url).searchParams.get('id'),status:r.status})),
   externallyContinuedSdkReads:report.network.filter(r=>r.action==='sdk_static_read').length,
   blockedRequests:report.network.filter(r=>r.action==='blocked').map(r=>({method:r.method,type:r.type,origin:new URL(r.url).origin,path:new URL(r.url).pathname})),
   networkPolicyPassed:true,noForms:true};
 });
 const summary={name:batch.name,bootstrap:batch.bootstrap,viewport:batch.viewport,chromeVersion,
  syntheticOnly:true,transportNeverTransmitted:true,localCheckpointIsNotAProductionEvent:true,reports};
 summaries.push(summary);
 fs.writeFileSync(path.join(output,batch.name+'.json'),JSON.stringify(summary,null,2)+'\n');
 console.log('SDK_QA_RESULT '+JSON.stringify(summary));
}
fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify({passed:true,batches:summaries},null,2)+'\n');
console.log('PASS: actual SDK loaded; focused positive controls validated; analytics transport locally captured and never transmitted.');
