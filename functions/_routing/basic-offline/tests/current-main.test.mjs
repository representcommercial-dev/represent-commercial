import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalDB,envelope,accept,crm,config,registry,normalize} from './helpers.mjs';
import {processContactNote} from '../candidate/functions/_routing/contact-note/processor.js';
import {sources} from '../site/assets/routing/sources.mjs';
import {createBrowserDelivery} from '../site/assets/routing/client.mjs';
import {receiptConfig} from '../candidate/functions/_routing/contact-note/cutover.js';
import {inventory} from '../candidate/functions/_routing/contact-note/cutover-runner.js';
const root=new URL('../',import.meta.url);
const forms=JSON.parse(readFileSync(new URL('CURRENT-FORMS.json',root)));
const guide='/how-far-before-my-commercial-lease-expires-should-i-start-looking#guide-form';
test('browser and server registries agree on every exact source, stream, family and field allowlist',()=>{
 assert.equal(sources.length,47);assert.equal(Object.keys(registry).length,47);
 assert.deepEqual(sources.map(x=>x.source).sort(),Object.keys(registry).sort());
 for(const s of sources)for(const k of ['source','page','form','stream','family','fields'])assert.deepEqual(s[k],registry[s.source][k],s.source+' '+k);
});
test('complete current HTML inventory plus both audited dynamic journeys is registered',()=>{
 assert.equal(forms.length,45);assert.equal(forms.filter(x=>x.attrs.id==='guide-form').length,17);
 const keys=new Set(forms.map(x=>x.source));
 for(const f of forms){const r=registry[f.source];assert.ok(r,f.source);for(const c of f.controls){assert.ok(r.fields.includes(c.name),f.source+' '+c.name);if(c.type!=='hidden'&&c.type!=='checkbox')assert.equal(r.controls.some(x=>x.name===c.name&&Object.hasOwn(x,'required')),f.controls.some(x=>x.name===c.name&&Object.hasOwn(x,'required')),f.source+' required '+c.name);}}
 assert.deepEqual(sources.filter(x=>!keys.has(x.source)).map(x=>x.source).sort(),['/buy-business-premises-brisbane#dynamic-contact-step','/referrals-agents#referral-live']);
});
for(const r of sources)test('current source creates only one mocked note per receipt; duplicate remains inert '+r.source,async()=>{
 const db=new LocalDB();try{
  const {e}=await accept(db,envelope(r.source));const c=crm();
  const run=()=>processContactNote({db,id:e.id,config,adapter:c.adapter,clock:()=>3000});
  const manual=['referral','agreement'].includes(r.family);
  assert.equal((await run()).state,manual?'requires_review':'completed');
  const n=c.calls.length;assert.equal((await run()).state,manual?'requires_review':'completed');assert.equal(c.calls.length,n);
  assert.deepEqual(c.counts(),manual?{contacts:0,notes:0}:{contacts:1,notes:1});
  assert.ok(c.calls.filter(x=>x.method==='POST').every(x=>['/contacts','/notes'].includes(x.path)));
 }finally{db.close();}
});
test('paid brief accepts omitted or empty optional size and still requires property type',()=>{
 for(const size of [undefined,'']){const e=envelope('/buy-business-premises#enquiry-form');delete e.fields.size;if(size!==undefined)e.fields.size=size;assert.equal(normalize(e).source,e.source);delete e.fields.property_type;assert.throws(()=>normalize(e),/REQUIRED_FIELD/);}
});
test('lease-expiry enquiry retains tenant context without opportunity creation',async()=>{
 assert.equal(registry[guide].route,'tenant');const e=envelope(guide,{message:'Lease expiry review'});assert.equal(normalize(e).route,'tenant');
 const db=new LocalDB();try{await accept(db,e);const c=crm();await processContactNote({db,id:e.id,config,adapter:c.adapter,clock:()=>3000});const note=[...c.notes.values()][0];assert.ok(note.body.includes('Lease expiry review'));assert.ok(note.body.includes('"service":"tenant"'));assert.equal(typeof c.adapter.createOpportunity,'undefined');}finally{db.close();}
});
test('context outage fails before email and never falls back to uncertain CRM writes',async()=>{
 const calls=[],rule=sources.find(x=>x.source===guide),e=envelope(guide);
 const send=createBrowserDelivery({origin:'https://represent.au',page:rule.page,inventory:sources,fetch:async(u)=>{calls.push(u);return new Response('held',{status:503});}});
 await assert.rejects(()=>send('https://api.web3forms.com/submit',{method:'POST',body:JSON.stringify({...e.fields,form_stream:rule.stream,website_submission_id:e.id})}),/CONTEXT_UNAVAILABLE/);
 assert.deepEqual(calls,['/api/enquiry-context']);
});
test('47-source runtime refuses stale pre-guide 46-source ownership policy',()=>{
 const p={phase:'receipt',attributionEnabled:false,historicalReplay:false,locationId:'s6NVpre4Oyvxkz8UXecn',since:1000,epoch:'synthetic-epoch',legacyFenceRevision:'synthetic-fence',exceptionOwner:'Nick',reviewChannel:'private',reviewCadence:'manual',sources:inventory.filter(x=>x.source!==guide).map(x=>x.source),manualSources:inventory.filter(x=>x.manual).map(x=>x.source),recipients:['enquiries@represent.au','referrals@represent.au'],approvalReferences:Object.fromEntries(['activation','mailboxAccessDecision','mailboxRuntime','receiptValidation','storageAndRecovery','runtimeCompatibility','legacyWriterDrained','followUpOperation','cutover','noteEndpointDecision'].map(k=>[k,'SYNTHETIC-ONLY']))};
 assert.throws(()=>receiptConfig(p,inventory,3000),/FULL_SOURCE_OWNERSHIP_REQUIRED/);
});
test('held policy template covers the exact current inventory without granting execution authority',()=>{
 const p=JSON.parse(readFileSync(new URL('config/policy.hold.example.json',root)));
 assert.deepEqual([...p.sources].sort(),Object.keys(registry).sort());
 assert.equal(p.phase,'hold');assert.equal(p.contextEnabled,false);assert.equal(p.attributionEnabled,false);
 assert.equal(p.legacyFenceRevision,createHash('sha256').update(readFileSync(new URL('site/functions/api/website-lead.js',root))).digest('hex'));
 assert.equal(p.historicalReplay,false);assert.equal(p.since,null);
 assert.ok(Object.values(p.approvalReferences).every(v=>v===''));
 assert.throws(()=>receiptConfig(p,inventory),/IMPLEMENTATION_ON_HOLD/);
});
test('current basic Worker dependency graph excludes booking and new marketing attribution modules',()=>{
 const m=JSON.parse(readFileSync(new URL('dist/build-metafile.json',root)));
 const inputs=Object.keys(m.inputs);assert.ok(inputs.some(x=>x.endsWith('/contact-note/processor.js')));
 assert.ok(inputs.every(x=>!/(?:booking-service|booking-ledger|booking-measurement|attribution-browser|attribution-ledger)/.test(x)));
 const boot=readFileSync(new URL('site/assets/routing/boot.js',root),'utf8');assert.ok(boot.includes('var ENABLED=false;'));
});
