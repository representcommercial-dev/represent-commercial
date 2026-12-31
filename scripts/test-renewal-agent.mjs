import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { onRequest } from '../functions/_middleware.js';
import { MEDIA_TYPE, PATH, SOURCE, fields, example, publishedExample, schema } from '../functions/_renewal-agent/contract.mjs';
import { PREVIEW_HOST, PRODUCTION_HOST, calculate, validate } from '../functions/_renewal-agent/handler.mjs';
import { model } from '../functions/_renewal-agent/model.generated.mjs';

const html = readFileSync(new URL('../renewal-vs-relocation.html', import.meta.url), 'utf8');
const browserCode = html.match(/^  function model\(\) \{\n[\s\S]+?^  \}/m)[0];
const DOM_TO_INPUT = {
  term:'term_years', rev:'annual_review_percent', curarea:'current_area_m2',
  'r-rent':'renewal_net_rent_aud_m2_pa', 'r-og':'renewal_outgoings_aud_m2_pa',
  'r-inc':'renewal_rent_free_months', 'r-cap':'renewal_upgrade_aud',
  'n-area':'new_area_m2', 'n-rent':'relocation_net_rent_aud_m2_pa',
  'n-og':'relocation_outgoings_aud_m2_pa', 'n-inc':'relocation_rent_free_months',
  'n-fit':'relocation_fitout_aud', 'n-move':'relocation_moving_aud',
  'n-mg':'relocation_make_good_aud', 'n-overlap':'overlap_months',
};
const baseline = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate',
  'x-content-type-options':'nosniff', 'content-security-policy':"default-src 'self'",
  'referrer-policy':'strict-origin-when-cross-origin', 'strict-transport-security':'max-age=31536000',
  'x-frame-options':'SAMEORIGIN', 'x-robots-tag':'noindex', 'vary':'Accept-Encoding, Origin',
};
const host = 'https://' + PREVIEW_HOST;
const production = 'https://' + PRODUCTION_HOST;
const productionBaseline = Object.fromEntries(Object.entries(baseline).filter(([key]) => key !== 'x-robots-tag'));
const clarity = /<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i;
const previewHtml = html.replace(clarity, '');
const cents = n => Math.round(n * 100) / 100;
function browser(input) {
  // Execute the actual unchanged browser model with the same numeric values,
  // not a copied implementation of the formula.
  return JSON.parse(JSON.stringify(runInNewContext(browserCode + '\nmodel()', {
    nid: id => {
      assert.ok(Object.hasOwn(DOM_TO_INPUT, id));
      const value = input[DOM_TO_INPUT[id]];
      return parseFloat(String(value).replace(/[^0-9.]/g,'')) || 0;
    },
  })));
}
function assertParity(input) {
  assert.deepEqual(validate(input), []);
  const b = browser(input);
  const m = model(input);
  assert.deepEqual(m, b);
  const r = calculate(input).results;
  assert.equal(r.renewal_total_aud, cents(b.rTotal));
  assert.equal(r.relocation_total_aud, cents(b.nTotal));
  assert.equal(r.relocation_minus_renewal_aud, cents(b.nTotal-b.rTotal));
  assert.equal(r.relocation_upfront_capital_aud,cents(b.nCap));
  assert.equal(r.break_even_relocation_net_rent_aud_m2_pa, b.nArea*(b.S-b.nInc/12)>0 ? cents(b.beRent) : null);
  assert.deepEqual(r.yearly_costs,b.years.map(y=>({year:y.y,renewal_aud:cents(y.r),relocation_aud:cents(y.n),relocation_minus_renewal_aud:cents(y.d),cumulative_difference_aud:cents(y.cum)})));
  return r;
}
async function invoke({method='GET',url=host+PATH,accept=MEDIA_TYPE,body,headers={},upstreamStatus=200,upstreamHeaders=baseline,upstreamBody=html}={}) {
  const init={method,headers:{...(accept===undefined?{}:{Accept:accept}),...headers}};
  if(body!==undefined){init.body=body;if(body instanceof ReadableStream)init.duplex='half';}
  const request=new Request(url,init);
  let calls=0;
  const response=await onRequest({request,next:async()=>{calls++;return new Response(method==='HEAD'?null:upstreamBody,{status:upstreamStatus,headers:upstreamHeaders});}});
  return {response,calls};
}
const post = (body,options={}) => invoke({method:'POST',body:typeof body==='string'||body instanceof ReadableStream?body:JSON.stringify(body),headers:{'Content-Type':'application/json',...options.headers},...Object.fromEntries(Object.entries(options).filter(([k])=>k!=='headers'))});
async function checkJSON({response,calls},status=200,preview=true) {
  assert.equal(calls,0);
  assert.equal(response.status,status);
  assert.equal(response.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('vary'),'Accept');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(response.headers.get('x-robots-tag'),preview?'noindex, nofollow':null);
  assert.match(response.headers.get('content-signal'),/ai-train=no/);
  assert.equal(response.headers.get('x-frame-options'),'DENY');
  assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin');
  for (const h of ['access-control-allow-origin','access-control-allow-credentials','set-cookie','location','etag']) assert.equal(response.headers.has(h),false,h);
  return response.json();
}

