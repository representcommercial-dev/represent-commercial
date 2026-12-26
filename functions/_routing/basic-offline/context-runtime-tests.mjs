import {Miniflare,convertV4MiniflareOptions} from './tools/node_modules/miniflare/dist/src/index.js';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {envelope} from './tests/helpers.mjs';
import {registry} from './candidate/functions/_routing/registry.js';
const results=[],egress=[];
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,telemetry:{enabled:false},modules:true,scriptPath:new URL('./context-runtime.bundle.mjs',import.meta.url).pathname,compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error'],d1Databases:{JOURNAL:'synthetic-context'},outboundService:r=>{egress.push(r.url);throw Error('OUTBOUND_BLOCKED');}}));
const check=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.stack});}};
try{
 const db=await mf.getD1Database('JOURNAL');await db.batch(readFileSync(new URL('./candidate/functions/_routing/contact-note/schema.sql',import.meta.url),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
 const e=envelope(),r=registry[e.source];
 const call=(input=e,headers={})=>mf.dispatchFetch('https://represent.au/api/enquiry-context',{method:'POST',headers:{origin:'https://represent.au',referer:'https://represent.au'+r.page,'sec-fetch-site':'same-origin','content-type':'application/json',...headers},body:JSON.stringify({page:r.page,form:r.form,id:input.id,fields:input.fields,firstTouch:input.firstTouch})});
 let first;
 await check('context issuance executes in Workers with local D1',async()=>{const response=await call();assert.equal(response.status,200);first=await response.json();assert.match(first.context,/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);assert.deepEqual(first.envelope,e);});
 await check('durable context row created once',async()=>{assert.equal((await db.prepare('SELECT count(*) n FROM cn_contexts').first()).n,1);});
 await check('retry returns same token',async()=>{assert.equal((await (await call()).json()).context,first.context);});
 await check('changed payload cannot reuse context id',async()=>{assert.equal((await call({...e,fields:{...e.fields,email:'different@business.test'}})).status,422);});
 await check('cross-origin issue request rejected',async()=>{assert.equal((await call(e,{origin:'https://other.test'})).status,403);});
 await check('context issuance creates no accepted receipt or CRM effects',async()=>{for(const table of ['cn_receipts','cn_effects'])assert.equal((await db.prepare('SELECT count(*) n FROM '+table).first()).n,0);});
 await check('no external Worker egress',async()=>assert.deepEqual(egress,[]));
}finally{await mf.dispose();writeFileSync(new URL('./context-runtime-results.json',import.meta.url),JSON.stringify({results,egress},null,2));}
console.log(JSON.stringify(results));if(results.some(x=>!x.pass))process.exitCode=1;
