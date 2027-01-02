import {Miniflare,convertV4MiniflareOptions} from './tools/node_modules/miniflare/dist/src/index.js';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('./',import.meta.url),egress=[],results=[],settings={modules:true,compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error'],outboundService:r=>{egress.push(r.url);throw Error('OUTBOUND_BLOCKED');}};
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,telemetry:{enabled:false},resourcePersistencePath:new URL('./control-local-d1-'+Date.now(),root).pathname,workers:[{...settings,name:'driver',scriptPath:new URL('./control-runtime.bundle.mjs',root).pathname,d1Databases:{JOURNAL:'shared-synthetic'},serviceBindings:{RC_ROUTING_CONTROL:{name:'control',entrypoint:'LegacyControl'}}},{...settings,name:'control',scriptPath:new URL('./private-control.bundle.mjs',root).pathname,d1Databases:{RC_ROUTING_D1:'shared-synthetic'},bindings:{RC_ROUTING_POLICY:JSON.stringify({locationId:'runtime-control',epoch:'control-epoch',legacyFenceRevision:'control-revision'})}}]}));
const check=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.stack});}};
async function call(p){const r=await mf.dispatchFetch('https://synthetic.invalid',{method:'POST',body:JSON.stringify(p)});return {http:r.status,...await r.json()};}
try{
 const db=await mf.getD1Database('JOURNAL','driver');await db.batch(readFileSync(new URL('./candidate/functions/_routing/contact-note/schema.sql',root),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
 await call({action:'init'});
 await check('private named service binding admits and fences a legacy provider write',async()=>{assert.deepEqual(await call({action:'legacy'}),{http:200,status:200,sends:1});});
 const admitted=await call({action:'admit'});
 await check('drain rejects fresh legacy jobs through actual RPC binding',async()=>{assert.equal((await call({action:'transition',phase:'draining'})).http,200);assert.deepEqual(await call({action:'legacy'}),{http:200,status:503,sends:0});});
 await check('admitted legacy RPC job blocks receipt transfer until finished',async()=>{assert.equal((await call({action:'transition',phase:'receipt'})).error,'WRITER_NOT_DRAINED');assert.equal((await call({action:'finish',job:admitted.job})).http,200);assert.equal((await call({action:'transition',phase:'receipt'})).http,200);assert.equal((await call({action:'status'})).legacyBlocked,true);});
 await check('receipt ownership prevents legacy provider effects through RPC',async()=>assert.deepEqual(await call({action:'legacy'}),{http:200,status:503,sends:0}));
 await check('named legacy RPC rejects receipt-role tickets',async()=>assert.equal((await call({action:'misuse'})).error,'WRITER_ROLE'));
 await check('control Worker public fetch remains closed',async()=>assert.equal((await (await mf.getWorker('control')).fetch('https://synthetic.invalid')).status,503));
 await check('private control tests have no external provider egress',async()=>assert.deepEqual(egress,[]));
}finally{await mf.dispose();const report={passed:results.filter(x=>x.pass).length,total:results.length,egress,results};writeFileSync(new URL('./control-runtime-results.json',root),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;}