test('schema inventory maps every actual browser input; browser defaults exact',()=>{
  assert.deepEqual(Object.values(DOM_TO_INPUT),Object.keys(fields));
  for (const [id,name] of Object.entries(DOM_TO_INPUT)) {
    const raw=html.match(new RegExp('<input id="'+id+'"[^>]* value="([^"]+)"'))[1];
    assert.equal(Number(raw.replaceAll(',','')),example[name],name);
  }
  assert.deepEqual(schema.input_schema.required,Object.keys(fields));
  assert.equal(schema.input_schema.additionalProperties,false);
  assert.equal(schema.source_url,SOURCE);
  assert.equal(schema.invocation.preview_only,false);
});
test('actual default browser calculation parity and measured rounded screen values',()=>{
  const r=assertParity(example);
  assert.equal(Math.round(r.renewal_total_aud),1488641);
  assert.equal(Math.round(r.relocation_total_aud),1754569);
  assert.equal(Math.round(r.relocation_minus_renewal_aud),265929);
  assert.equal(Math.round(r.break_even_relocation_net_rent_aud_m2_pa),119);
  assert.equal(r.relocation_upfront_capital_aud,530000);
  assert.equal(r.lower_cost,'renewal');
});
test('independently published five-year worked example',()=>{
  const r=assertParity(publishedExample);
  assert.equal(r.renewal_total_aud,595000);
  assert.equal(r.relocation_total_aud,607500);
  assert.equal(r.relocation_minus_renewal_aud,12500);
  assert.equal(r.relocation_upfront_capital_aud,135000);
  assert.equal(r.renewal_breakdown.incentive_deduction_aud,15000);
  assert.equal(r.relocation_breakdown.incentive_deduction_aud,52500);
});
test('lower fit-out changes only relocation total by exactly AUD 100,000',()=>{
  const original=calculate(example).results;const r=assertParity({...example,relocation_fitout_aud:280000});
  assert.equal(r.renewal_total_aud,original.renewal_total_aud);
  assert.equal(r.relocation_total_aud,original.relocation_total_aud-100000);
  assert.equal(r.relocation_upfront_capital_aud,430000);
});
test('independent simple zero-review two-year calculation, overlap and one-off costs',()=>{
  const x={...publishedExample,term_years:2,current_area_m2:100,new_area_m2:200,renewal_net_rent_aud_m2_pa:100,renewal_outgoings_aud_m2_pa:10,renewal_rent_free_months:1.2,renewal_upgrade_aud:2000,relocation_net_rent_aud_m2_pa:50,relocation_outgoings_aud_m2_pa:5,relocation_rent_free_months:2.4,relocation_fitout_aud:3000,relocation_moving_aud:1000,relocation_make_good_aud:1000,overlap_months:1.2};
  const r=assertParity(x);
  assert.equal(r.renewal_total_aud,23000); // 22,000 − 1,000 + 2,000
  assert.equal(r.relocation_total_aud,26100); // 22,000 − 2,000 + 5,000 + 1,100
  assert.equal(r.relocation_breakdown.overlap_aud,1100);
  assert.equal(r.yearly_costs[1].cumulative_difference_aud,3100);
});
test('relocate cheaper, exact tie, negative and undefined break-even',()=>{
  const x={...publishedExample,relocation_fitout_aud:0};assert.equal(assertParity(x).lower_cost,'relocation');
  const equal={...publishedExample,relocation_fitout_aud:72500};assert.equal(assertParity(equal).lower_cost,'level');
  assert.equal(calculate(equal).results.relocation_minus_renewal_aud,0);
  const neg={...publishedExample,relocation_fitout_aud:1000000};assert.ok(assertParity(neg).break_even_relocation_net_rent_aud_m2_pa<0);assert.match(calculate(neg).warnings[0],/Negative/);
  const undefinedBE={...publishedExample,term_years:1,relocation_rent_free_months:12};assert.equal(assertParity(undefinedBE).break_even_relocation_net_rent_aud_m2_pa,null);assert.match(calculate(undefinedBE).warnings[0],/No unique/);
});
// Execute the actual calculator's render and summary functions with a stub DOM.
// Stop immediately before the lead form handler: no tracking, network or enquiry.
function browserDisplay(input) {
  const source = html.match(/^  var fmt0 = new Intl.NumberFormat[\s\S]+?(?=^  var form = document.getElementById\('lead-form'\);)/m)[0];
  const elements = Object.fromEntries(Object.entries(DOM_TO_INPUT).map(([id,key])=>[id,{value:String(input[key]),addEventListener(){}}]));
  const result = runInNewContext(source + '\nsummaryFields()', {
    document:{getElementById(id){return elements[id] ||= {addEventListener(){}};}},
    window:{},
  });
  return {
    label:elements['r-label'].textContent, interpretation:elements['r-interp'].textContent,
    amount:elements['r-main'].textContent,
    ahead:[...elements['yr-rows'].innerHTML.matchAll(/<span class="adv(?: [^"]+)?">([^<]+)<\/span>/g)].map(m=>m[1]),
    outcome:result.outcome,
  };
}
const levelInput = {...publishedExample, term_years:1, current_area_m2:1, new_area_m2:1,
  renewal_net_rent_aud_m2_pa:100, relocation_net_rent_aud_m2_pa:100,
  renewal_outgoings_aud_m2_pa:0, relocation_outgoings_aud_m2_pa:0,
  renewal_rent_free_months:0, relocation_rent_free_months:0, renewal_upgrade_aud:0,
  relocation_fitout_aud:0, relocation_moving_aud:0, relocation_make_good_aud:0, overlap_months:0};
