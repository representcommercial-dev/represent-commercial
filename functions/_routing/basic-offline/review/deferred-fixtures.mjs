import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {BookingLedger,DISCOVERY} from '../../booking.js';

export const NOW=1800000000000,CONFIRMED=NOW-1000;
export class DB {
 constructor(path=':memory:'){
  this.raw=new DatabaseSync(path);
  this.raw.exec(readFileSync(new URL('../../booking-schema.sql',import.meta.url),'utf8'));
 }
 prepare(sql){
  const make=a=>({bind:(...b)=>make(b),first:async()=>this.raw.prepare(sql).get(...a)||null,run:async()=>this.raw.prepare(sql).run(...a),_run:()=>this.raw.prepare(sql).run(...a)});
  return make([]);
 }
 async batch(items){this.raw.exec('BEGIN IMMEDIATE');try{const r=items.map(s=>s._run());this.raw.exec('COMMIT');return r;}catch(e){this.raw.exec('ROLLBACK');throw e;}}
 close(){this.raw.close();}
}
export async function fixture({path=':memory:',status='confirmed',context={},clock=()=>NOW}={}){
 const db=new DB(path),ledger=new BookingLedger(db,{clock});
 const payload={consent:'granted',qa:false,websiteOriginVerified:true,providerCreatedAtVerified:true,transportVerified:true,conversion:{placement:'guide'},analytics:{measurementId:'G-D0RB6DF7H3',property:'554766700',verified:true,clientId:'123.456',sessionId:'123',sessionStart:NOW-60000,sessionEnd:NOW},...context};
 const ref=await ledger.issueContext(payload,{enabled:true,transportVerified:true});
 const a={id:'synthetic-appointment',contactId:'synthetic-contact',locationId:DISCOVERY.location,calendarId:DISCOVERY.calendar,appointmentStatus:status,dateUpdated:new Date(status==='new'?CONFIRMED-1000:CONFIRMED).toISOString()};
 await ledger.bindContext(ref,{lifecycle:a.id,contact:a.contactId,transportEvidence:true});
 await ledger.record({locationId:DISCOVERY.location},a,{digest:'initial',verified:true,contextRef:ref});
 return {db,ledger,a,ref};
}
export function memory(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
