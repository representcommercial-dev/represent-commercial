import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {BookingLedger} from '../../booking.js';
import {dispatchBooking} from '../../booking-measurement.js';
import {createAttributionClient} from '../../attribution-browser.js';
import {FIRST_TTL,SESSION_TTL} from '../../attribution.js';
import {DB,NOW,CONFIRMED,fixture,memory} from './deferred-fixtures.mjs';

async function run(f,options={}){
 const payloads=[];
 const result=await dispatchBooking({ledger:f.ledger,lifecycle:f.a.id,reader:{verified:true,get:async()=>f.a},sender:async p=>{payloads.push(p);return {};},enabled:true,consentCheck:async()=>true,...options});
 return {result,payloads};
}
async function confirm(f){f.a.appointmentStatus='confirmed';f.a.dateUpdated=new Date(CONFIRMED).toISOString();await f.ledger.record({locationId:f.a.locationId},f.a,{digest:'confirmed',verified:true});}

test('pending lifecycle recovers once across database restart and duplicate callbacks',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'held-booking-'));
 let f;
 try{
  const path=join(dir,'booking.sqlite');f=await fixture({path,status:'new'});
  for(let i=0;i<3;i++)assert.equal((await run(f)).result.state,'pending');
  assert.equal((await f.ledger.delivery(f.a.id)).completed,null);
  f.db.close();f.db=new DB(path);f.ledger=new BookingLedger(f.db,{clock:()=>NOW});
  await confirm(f);
  const results=await Promise.all(Array.from({length:20},()=>run(f)));
  assert.equal(results.flatMap(x=>x.payloads).length,1);
  assert.equal((await f.ledger.delivery(f.a.id)).state,'unknown');
  await f.ledger.record({locationId:f.a.locationId},f.a,{digest:'duplicate-confirmation',verified:true});
  assert.equal((await run(f)).payloads.length,0);
 }finally{f?.db.close();rmSync(dir,{recursive:true,force:true});}
});

test('repeated pre-send read failures recover after restart without any early send',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'held-read-'));let f;
 try{
  const path=join(dir,'booking.sqlite');f=await fixture({path});
  for(let i=0;i<3;i++){
   const r=await run(f,{reader:{verified:true,get:async()=>{throw Error('TEMPORARY_READ');}}});
   assert.equal(r.result.state,'pending');assert.equal(r.payloads.length,0);
   const d=await f.ledger.delivery(f.a.id);assert.equal(d.owner,null);assert.equal(d.lease_until,null);assert.equal(d.completed,null);
  }
  f.db.close();f.db=new DB(path);f.ledger=new BookingLedger(f.db,{clock:()=>NOW});
  assert.equal((await run(f)).payloads.length,1);
  assert.equal((await run(f)).payloads.length,0);
 }finally{f?.db.close();rmSync(dir,{recursive:true,force:true});}
});

for(const status of ['cancelled','noshow','showed','invalid','deleted'])test('terminal status stays suppressed: '+status,async()=>{
 const f=await fixture({status:'new'});
 try{
  await run(f);f.a.appointmentStatus=status;f.a.dateUpdated=new Date(CONFIRMED).toISOString();
  const r=await run(f);assert.equal(r.result.state,'suppressed');assert.equal(r.payloads.length,0);
  f.a.appointmentStatus='confirmed';f.a.dateUpdated=new Date(NOW).toISOString();
  assert.equal((await run(f)).payloads.length,0);
 }finally{f.db.close();}
});

for(const key of ['id','contactId','locationId','calendarId'])test('identity mismatch cannot become a recoverable send: '+key,async()=>{
 const f=await fixture();try{
  const a={...f.a,[key]:'wrong'};
  const r=await run(f,{reader:{verified:true,get:async()=>a}});
  assert.equal(r.result.state,'suppressed');assert.equal(r.payloads.length,0);
  assert.equal((await run(f)).payloads.length,0);
 }finally{f.db.close();}
});

for(const mode of ['malformed','conflicting-version','stale-confirmed'])test('invalid/stale readback fails closed: '+mode,async()=>{
 const f=await fixture({status:mode==='stale-confirmed'?'new':'confirmed'});
 try{
  let a=null;
  if(mode==='conflicting-version')a={...f.a,appointmentStatus:'new'};
  if(mode==='stale-confirmed')a={...f.a,appointmentStatus:'confirmed',dateUpdated:new Date(CONFIRMED-2000).toISOString()};
  const r=await run(f,{reader:{verified:true,get:async()=>a}});
  assert.equal(r.result.state,'suppressed');assert.equal(r.payloads.length,0);
 }finally{f.db.close();}
});

