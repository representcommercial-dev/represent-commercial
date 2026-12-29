// Regression specifications for the DEFERRED booking/attribution draft. Remains held.
// No provider calls, browser traffic, calendar or production database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {BookingLedger,DISCOVERY} from '../../booking.js';
import {dispatchBooking} from '../../booking-measurement.js';
import {createAttributionClient} from '../../attribution-browser.js';
class DB {
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec(readFileSync(new URL('../../booking-schema.sql',import.meta.url),'utf8'));}
 prepare(sql){const make=a=>({bind:(...b)=>make(b),first:async()=>this.db.prepare(sql).get(...a)||null,run:async()=>this.db.prepare(sql).run(...a),_run:()=>this.db.prepare(sql).run(...a)});return make([]);}
 async batch(ss){this.db.exec('BEGIN');try{const r=ss.map(s=>s._run());this.db.exec('COMMIT');return r;}catch(e){this.db.exec('ROLLBACK');throw e;}}
}
const now=1800000000000,confirmed=now-1000;
async function fixture({includeConfirmation=true,status='confirmed'}={}){
 const db=new DB(),ledger=new BookingLedger(db,{clock:()=>now});
 const ctx={consent:'granted',qa:false,websiteOriginVerified:true,providerCreatedAtVerified:true,transportVerified:true,conversion:{placement:'buy-hero'},analytics:{measurementId:'G-D0RB6DF7H3',property:'554766700',verified:true,clientId:'123.456',sessionId:'123',sessionStart:now-60000,sessionEnd:now}};
 if(includeConfirmation)ctx.confirmedAt=confirmed;
 const ref=await ledger.issueContext(ctx,{enabled:true,transportVerified:true});
 const a={id:'synthetic-appointment',contactId:'synthetic-contact',locationId:DISCOVERY.location,calendarId:DISCOVERY.calendar,appointmentStatus:status,dateUpdated:new Date(status==='new'?confirmed-1000:confirmed).toISOString()};
 await ledger.bindContext(ref,{lifecycle:a.id,contact:a.contactId,transportEvidence:true});
 await ledger.record({locationId:DISCOVERY.location},a,{digest:'synthetic-initial',verified:true,contextRef:ref});
 return {db,ledger,a,ref};
}
test('DEFERRED DEFECT 1: pending then confirmed remains eligible for one conversion attempt',async()=>{
 const f=await fixture({status:'new'});let sent=0;const run=()=>dispatchBooking({ledger:f.ledger,lifecycle:f.a.id,reader:{verified:true,get:async()=>f.a},sender:async()=>{sent++;return {nonCollecting:true};},enabled:true,consentCheck:async()=>true});
 try{await run();assert.equal((await f.ledger.delivery(f.a.id)).reason,'BOOKING_NOT_CONFIRMED');f.a.appointmentStatus='confirmed';f.a.dateUpdated=new Date(confirmed).toISOString();await f.ledger.record({locationId:DISCOVERY.location},f.a,{digest:'synthetic-confirmed',verified:true,contextRef:f.ref});await run();assert.equal(sent,1,'Pending suppression must not permanently consume confirmed delivery');}finally{f.db.db.close();}
});
test('DEFERRED DEFECT 2: temporary read failure permits a later verified conversion attempt',async()=>{
 const f=await fixture();let sent=0,read=0;
 try{const run=()=>dispatchBooking({ledger:f.ledger,lifecycle:f.a.id,reader:{verified:true,get:async()=>{if(!read++)throw Error('SYNTHETIC_TEMPORARY_READ_FAILURE');return f.a;}},sender:async()=>{sent++;return {nonCollecting:true};},enabled:true,consentCheck:async()=>true});await run();assert.equal((await f.ledger.delivery(f.a.id)).reason,'SYNTHETIC_TEMPORARY_READ_FAILURE');await run();assert.equal(sent,1,'A pre-dispatch temporary read failure must remain recoverable');}finally{f.db.db.close();}
});
test('DEFERRED DEFECT 3: pre-confirmation context supports subsequent authoritative confirmation time',async()=>{
 const f=await fixture({includeConfirmation:false});let sent=0;
 try{const result=await dispatchBooking({ledger:f.ledger,lifecycle:f.a.id,reader:{verified:true,get:async()=>f.a},sender:async payload=>{sent++;assert.equal(payload.timestamp_micros,confirmed*1000);return {nonCollecting:true};},enabled:true,consentCheck:async()=>true});assert.equal(result.reason,'VALIDATION_ONLY');assert.equal(sent,1,'Context issued before confirmation must bind the authoritative later timestamp: '+JSON.stringify(result));}finally{f.db.db.close();}
});
test('DEFERRED DEFECT 4: session expiry retains unexpired 90-day original first touch',()=>{
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
 const local=storage(),session=storage();let clock=now;
 const client=createAttributionClient({local,session,clock:()=>clock,consent:()=>true,context:()=>({url:'https://represent.au/contact?utm_source=original&utm_medium=organic',referrer:''})});
 client.start();assert.ok(local.getItem('rc_ft'));clock+=30*60000+1;client.fields();assert.ok(local.getItem('rc_ft'),'Session expiry must not erase still-valid first-touch history');
});
