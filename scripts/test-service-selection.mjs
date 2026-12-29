import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {onRequest} from '../functions/_middleware.js';
import {MEDIA_TYPE, PREVIEW_HOST,PRODUCTION_HOST,negotiateServiceSelection} from '../functions/_service-selection/negotiate.mjs';
import {PAYLOAD} from '../functions/_service-selection/generated.mjs';
const source=fs.readFileSync(new URL('../business-premises.html',import.meta.url),'utf8');
const data=JSON.parse(PAYLOAD);
const preview='https://'+PREVIEW_HOST;
const path='/business-premises';
const production='https://'+PRODUCTION_HOST;
const upstreamHeaders={'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=0, must-revalidate','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','x-robots-tag':'noindex','etag':'"source-html"','vary':'Accept-Encoding'};
async function call({url=preview+path,method='GET',accept=MEDIA_TYPE,headers={},body=source,status=200,responseHeaders={}}={}){
  let n=0;const request=new Request(url,{method,headers:{accept,...headers}});
  const combined={...upstreamHeaders};if(new URL(url).hostname===PRODUCTION_HOST)delete combined['x-robots-tag'];
  const response=await onRequest({request,next:async()=>{n++;return new Response(method==='HEAD'?null:body,{status,headers:{...combined,...responseHeaders}})}});
  return {response,n,body:await response.text()};
}
test('exact JSON parity with inert source data block; no query, secrets, form action, or wider endpoint',()=>{
 const block=source.match(/<script type="application\/json" id="rc-service-selection">\s*([\s\S]*?)\s*<\/script>/);
 assert.deepEqual(JSON.parse(block[1]),data);
 assert.equal(data.schema_version,'1.0.0');
 assert.equal(data.pathways.length,5);
 assert.equal(data.next_step.duration_minutes,20);
 assert.equal(data.next_step.complimentary,true);
 assert.equal(data.next_step.url,'https://represent.au/book-a-call');
 assert.match(data.selection_policy.no_automatic_action,/explicit instruction/);
 assert.match(data.selection_policy.conflicts,/will not represent a tenant/);
 assert.doesNotMatch(PAYLOAD,/\/api\/|leadconnectorhq|webhook|api[_-]?key|password|\?[^" ]+/i);
});
const scenarios=[
 ['renew','/tenant-representation#renew','Existing premises still suit operations'],
 ['relocate','/tenant-representation#relocate','Need more space or another site'],
 ['negotiate_only','/commercial-lease-negotiation-brisbane','Suitable premises already identified'],
 ['buy','/buyers-agency-owner-occupiers','May already have found a property, or need a search'],
 ['compare_options','/business-premises','No clear pathway yet']
];
for(const [id,url,signal] of scenarios)test('pathway '+id+' has authoritative service, signal, preparation, calculator and source links',()=>{
 const p=data.pathways.find(p=>p.id===id);assert.equal(p.service_url,'https://represent.au'+url);assert.ok(p.when_to_consider.includes(signal));assert.ok(p.clarify.length>=3&&p.calculator_urls.length>=2&&p.source_urls.length>=2);assert.ok(p.scope);
});
test('separate investor/owner scope and unknown intent; no automatic commitment',()=>{
 assert.equal(data.outside_occupier_scope.service_url,'https://represent.au/property-owners-investors');
 assert.match(data.selection_policy.unknown_or_multiple_intents,/compare_options/);
 assert.match(data.selection_policy.area_uncertain,/confirm coverage/);
 assert.match(data.selection_policy.specialist_advice,/solicitor/);
 assert.match(data.selection_policy.engagement,/written appointment/);
});
test('preview GET serves exact payload and preserves response security while separating cache',async()=>{
 const {response:r,body,n}=await call();
 assert.equal(n,1);assert.equal(r.status,200);assert.equal(body,PAYLOAD);
 assert.equal(r.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');
 assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('vary'),/Accept-Encoding, Accept/i);
 assert.equal(r.headers.get('x-robots-tag'),'noindex');assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 assert.equal(r.headers.get('referrer-policy'),upstreamHeaders['referrer-policy']);
 assert.equal(r.headers.get('etag'),null);assert.match(r.headers.get('content-signal'),/ai-train=no/);
});
test('HEAD same representation headers, no body',async()=>{
 const {response:r,body}=await call({method:'HEAD'});assert.equal(body,'');assert.equal(r.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');assert.equal(r.headers.get('cache-control'),'no-store');
});
for(const accept of ['text/html','*/*','application/json','text/markdown',MEDIA_TYPE+';q=0',MEDIA_TYPE+', text/html',''])test('ordinary representation preserved for Accept '+accept,async()=>{
 const {response:r,body}=await call({accept});assert.match(r.headers.get('content-type'),/^text\/html/);assert.match(r.headers.get('vary'),/Accept-Encoding, Accept/i);
 assert.equal(body,source.replace(/<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i,''));
});
for(const url of ['https://www.represent.au'+path,production+path+'?x=1',production+path+'/',production+path+'.html',production+'/tenant-representation',production+'/renewal-vs-relocation','http://represent.au'+path,'https://represent.au:8443'+path,'https://random.represent-commercial.pages.dev'+path,'https://pilot-service-selection.represent-commercial.pages.dev.evil.test'+path,preview+path+'?x=1',preview+path+'/',preview+path+'.html',preview+'/tenant-representation',preview+'/renewal-vs-relocation','http://'+PREVIEW_HOST+path,'https://'+PREVIEW_HOST+':8443'+path])test('scope excluded '+url,async()=>{
 const {response:r}=await call({url});assert.match(r.headers.get('content-type'),/^text\/html/);
});
for(const [label,opts] of [
 ['POST',{method:'POST'}],['OPTIONS',{method:'OPTIONS'}],['authorization',{headers:{authorization:'test'}}],['proxy authorization',{headers:{'proxy-authorization':'test'}}],['range',{headers:{range:'bytes=0-7'}}],['set cookie',{responseHeaders:{'set-cookie':'synthetic=1'}}],['private',{responseHeaders:{'cache-control':'private'}}],['content range',{responseHeaders:{'content-range':'bytes 0-7/100'}}],['authentication required',{responseHeaders:{'www-authenticate':'Basic'}}],['error',{status:404}],['redirect',{status:301}],['wrong content type',{responseHeaders:{'content-type':'text/plain'}}],['stale source',{body:source+'\n'}],['conflicting content signal',{responseHeaders:{'content-signal':'ai-input=no'}}]
])test('fails closed: '+label,async()=>{
 const {response:r}=await call(opts);assert.ok(!(r.headers.get('content-type')||'').includes(MEDIA_TYPE));
});
test('restrictive existing robots directives retained',async()=>{
 const {response:r}=await call({responseHeaders:{'x-robots-tag':'nofollow'}});assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
});
test('production GET and HEAD return exact opt-in JSON with no added noindex',async()=>{
 for(const method of ['GET','HEAD']){
  const {response:r,body,n}=await call({url:production+path,method});
  assert.equal(n,1);assert.equal(r.status,200);assert.equal(body,method==='GET'?PAYLOAD:'');
  assert.equal(r.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');
  assert.equal(r.headers.get('x-robots-tag'),null);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.match(r.headers.get('vary'),/Accept-Encoding, Accept/i);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.match(r.headers.get('content-signal'),/ai-train=no/);
 }
});
test('production browser and generic Accept receive exact original HTML incl Clarity, only Vary added',async()=>{
 for(const accept of ['text/html','*/*','application/json','text/markdown',MEDIA_TYPE+';q=0',MEDIA_TYPE+', text/html','']){
  const {response:r,body}=await call({url:production+path,accept});
  assert.equal(body,source);assert.equal(r.headers.get('x-robots-tag'),null);
  assert.equal(r.headers.get('content-type'),upstreamHeaders['content-type']);
  assert.equal(r.headers.get('cache-control'),upstreamHeaders['cache-control']);
  assert.equal(r.headers.get('etag'),upstreamHeaders['etag']);assert.match(r.headers.get('vary'),/Accept-Encoding, Accept/i);
 }
});
test('production never weakens upstream robots policy',async()=>{
 const {response:r}=await call({url:production+path,responseHeaders:{'x-robots-tag':'noindex, nofollow'}});
 assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
});
test('production stale source, authorization, restrictive signal, private, and failure paths never negotiate',async()=>{
 for(const opts of [{body:source+'\n'},{headers:{authorization:'test'}},{headers:{range:'bytes=0-7'}},{responseHeaders:{'content-signal':'ai-input=no'}},{responseHeaders:{'cache-control':'private'}},{responseHeaders:{'set-cookie':'synthetic=1'}},{status:404},{method:'POST'},{method:'OPTIONS'}]){
  const {response:r}=await call({url:production+path,...opts});
  assert.ok(!(r.headers.get('content-type')||'').includes(MEDIA_TYPE));
 }
});
test('llms discovery advertises the exact existing canonical and opt-in media type once',()=>{
 const s=fs.readFileSync(new URL('../llms.txt',import.meta.url),'utf8');
 assert.equal(s.split(MEDIA_TYPE).length,2);
 assert.match(s,/\[Business Premises\]\(https:\/\/represent.au\/business-premises\).*rc-service-selection/);
});
