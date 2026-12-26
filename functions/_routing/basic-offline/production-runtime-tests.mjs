import './runtime-pins.mjs';
import {Miniflare,convertV4MiniflareOptions} from './tools/node_modules/miniflare/dist/src/index.js';
import {build} from './tools/node_modules/esbuild/lib/main.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {builtinModules} from 'node:module';
import {createSeal} from 'mailauth/lib/arc';
import {rsa,txt,unsigned} from './tests/fixtures/signer.mjs';
import {envelope} from './tests/helpers.mjs';
import {sources} from './site/assets/routing/sources.mjs';
import assert from 'node:assert/strict';
const root=new URL('./',import.meta.url),results=[],calls=[],created={contacts:[],notes:[]};let receipt,receivedAt;
const check=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.message});}};
mkdirSync(new URL('./test-build/',root),{recursive:true});
const builtins=new Set(builtinModules.map(x=>x.replace(/^node:/,'')));
await build({entryPoints:[new URL('./runtime-test-driver.mjs',root).pathname],outfile:new URL('./test-build/test-driver.mjs',root).pathname,bundle:true,format:'esm',platform:'node',target:'es2022',external:['node:*','cloudflare:*'],banner:{js:"import {createRequire as __nodeCreateRequire} from 'node:module';const require=__nodeCreateRequire('/');"},plugins:[{name:'builtins',setup(b){b.onResolve({filter:/^[^./]/},a=>builtins.has(a.path)?{path:'node:'+a.path,external:true}:undefined);}}]});
const response=data=>Response.json(data);
const mocked=async request=>{
 const u=new URL(request.url),method=request.method;calls.push({host:u.hostname,path:u.pathname,method});
 if(u.hostname==='oauth2.googleapis.com')return response({token_type:'Bearer',access_token:'SYNTHETIC-ACCESS',scope:'https://www.googleapis.com/auth/gmail.readonly'});
 if(u.hostname==='dns.google')return response({Status:0,Answer:[{type:16,name:u.searchParams.get('name')+'.',data:JSON.stringify(txt())}]});
 if(u.hostname==='gmail.googleapis.com'){
  if(u.pathname.endsWith('/profile'))return response({emailAddress:'nick@represent.au',historyId:'100'});
  if(u.pathname.endsWith('/history'))return response({history:[],historyId:'101'});
  if(u.pathname.endsWith('/messages'))return response({messages:[{id:'synthetic-gmail-receipt'}]});
  if(u.pathname.endsWith('/messages/synthetic-gmail-receipt')){const x={id:'synthetic-gmail-receipt',internalDate:String(receivedAt),sizeEstimate:receipt.length,labelIds:['INBOX']};return response(u.searchParams.get('format')==='raw'?{...x,raw:receipt.toString('base64url')}:{...x,payload:{headers:[{name:'From',value:'notify@web3forms.com'}]}});}
 }
 if(u.hostname==='services.leadconnectorhq.com'){
  if(u.pathname==='/contacts/lookup')return response({contacts:created.contacts,nextCursor:null});
  if(u.pathname==='/contacts'&&method==='POST'){const x=await request.json(),c={...x,id:'synthetic-contact'};created.contacts.push(c);return response({contact:c});}
  if(u.pathname==='/notes'&&method==='POST'){const x=await request.json(),note={...x,id:'synthetic-note',locationId:u.searchParams.get('locationId')};created.notes.push(note);return response({note});}
  if(u.pathname==='/contacts/synthetic-contact')return response({contact:created.contacts[0]});
 }
 throw Error('UNEXPECTED_MOCK_REQUEST');
};
const shared={modules:true,compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error'],outboundService:mocked};
const secret={RC_ROUTING_ARMED:'reviewed',RC_OPERATOR_ENABLED:'reviewed',RC_GMAIL_ACCOUNT:'nick@represent.au',RC_CONTEXT_KEY:Buffer.alloc(32,17).toString('base64url'),RC_ADMISSION_KEY:Buffer.alloc(32,18).toString('base64url'),RC_GOOGLE_CLIENT_ID:'SYNTHETIC',RC_GOOGLE_CLIENT_SECRET:'SYNTHETIC',RC_GMAIL_REFRESH_TOKEN:'SYNTHETIC',RC_GHL_TOKEN:'SYNTHETIC',RC_GHL_SUBMISSION_FIELD_ID:'SYNTHETIC-FIELD'};
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,telemetry:{enabled:false},workers:[{...shared,name:'driver',scriptPath:new URL('./test-build/test-driver.mjs',root).pathname,bindings:secret,d1Databases:{RC_ROUTING_D1:'production-local-fixture'},serviceBindings:{CONTEXT:{name:'routing',entrypoint:'ContextIssuer'},CONTROL:{name:'routing',entrypoint:'LegacyControl'},OPS:{name:'routing',entrypoint:'Operations'}}},{...shared,name:'routing',scriptPath:new URL('./dist/routing-worker.mjs',root).pathname,bindings:secret,d1Databases:{RC_ROUTING_D1:'production-local-fixture'}}]}));
const call=async input=>{const r=await mf.dispatchFetch('https://offline.invalid/test',{method:'POST',body:JSON.stringify(input)});return {status:r.status,...await r.json()};};
const evidence={operator:'synthetic-owner',reference:'SYNTHETIC-REVIEW'},operate=(action,extra={})=>call({op:'operate',action,evidence,...extra});
try{
 const db=await mf.getD1Database('RC_ROUTING_D1','driver');await db.batch(readFileSync(new URL('./migrations/0001-routing.sql',root),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
 const p=JSON.parse(readFileSync(new URL('./config/policy.hold.example.json',root),'utf8'));Object.assign(p,{epoch:'SYNTHETIC-PROD-RUNTIME',legacyFenceRevision:'SYNTHETIC-FENCE',since:Date.now()-1000,reviewChannel:'SYNTHETIC',reviewCadence:'SYNTHETIC',contextApprovalReference:'SYNTHETIC-APPROVED'});for(const k of Object.keys(p.approvalReferences))p.approvalReferences[k]='SYNTHETIC-APPROVED';
 await check('private operation initialises local hold state',async()=>assert.equal((await operate('initialise',{policy:p})).phase,'hold'));
 const e=envelope(),r=sources.find(x=>x.source===e.source),body={page:r.page,form:r.form,id:e.id,fields:e.fields,firstTouch:e.firstTouch};
 await check('context RPC remains held before separate context switch',async()=>assert.equal((await call({op:'issue',body})).status,503));
 await check('private operator enables context without enabling collector',async()=>{assert.equal((await operate('enableContext')).contextEnabled,true);assert.equal((await call({op:'tick'})).state,'on_hold');assert.equal(calls.length,0);});
 let token;
 await check('private context binding returns durable token without provider traffic',async()=>{const x=await call({op:'issue',body});assert.equal(x.status,200);token=x.body.context;assert.ok(token);assert.equal(calls.length,0);});
 let legacy;
 await check('legacy service binding owns guarded writes before drain',async()=>{legacy=await call({op:'claim'});assert.ok(legacy.id);});
 await check('drain blocks new legacy calls and holds activation until old job finishes',async()=>{assert.equal((await operate('drain')).phase,'paused');assert.equal((await call({op:'claim'})).error,'WRITER_NOT_OWNER');assert.equal((await operate('activate')).error,'WRITER_NOT_DRAINED');});
 await check('drained ownership enables receipt phase by private operation only',async()=>{await call({op:'finish',job:legacy});assert.equal((await operate('activate')).phase,'receipt');});
 const fields={website_submission_id:e.id,email:e.fields.email,rc_routing_context:token,rc_routing_envelope:JSON.stringify(e)},raw=unsigned(Object.entries(fields).map(([k,v])=>k+': '+v).join('\r\n'));
 const sealed=await createSeal(raw,{strict:true,seal:{signingDomain:'google.com',selector:'synthetic',privateKey:rsa.privateKey.export({type:'pkcs8',format:'pem'}),algorithm:'rsa-sha256',signTime:new Date(),authResults:'mx.google.com; dkim=pass header.i=@web3forms.com; dmarc=pass header.from=web3forms.com',i:1,cv:'none'}});assert.deepEqual(sealed.errors,[]);receipt=Buffer.concat([Buffer.from(sealed.headers.join('\r\n')+'\r\n'),raw]);receivedAt=Date.now();
 await check('composed mailbox-to-CRM pipeline processes a synthetic receipt once',async()=>{const x=await call({op:'tick'});assert.equal(x.state,'scanned',JSON.stringify(x));assert.equal(created.contacts.length,1,JSON.stringify(await db.prepare('SELECT state,reason FROM cn_receipts').all()));assert.equal(created.notes.length,1);});
 await check('second poll creates no second contact or note',async()=>{assert.equal((await call({op:'tick'})).state,'scanned');assert.equal(created.contacts.length,1);assert.equal(created.notes.length,1);});
 await check('private rollback pause stops further provider traffic',async()=>{assert.equal((await operate('pause')).phase,'rollback-paused');const n=calls.length;assert.equal((await call({op:'tick'})).state,'on_hold');assert.equal(calls.length,n);});
 await check('explicit drained legacy restore remains available',async()=>{assert.equal((await operate('resumeLegacy')).phase,'hold');assert.ok((await call({op:'claim'})).id);});
 await check('public Worker fetch cannot operate or expose pipeline data',async()=>{const w=await mf.getWorker('routing');const x=await w.fetch('https://offline.invalid/activate',{method:'POST'});assert.equal(x.status,503);assert.equal((await x.text()).includes('SYNTHETIC'),false);});
 await check('mocked provider surface contains only authorised contact and note writes',async()=>{const writes=calls.filter(x=>x.host==='services.leadconnectorhq.com'&&x.method==='POST');assert.deepEqual(writes.map(x=>x.path),['/contacts','/notes']);});
}finally{await mf.dispose();const out={passed:results.filter(x=>x.pass).length,total:results.length,results,mockedProviderRequests:calls,externalProviderRequests:0,scope:'Local synthetic API/receipt fixtures only; no real credentials, enquiry, booking or live provider call'};writeFileSync(new URL('./production-runtime-results.json',root),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));if(results.some(x=>!x.pass))process.exitCode=1;}