test('exact tie is neutral in browser interpretation, cumulative table and enquiry outcome',()=>{
  const x={...levelInput,term_years:5};
  assert.equal(assertParity(x).lower_cost,'level');
  const d=browserDisplay(x);
  assert.equal(d.label,'The two options are level');
  assert.equal(d.amount,'$0');
  assert.match(d.interpretation,/with no cost difference/);
  assert.doesNotMatch(d.interpretation,/in favour of/);
  assert.deepEqual(d.ahead,Array(5).fill('Level'));
  assert.equal(d.outcome,'The two options are level (no cost difference)');
});
test('sub-dollar differences in both directions use existing level threshold consistently',()=>{
  for(const rent of [99.4,100.6]){
    const x={...levelInput,relocation_net_rent_aud_m2_pa:rent};
    assert.equal(assertParity(x).lower_cost,'level');
    const d=browserDisplay(x);
    assert.equal(d.label,'The two options are level');
    assert.match(d.interpretation,/with a cost difference of less than \$1/);
    assert.doesNotMatch(d.interpretation,/in favour of/);
    assert.deepEqual(d.ahead,['Level']);
    assert.equal(d.outcome,'The two options are level (difference below $1)');
  }
});
test('both one-dollar threshold boundaries preserve existing winner wording',()=>{
  for(const [rent,winner,verb] of [[99,'Relocation','relocating'],[101,'Renewal','renewing']]){
    const x={...levelInput,relocation_net_rent_aud_m2_pa:rent};
    assert.equal(assertParity(x).lower_cost,winner.toLowerCase());
    const d=browserDisplay(x);
    assert.equal(d.label,verb[0].toUpperCase()+verb.slice(1)+' costs less');
    assert.match(d.interpretation,new RegExp('in favour of '+verb));
    assert.deepEqual(d.ahead,[winner]);
    assert.equal(d.outcome,winner+' cheaper by $1');
  }
});
test('intermediate cumulative tie does not obscure the eventual lower cost',()=>{
  const x={...levelInput,term_years:2,renewal_upgrade_aud:10,relocation_net_rent_aud_m2_pa:110};
  assert.equal(assertParity(x).lower_cost,'renewal');
  const d=browserDisplay(x);
  assert.equal(d.label,'Renewing costs less');
  assert.deepEqual(d.ahead,['Level','Renewal']);
  assert.equal(d.outcome,'Renewal cheaper by $10');
});
test('break-even price balances totals to the precision of the original formula',()=>{
  const b=model(example);const result=model({...example,relocation_net_rent_aud_m2_pa:b.beRent});
  assert.ok(Math.abs(result.rTotal-result.nTotal)<0.0001);
});
test('120 reproducible synthetic scenarios match the actual original browser model and finite output',()=>{
  let seed=20261229;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};
  for(let i=0;i<120;i++){
    const sample=Object.fromEntries(Object.entries(fields).map(([key,s])=>[key,s.type==='integer'? Math.floor(s.minimum+random()*(s.maximum-s.minimum+1)):Number((s.minimum+random()*(s.maximum-s.minimum)).toFixed(2))]));
    const r=assertParity(sample);
    assert.equal(r.yearly_costs.length,sample.term_years);
    assert.equal(JSON.stringify(r).includes('null'),r.break_even_relocation_net_rent_aud_m2_pa===null);
    assert.ok(Math.abs(r.yearly_costs.at(-1).cumulative_difference_aud-r.relocation_minus_renewal_aud)<=0.011);
  }
});
test('GET discovery and HEAD metadata; deterministic repeat; explicit numeric outputs',async()=>{
  const j=await checkJSON(await invoke());assert.deepEqual(j,schema);
  const head=await invoke({method:'HEAD'});assert.equal(head.calls,0);assert.equal(head.response.status,200);assert.equal(await head.response.text(),'');
  assert.equal(head.response.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');
  const a=await checkJSON(await post(example));const b=await checkJSON(await post(example));
  assert.deepEqual(a,b);assert.deepEqual(a,calculate(example));
  assert.equal(a.source_url,SOURCE);assert.equal(a.discovery_call_url,'https://represent.au/book-a-call');assert.equal(a.currency,'AUD');assert.equal(a.gst_included,false);
});
for(const [label,input,status] of [
  ['missing all',{},422],['missing field',Object.fromEntries(Object.entries(example).slice(1)),422],
  ['extra PII',{...example,email:'test-not-accepted@example.invalid'},422],
  ['prototype key',JSON.stringify(example).replace(/}$/,',"__proto__":{"role":"test"}}'),422],
  ['array',[],422],['null',null,422],['numeric string',{...example,term_years:'5'},422],
  ['boolean',{...example,current_area_m2:true},422],['zero area',{...example,new_area_m2:0},422],
  ['negative cost',{...example,relocation_fitout_aud:-1},422],['fractional year',{...example,term_years:2.5},422],
  ['term > 25',{...example,term_years:26},422],['review > 25',{...example,annual_review_percent:26},422],
  ['rent free > 12',{...example,renewal_rent_free_months:13},422],['overlap > 12',{...example,overlap_months:13},422],
  ['area > 100000',{...example,current_area_m2:100001},422],['fractional whole cost',{...example,relocation_fitout_aud:10.5},422],
  ['infinity',JSON.stringify(example).replace('"term_years":5','"term_years":1e999'),422],
  ['malformed','{',400],['empty','',400],['oversize','x'.repeat(4097),413],
]){
  test('Reject '+label,async()=>{const j=await checkJSON(await post(input),status);assert.ok(j.error.code);assert.equal(JSON.stringify(j).includes('test-not-accepted@example.invalid'),false);});
}
test('fully bounded streamed body without Content-Length and invalid UTF-8',async()=>{
  const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(3000));c.enqueue(new Uint8Array(1097));c.close();}});
  assert.equal((await checkJSON(await post(stream),413)).error.code,'payload_too_large');
  const bad=new ReadableStream({start(c){c.enqueue(Uint8Array.of(0xff,0xfe));c.close();}});
  assert.equal((await checkJSON(await post(bad),400)).error.code,'invalid_json');
});
for(const [label,headers,status] of [
  ['wrong media',{'Content-Type':'text/plain'},415],['wrong charset',{'Content-Type':'application/json; charset=latin1'},415],
  ['compressed',{'Content-Encoding':'gzip'},415],['oversized declared length',{'Content-Length':'4097'},413],
  ['cross-origin',{Origin:'https://example.invalid'},403],['cross-site',{'Sec-Fetch-Site':'cross-site'},403],
  ['auth',{Authorization:'Bearer example-not-used'},400],['range',{Range:'bytes=0-1'},400],
]){
  test('Reject '+label,async()=>{assert.ok((await checkJSON(await post(example,{headers}),status)).error.code);});
}
test('same-origin and UTF-8 JSON work',async()=>{
  await checkJSON(await post(example,{headers:{Origin:host,'Content-Type':'application/json; charset=UTF-8'}}));
});
for(const method of ['PUT','PATCH','DELETE','OPTIONS']){
  test('reject '+method,async()=>{const x=await invoke({method});assert.equal(x.response.headers.get('allow'),'GET, HEAD, POST');await checkJSON(x,405);});
}
for(const [label,url,accept] of [
  ['production query',production+PATH+'?x=1',MEDIA_TYPE],
  ['production empty query',production+PATH+'?',MEDIA_TYPE],
  ['production slash',production+PATH+'/',MEDIA_TYPE],
  ['production html suffix',production+PATH+'.html',MEDIA_TYPE],
  ['production encoded path',production+'/renewal%2Dvs-relocation',MEDIA_TYPE],
  ['production different calculator',production+'/effective-rent',MEDIA_TYPE],
  ['production booking',production+'/book-a-call',MEDIA_TYPE],
  ['production HTTP','http://'+PRODUCTION_HOST+PATH,MEDIA_TYPE],
  ['production explicit port',production+':8443'+PATH,MEDIA_TYPE],
  ['production wildcard',production+PATH,'*/*'],
  ['production generic JSON',production+PATH,'application/json'],
  ['production HTML',production+PATH,'text/html'],
  ['production Markdown',production+PATH,'text/markdown'],
  ['production quality zero',production+PATH,MEDIA_TYPE+';q=0'],
  ['production multiple',production+PATH,MEDIA_TYPE+', text/html'],
  ['www','https://www.represent.au'+PATH,MEDIA_TYPE],
  ['project','https://represent-commercial.pages.dev'+PATH,MEDIA_TYPE],
  ['hash','https://cbc84fab.represent-commercial.pages.dev'+PATH,MEDIA_TYPE],
  ['other preview','https://other.represent-commercial.pages.dev'+PATH,MEDIA_TYPE],
  ['lookalike',host+'.example.invalid'+PATH,MEDIA_TYPE],
  ['HTTP','http://'+PREVIEW_HOST+PATH,MEDIA_TYPE],
  ['port',host+':8443'+PATH,MEDIA_TYPE],
  ['query',host+PATH+'?x=1',MEDIA_TYPE],
  ['empty query',host+PATH+'?',MEDIA_TYPE],
  ['slash',host+PATH+'/',MEDIA_TYPE],
  ['html suffix',host+PATH+'.html',MEDIA_TYPE],
  ['encoded path',host+'/renewal%2Dvs-relocation',MEDIA_TYPE],
  ['different calculator',host+'/effective-rent',MEDIA_TYPE],
  ['home',host+'/',MEDIA_TYPE],['booking',host+'/book-a-call',MEDIA_TYPE],
  ['HTML',host+PATH,'text/html'],['Markdown',host+PATH,'text/markdown'],
  ['wildcard',host+PATH,'*/*'],['generic JSON',host+PATH,'application/json'],
  ['quality zero',host+PATH,MEDIA_TYPE+';q=0'],['multiple',host+PATH,MEDIA_TYPE+', text/html'],
]){
  test('fall through '+label,async()=>{
    const x=await invoke({url,accept});assert.equal(x.calls,1);assert.equal(x.response.status,200);
    assert.equal(x.response.headers.get('content-type'),baseline['content-type']);
    for(const [key,value] of Object.entries(baseline))if(key!=='vary')assert.equal(x.response.headers.get(key),value,key);
    assert.equal(await x.response.text(),new URL(url).hostname===PRODUCTION_HOST?html:previewHtml);
  });
}
test('normal preview and production HTML preserve original bodies, Vary merged, no new production noindex',async()=>{
  const p=await invoke({accept:'text/html'});assert.equal(p.response.headers.get('vary'),'Accept-Encoding, Origin, Accept');
  assert.equal(await p.response.text(),previewHtml);
  const x=await invoke({url:production+PATH,accept:'text/html',upstreamHeaders:productionBaseline});assert.equal(x.response.headers.get('vary'),'Accept-Encoding, Origin, Accept');assert.equal(await x.response.text(),html);
  for(const [k,v] of Object.entries(productionBaseline)) if(k!=='vary')assert.equal(x.response.headers.get(k),v,k);
  assert.equal(x.response.headers.has('x-robots-tag'),false);
  const restricted=await invoke({url:production+PATH,accept:'text/html'});assert.equal(restricted.response.headers.get('x-robots-tag'),baseline['x-robots-tag']);
});
test('non-opt-in POST still runs original downstream chain, unrelated requests preserved',async()=>{
  for(const opts of [{accept:'application/json'},{url:production+PATH,accept:'application/json'},{url:production+PATH+'?q=1'},{url:host+'/contact'},{url:host+PATH+'?q=1'}]){
    const x=await post(example,opts);assert.equal(x.calls,1);assert.equal(x.response.headers.get('content-type'),baseline['content-type']);
  }
});
test('ordinary HTML retains status, upstream security and fallback behaviour',async()=>{
  const x=await invoke({accept:'text/html',upstreamStatus:404});assert.equal(x.calls,1);assert.equal(x.response.status,404);assert.equal(x.response.headers.get('content-security-policy'),baseline['content-security-policy']);
});