for(const mode of ['withdrawn','external-denial','expired','missing-correlation','missing-origin','missing-stream'])test('eligibility still checked after a recoverable read failure: '+mode,async()=>{
 const f=await fixture({context:mode==='missing-origin'?{websiteOriginVerified:false}:mode==='missing-stream'?{analytics:null}:{}});
 try{
  await run(f,{reader:{verified:true,get:async()=>{throw Error('TEMPORARY');}}});
  if(mode==='withdrawn')await f.ledger.revoke(f.ref);
  if(mode==='expired')f.db.raw.prepare('UPDATE booking_contexts SET expires=?').run(NOW);
  if(mode==='missing-correlation')f.db.raw.prepare('UPDATE booking_lifecycles SET context_ref=NULL').run();
  const r=await run(f,{consentCheck:async()=>mode!=='external-denial'});
  assert.equal(r.result.state,'suppressed');assert.equal(r.payloads.length,0);
 }finally{f.db.close();}
});

test('caller-supplied confirmation time is discarded and later updates retain first verified time',async()=>{
 const f=await fixture({status:'new',context:{confirmedAt:NOW+999999}});
 try{
  assert.equal((await f.ledger.context(f.ref,f.a.id,f.a.contactId)).confirmedAt,undefined);
  await confirm(f);
  f.a.dateUpdated=new Date(NOW).toISOString();
  const r=await run(f);assert.equal(r.payloads.length,1);
  assert.equal(r.payloads[0].timestamp_micros,CONFIRMED*1000);
  assert.equal((await f.ledger.get(f.a.id)).confirmed,CONFIRMED);
 }finally{f.db.close();}
});

test('missing durable confirmation timestamp never uses a context timestamp as fallback',async()=>{
 const f=await fixture({context:{confirmedAt:CONFIRMED}});
 try{
  f.db.raw.prepare('UPDATE booking_lifecycles SET confirmed=NULL').run();
  const r=await run(f);assert.equal(r.payloads.length,0);
  assert.equal((await f.ledger.delivery(f.a.id)).reason,'CONFIRMATION_TIMESTAMP_UNVERIFIED');
 }finally{f.db.close();}
});

test('a stale confirmed read cannot override a newer cancellation',async()=>{
 const f=await fixture();try{
  await f.ledger.record({locationId:f.a.locationId},{...f.a,appointmentStatus:'cancelled',dateUpdated:new Date(NOW).toISOString()},{digest:'cancelled',verified:true});
  assert.equal((await run(f)).payloads.length,0);
  assert.equal((await f.ledger.delivery(f.a.id)).state,'suppressed');
 }finally{f.db.close();}
});

for(const mode of ['throw','response','validation'])test('sender outcome is terminal, never automatically replayed: '+mode,async()=>{
 const f=await fixture();let sends=0;
 try{
  const sender=async()=>{sends++;if(mode==='throw')throw Error('UNCERTAIN_SEND');return mode==='validation'?{nonCollecting:true}:{};};
  const r=await run(f,{sender});assert.equal(r.result.state,mode==='validation'?'suppressed':'unknown');
  await run(f,{sender});assert.equal(sends,1);
  if(mode!=='validation')assert.equal((await f.ledger.delivery(f.a.id)).state,'unknown');
 }finally{f.db.close();}
});

test('crashed processing lease becomes unknown and is never reclaimed',async()=>{
 let now=NOW;const f=await fixture({clock:()=>now});
 try{await f.ledger.claim(f.a.id);now+=60001;const r=await run(f);assert.equal(r.result.state,'unknown');assert.equal(r.payloads.length,0);}finally{f.db.close();}
});

test('expired owner cannot send after slow read or release a new owner',async()=>{
 let now=NOW;const f=await fixture({clock:()=>now});
 try{
  const r=await run(f,{reader:{verified:true,get:async()=>{now+=60001;return f.a;}}});
  assert.equal(r.payloads.length,0);
  assert.equal((await run(f)).result.state,'unknown');
  const claim={lifecycle:f.a.id,owner:'stale-owner'};
  assert.equal(await f.ledger.finish(claim,'pending','retry'),null);
 }finally{f.db.close();}
});

for(const mode of ['disabled','unverified-reader'])test('default gates prevent claims: '+mode,async()=>{
 const f=await fixture();try{
  await assert.rejects(()=>run(f,mode==='disabled'?{enabled:false}:{reader:{verified:false}}));
  assert.equal((await f.ledger.delivery(f.a.id)).state,'pending');
 }finally{f.db.close();}
});

