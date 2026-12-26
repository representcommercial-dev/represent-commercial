import {Miniflare,convertV4MiniflareOptions} from './tools/node_modules/miniflare/dist/src/index.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {createSeal} from './node_modules/mailauth/dist/esm/arc/index.js';
import {rsa,weak,txt,unsigned,SECOND} from './tests/fixtures/signer.mjs';
import {envelope} from './tests/helpers.mjs';
const root=new URL('./',import.meta.url),results=[],egress=[],timings=[];let startupMs;
const clock=()=>performance.now();
const check=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.message});}};
const start=clock(),mf=new Miniflare(convertV4MiniflareOptions({cf:false,telemetry:{enabled:false},modules:true,scriptPath:new URL('./arc-runtime.bundle.mjs',root).pathname,compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error'],d1Databases:{JOURNAL:'synthetic-arc-local'},outboundService:r=>{egress.push(new URL(r.url).origin);throw Error('EXTERNAL_EGRESS_BLOCKED');}}));
const aar='mx.google.com; dkim=pass header.i=@web3forms.com; dmarc=pass header.from=web3forms.com';
async function seal(raw=unsigned(),{pair=rsa,results=aar,domain='google.com',headerList}={}){const s=await createSeal(raw,{strict:true,seal:{signingDomain:domain,selector:'synthetic',privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'}),algorithm:'rsa-sha256',signTime:new Date(SECOND*1000),authResults:results,i:1,cv:'none',headerList}});assert.deepEqual(s.errors,[]);return Buffer.concat([Buffer.from(s.headers.join('\r\n')+'\r\n'),raw]);}

function multipart(body='Synthetic body',html=body){const b='runtime-body-boundary';return Buffer.from('From: notify@web3forms.com\r\nTo: enquiries@represent.au\r\nMIME-Version: 1.0\r\nSubject: Offline fixture\r\nContent-Type: multipart/alternative; boundary="'+b+'"\r\n\r\n--'+b+'\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 7bit\r\n\r\n'+body+'\r\n--'+b+'\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: 7bit\r\n\r\n'+html+'\r\n--'+b+'--\r\n');}

const dns={'synthetic._domainkey.google.com':[[txt()]]},now=SECOND*1000+1000;
async function call(raw,options={}){const response=await mf.dispatchFetch('https://offline.invalid/arc',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({raw:raw.toString('base64'),receivedAt:now,dns,...options})});const body=await response.json();if(body.elapsedMs!==undefined)timings.push(body.elapsedMs);return {status:response.status,...body};}
try{
 await mf.ready;startupMs=clock()-start;
 const db=await mf.getD1Database('JOURNAL');await db.batch(readFileSync(new URL('./candidate/functions/_routing/contact-note/schema.sql',root),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
 const valid=await seal();
 await check('bundled library verifies synthetic ARC in workerd',async()=>{const r=await call(valid,{op:'library'});assert.equal(r.result,'pass',JSON.stringify(r));assert.equal(r.bits,2048);});
 await check('bounded authenticator accepts synthetic ARC in workerd',async()=>{const r=await call(valid);assert.equal(r.method,'google-arc',JSON.stringify(r));});
 await check('changed body is rejected',async()=>{assert.notEqual((await call(Buffer.from(valid.toString().replace('Synthetic receipt body','Changed receipt body')))).status,200);});
 await check('changed sealed result is rejected',async()=>{assert.notEqual((await call(Buffer.from(valid.toString().replace('dmarc=pass','dmarc=fail')))).status,200);});
 await check('plain Authentication-Results cannot authorise a receipt',async()=>{assert.equal((await call(Buffer.concat([Buffer.from('Authentication-Results: '+aar+'\r\n'),unsigned()]))).status,422);});
 await check('subminimum key rejected with unchanged minimum',async()=>{const r=await call(await seal(unsigned(),{pair:weak}),{dns:{'synthetic._domainkey.google.com':[[txt(weak)]]}});assert.equal(r.status,422);});
 await check('DNS miss remains infrastructure failure',async()=>{assert.equal((await call(valid,{dns:{}})).error,'ARC_INFRASTRUCTURE_UNCONFIRMED');});
 await check('wrong authserv rejected',async()=>{assert.equal((await call(await seal(unsigned(),{results:aar.replace('mx.google.com','other.test')}))).error,'ARC_PROVIDER_ALIGNMENT');});
 await check('wrong provider alignment rejected',async()=>{assert.equal((await call(await seal(unsigned(),{results:aar.replaceAll('web3forms.com','other.test')}))).error,'ARC_PROVIDER_ALIGNMENT');});
 await check('raw size bound rejects oversized receipt',async()=>{assert.equal((await call(Buffer.alloc(131073,65))).error,'ARC_RECEIVER');});
 await check('near-bound receipt verifies without uncapped body handling',async()=>{const raw=await seal(unsigned('x'.repeat(120000)));assert.ok(raw.length<=131072);assert.equal((await call(raw)).method,'google-arc');});
 const publicDNS=JSON.parse(readFileSync(new URL('./public-dns.json',root),'utf8')),cached=Object.fromEntries(publicDNS.dns.map(d=>[d.name,d.records]));
 for(let i=0;i<3;i++){
 const base='/Users/nicholasotoole/.config/represent-pr64/compatibility-20261220/gmail-'+i,raw=readFileSync(base+'.eml'),meta=JSON.parse(readFileSync(base+'.json'));
 await check('saved real receipt '+i+' library verification in workerd',async()=>{const r=await call(raw,{op:'library',dns:cached,receivedAt:Number(meta.internalDate)});assert.equal(r.result,'pass',JSON.stringify(r));assert.equal(r.bits,2048);assert.equal(r.fullBody,true);});
 await check('saved real receipt '+i+' corrected authentication profile passes',async()=>{assert.equal((await call(raw,{dns:cached,receivedAt:Number(meta.internalDate)})).method,'google-arc');});
 }
 await check('synthetic ARC plus persisted context bridge executes in workerd',async()=>{const e=envelope(),issued=await call(unsigned(),{op:'bridge',envelope:e});assert.equal(issued.status,200);const body=Object.entries({website_submission_id:e.id,email:e.fields.email,rc_routing_context:issued.token,rc_routing_envelope:JSON.stringify(e)}).map(([k,v])=>k+': '+v).join('\r\n');const r=await call(await seal(unsigned(body)),{op:'decode'});assert.equal(r.accepted,true,JSON.stringify(r));assert.equal(r.submissionId,e.id);});
 await check('real contextless receipt cannot enter the acceptance bridge',async()=>{const base='/Users/nicholasotoole/.config/represent-pr64/compatibility-20261220/gmail-0',raw=readFileSync(base+'.eml'),meta=JSON.parse(readFileSync(base+'.json'));assert.equal((await call(raw,{op:'decode',dns:cached,receivedAt:Number(meta.internalDate)})).status,422);});

 await check('body-bound multipart with durable context works in workerd',async()=>{
 const e=envelope(),issued=await call(unsigned(),{op:'bridge',envelope:e});assert.equal(issued.status,200);
 const p={website_submission_id:e.id,email:e.fields.email,rc_routing_context:issued.token,rc_routing_envelope:JSON.stringify(e)},plain=Object.entries(p).map(([k,v])=>k+': '+v).join('\r\n'),html=Object.entries(p).map(([k,v])=>'<p>'+k+': '+v.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>').join('\r\n');
 const wire=multipart(plain,html),raw=await seal(wire,{headerList:['from','to','mime-version','subject']});
 const a=await call(raw);assert.equal(a.mimeProfile,'body-bound-multipart-alternative-v1');
 const decoded=await call(raw,{op:'decode'});assert.equal(decoded.accepted,true);assert.equal(decoded.submissionId,e.id);
 });
 await check('unsigned root type disagreement is rejected in workerd',async()=>{
 const raw=await seal(multipart(),{headerList:['from','to','mime-version','subject']}),bad=Buffer.from(raw.toString().replace('multipart/alternative; boundary="runtime-body-boundary"','text/plain; charset=utf-8'));
 assert.equal((await call(bad)).error,'ARC_MIME_PROFILE');
 });
 await check('unsigned root transfer encoding disagreement is rejected in workerd',async()=>{
 const raw=await seal(multipart(),{headerList:['from','to','mime-version','subject']}),bad=Buffer.from(raw.toString().replace('\r\nSubject:','\r\nContent-Transfer-Encoding: base64\r\nSubject:'));
 assert.equal((await call(bad)).error,'ARC_MIME_PROFILE');
 });
 await check('unsigned single-part profile remains held in workerd',async()=>{
 const raw=await seal(unsigned(),{headerList:['from','to','mime-version','subject']});assert.equal((await call(raw)).error,'ARC_MIME_PROFILE');
 });
 await check('no receipt or CRM effects created by compatibility tests',async()=>{for(const t of ['cn_receipts','cn_effects'])assert.equal((await db.prepare('SELECT count(*) n FROM '+t).first()).n,0);});
 await check('no external Worker egress',async()=>assert.deepEqual(egress,[]));
}finally{
 await mf.dispose();const bundle=readFileSync(new URL('./arc-runtime.bundle.mjs',root));const out={compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error'],miniflareVersion:'5.20261216.0',passed:results.filter(r=>r.pass).length,total:results.length,results,egress,metrics:{bundleBytes:bundle.length,bundleGzipBytes:gzipSync(bundle).length,localReadyWallMs:startupMs,verificationWallMs:timings,limits:'Local elapsed time is not production CPU time, memory use or startup time; no deployment claimed'}};writeFileSync(new URL('./arc-runtime-results.json',root),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));if(results.some(r=>!r.pass))process.exitCode=1;
}