test('approved canonical production GET/HEAD schema preserves indexing policy; same JSON contract',async()=>{
  const x=await invoke({url:production+PATH});
  assert.deepEqual(await checkJSON(x,200,false),schema);
  const head=await invoke({url:production+PATH,method:'HEAD'});
  assert.equal(head.calls,0);assert.equal(head.response.status,200);assert.equal(await head.response.text(),'');
  assert.equal(head.response.headers.get('content-type'),MEDIA_TYPE+'; charset=utf-8');
  assert.equal(head.response.headers.has('x-robots-tag'),false);
  assert.equal(head.response.headers.get('vary'),'Accept');assert.equal(head.response.headers.get('cache-control'),'no-store');
});
test('production opt-in POST matches existing preview result, and invalid or cross-origin requests reject',async()=>{
  for(const x of [example,publishedExample,{...example,relocation_fitout_aud:280000}]){
    const out=await checkJSON(await post(x,{url:production+PATH}),200,false);
    assert.deepEqual(out,calculate(x));
    assert.deepEqual(out,await checkJSON(await post(x)));
  }
  await checkJSON(await post({},{url:production+PATH}),422,false);
  await checkJSON(await post(example,{url:production+PATH,headers:{Origin:'https://example.invalid'}}),403,false);
  await checkJSON(await post('x'.repeat(4097),{url:production+PATH}),413,false);
  const wrong=await invoke({url:production+PATH,method:'DELETE'});await checkJSON(wrong,405,false);
});
test('canonical production ordinary HEAD, error and restrictive upstream policies are preserved',async()=>{
  const h=await invoke({url:production+PATH,method:'HEAD',accept:'text/html',upstreamHeaders:productionBaseline});
  assert.equal(h.calls,1);assert.equal(h.response.status,200);assert.equal(await h.response.text(),'');
  assert.equal(h.response.headers.get('vary'),'Accept-Encoding, Origin, Accept');assert.equal(h.response.headers.has('x-robots-tag'),false);
  const notFound=await invoke({url:production+PATH,accept:'text/html',upstreamStatus:404,upstreamHeaders:baseline});
  assert.equal(notFound.response.status,404);assert.equal(notFound.response.headers.get('content-security-policy'),baseline['content-security-policy']);
  assert.equal(notFound.response.headers.get('x-robots-tag'),'noindex');
  const other=await invoke({url:production+'/effective-rent',accept:'text/html',upstreamHeaders:productionBaseline});
  assert.equal(other.response.headers.get('vary'),productionBaseline.vary);
  assert.equal(await other.response.text(),html);
});