function attribution(create=createAttributionClient){
 const local=memory(),session=memory();let now=NOW,consent=true,url='https://represent.au/contact?utm_source=original&utm_medium=organic';
 const config={local,session,clock:()=>now,consent:()=>consent,context:()=>({url})};
 const client=create(config);client.start();
 return {client,local,session,config,tick:n=>now+=n,deny:()=>consent=false,url:v=>url=v};
}
test('session boundary clears both session snapshots, repeated reads preserve first touch',()=>{
 const f=attribution();const first=f.local.getItem('rc_ft');
 f.tick(SESSION_TTL-1);assert.equal(f.client.fields().utm_source,'original');f.tick(1);
 for(let i=0;i<3;i++){
  assert.deepEqual(f.client.fields(),{});assert.equal(f.client.firstTouch(),null);assert.deepEqual(f.client.lastTouch(),{});
  assert.equal(f.client.freeze({page:'/contact',source:'contact',placement:'contact'}),null);
  assert.equal(f.local.getItem('rc_ft'),first);
 }
 assert.equal(f.session.getItem('rc_attr'),null);assert.equal(f.session.getItem('rc_attr_v2'),null);
});
test('new client after session expiry restores original first touch without stale current campaign',()=>{
 const f=attribution();f.tick(SESSION_TTL);f.client.fields();
 f.url('https://represent.au/contact?utm_source=later&gclid=NEW');
 const client=createAttributionClient(f.config);const s=client.start({continuity:true});
 assert.equal(client.fields().utm_source,'original');assert.equal(client.fields().gclid,undefined);
 assert.equal(s.current.observed.utm_source,'later');assert.equal(s.current.observed.gclid,'NEW');
});
test('90-day first-touch expiry is enforced even after the session has been cleared',()=>{
 const f=attribution();f.tick(SESSION_TTL);f.client.fields();f.tick(FIRST_TTL-SESSION_TTL);
 f.client.fields();assert.equal(f.local.getItem('rc_ft'),null);
 f.url('https://represent.au/contact?utm_source=new');assert.equal(f.client.start().first.observed.utm_source,'new');
});
for(const mode of ['withdraw','deny','qa'])test('privacy clearing still removes all attribution after session expiry: '+mode,()=>{
 const f=attribution();f.tick(SESSION_TTL);f.client.fields();
 if(mode==='withdraw')f.client.withdraw();if(mode==='deny'){f.deny();f.client.fields();}if(mode==='qa')f.client.markQA();
 for(const key of ['rc_attr','rc_attr_v2'])assert.equal(f.session.getItem(key),null);
 assert.equal(f.local.getItem('rc_ft'),null);
});
test('unstarted client does not delete valid persisted first touch',()=>{
 const f=attribution();const first=f.local.getItem('rc_ft');const client=createAttributionClient(f.config);
 assert.deepEqual(client.fields(),{});assert.equal(f.local.getItem('rc_ft'),first);
});
test('blocked browser storage remains usable in memory and expires safely',()=>{
 const storage={getItem(){throw Error('BLOCKED');},setItem(){throw Error('BLOCKED');},removeItem(){throw Error('BLOCKED');}};
 let now=NOW;const client=createAttributionClient({local:storage,session:storage,clock:()=>now,consent:()=>true,context:()=>({url:'https://represent.au/?utm_source=original'})});
 client.start();assert.equal(client.fields().utm_source,'original');now+=SESSION_TTL;assert.deepEqual(client.fields(),{});client.withdraw();
});
test('inactive browser bundle obeys the same expiry/withdrawal rules and stays off by default',()=>{
 const source=readFileSync(new URL('../../../../rc-attribution.v2.js',import.meta.url),'utf8');
 const disabled={window:{}};vm.runInNewContext(source,disabled);assert.equal(disabled.window.rcAttribution,undefined);
 let now=NOW;const local=memory(),session=memory();
 const enabled={window:{RC_ATTRIBUTION_V2_ENABLED:true,rcPrivacy:{analyticsConsent:()=>true},localStorage:local,sessionStorage:session},location:{href:'https://represent.au/?utm_source=original'},document:{referrer:''},URL,URLSearchParams,structuredClone,Date:class extends Date{static now(){return now;}}};
 vm.runInNewContext(source,enabled);const client=enabled.window.rcAttribution;assert.equal(client.fields().utm_source,'original');
 const first=local.getItem('rc_ft');now+=SESSION_TTL;client.fields();client.fields();assert.equal(local.getItem('rc_ft'),first);
 assert.equal(session.getItem('rc_attr_v2'),null);client.withdraw();assert.equal(local.getItem('rc_ft'),null);
});
