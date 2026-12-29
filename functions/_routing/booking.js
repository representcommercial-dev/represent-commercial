import {ensure,canonical,sha} from './intake.js';
export const DISCOVERY={location:'s6NVpre4Oyvxkz8UXecn',calendar:'VKQj045GbpNxvyfeCvTr'};
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
export class BookingLedger {
 constructor(db,{location=DISCOVERY.location,calendar=DISCOVERY.calendar,clock=Date.now}={}){ensure(db,'STORAGE_REQUIRED');this.db=db.withSession?db.withSession('first-primary'):db;this.location=location;this.calendar=calendar;this.clock=clock;}
 stmt(sql,...values){return this.db.prepare(sql).bind(...values);}
 async admit(ip){
  ensure(typeof ip==='string'&&ip.length>2&&ip.length<=64,'EDGE_IDENTITY_REQUIRED');
  const now=this.clock(),minute=Math.floor(now/60000),key=await sha(ip+':'+minute);
  const claim=async(k,max)=>this.stmt('INSERT INTO booking_rate VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<? RETURNING count',k,now+3600000,max).first();
  return !!(await claim('global:'+minute,100))&&!!(await claim(key,20));
 }
 async issueContext(payload,{enabled=false,transportVerified=false,ttl=20*60000}={}){
  ensure(enabled&&transportVerified,'BOOKING_CORRELATION_ON_HOLD');ensure(payload?.consent==='granted'&&payload.qa===false,'CONTEXT_INELIGIBLE');
  ensure(Number.isSafeInteger(ttl)&&ttl>0&&ttl<=30*60000,'CONTEXT_TTL');
  // Opaque reference only. This is not appended to widget URLs until carriage is verified.
  const ref=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-',''),now=this.clock();
  // A context predates confirmation. Never trust a caller-supplied confirmation time.
  const context={...payload};delete context.confirmedAt;
  await this.stmt('INSERT INTO booking_contexts VALUES(?,?,?,?,?,?,NULL,NULL,?,?)',ref,this.location,this.calendar,now,now+ttl,canonical(context),payload.consent,0).run();return ref;
 }
 async bindContext(ref,{lifecycle,contact,transportEvidence=false}){
  ensure(transportEvidence===true&&id(lifecycle)&&id(contact),'CORRELATION_EVIDENCE_REQUIRED');
  return this.stmt('UPDATE booking_contexts SET lifecycle=?,contact=? WHERE ref=? AND location=? AND calendar=? AND expires>? AND (lifecycle IS NULL OR (lifecycle=? AND contact=?)) RETURNING ref',lifecycle,contact,ref,this.location,this.calendar,this.clock(),lifecycle,contact).first();
 }
 async context(ref,lifecycle,contact){
  const r=await this.stmt('SELECT * FROM booking_contexts WHERE ref=? AND location=? AND calendar=? AND lifecycle=? AND contact=? AND expires>?',ref,this.location,this.calendar,lifecycle,contact,this.clock()).first();
  return r&&r.consent==='granted'&&!r.qa?JSON.parse(r.payload):null;
 }
 async record(event,appointment,{digest,verified=false,contextRef=null}={}){
  ensure(verified&&id(appointment?.id)&&id(appointment?.contactId),'APPOINTMENT_EVIDENCE_REQUIRED');
  ensure(event.locationId===this.location&&appointment.locationId===this.location&&appointment.calendarId===this.calendar,'WRONG_BOOKING_TARGET');
  // groupId is not used as a lifecycle key: it is not verified as a reschedule identity.
  // Replacement IDs require an independently verified link; until then no correlation = no conversion.
  const lifecycle=appointment.id,updated=Date.parse(appointment.dateUpdated||appointment.dateAdded),now=this.clock();
  ensure(Number.isSafeInteger(updated)&&updated<=now+60000,'APPOINTMENT_TIME_INVALID');
  const status=appointment.deleted?'deleted':appointment.appointmentStatus;
  ensure(['confirmed','new','cancelled','noshow','showed','invalid','deleted'].includes(status),'STATUS_UNSUPPORTED');
  const old=await this.get(lifecycle);ensure(!old||old.contact===appointment.contactId,'APPOINTMENT_IDENTITY_CONFLICT');
  if(old&&updated===old.updated)ensure(old.status===status,'CONFLICTING_APPOINTMENT_VERSION');
  await this.db.batch([
   this.stmt('INSERT INTO booking_events VALUES(?,?,?) ON CONFLICT(digest) DO NOTHING',digest,lifecycle,now),
   this.stmt(`INSERT INTO booking_lifecycles VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated,status=excluded.status,context_ref=COALESCE(booking_lifecycles.context_ref,excluded.context_ref),confirmed=COALESCE(booking_lifecycles.confirmed,excluded.confirmed) WHERE booking_lifecycles.updated<excluded.updated AND booking_lifecycles.contact=excluded.contact`,lifecycle,this.location,this.calendar,appointment.id,appointment.contactId,updated,status,contextRef,status==='confirmed'?updated:null,null),
   this.stmt("INSERT INTO booking_deliveries(lifecycle,destination,state) VALUES(?,'ga4','pending') ON CONFLICT DO NOTHING",lifecycle)
  ]);
  const stored=await this.get(lifecycle);
  ensure(stored.contact===appointment.contactId,'APPOINTMENT_IDENTITY_CONFLICT');
  if(stored.updated===updated)ensure(stored.status===status,'CONFLICTING_APPOINTMENT_VERSION');
  return stored;
 }
 get(lifecycle){return this.stmt('SELECT * FROM booking_lifecycles WHERE id=?',lifecycle).first();}
 delivery(lifecycle){return this.stmt("SELECT * FROM booking_deliveries WHERE lifecycle=? AND destination='ga4'",lifecycle).first();}
 async claim(lifecycle){
  const now=this.clock(),owner=crypto.randomUUID();
  await this.stmt("UPDATE booking_deliveries SET state='unknown',reason='EXPIRED_DISPATCH_LEASE' WHERE lifecycle=? AND state='processing' AND lease_until<=?",lifecycle,now).run();
  return this.stmt("UPDATE booking_deliveries SET state='processing',owner=?,lease_until=? WHERE lifecycle=? AND destination='ga4' AND state='pending' RETURNING *",owner,now+60000,lifecycle).first();
 }
 async finish(claim,state,reason=null){ensure(['pending','delivered','unknown','suppressed'].includes(state),'DELIVERY_STATE');return this.stmt("UPDATE booking_deliveries SET state=?,reason=?,completed=?,owner=NULL,lease_until=NULL WHERE lifecycle=? AND destination='ga4' AND state='processing' AND owner=? AND lease_until>? RETURNING lifecycle",state,reason,state==='pending'?null:this.clock(),claim.lifecycle,claim.owner,this.clock()).first();}
 async revoke(ref){await this.stmt("UPDATE booking_contexts SET consent='withdrawn' WHERE ref=?",ref).run();}
}
export async function reconcileBooking({ledger,event,reader,verified=false,contextRef=null}){
 ensure(verified&&reader?.verified===true,'AUTHENTICATED_EVENT_REQUIRED');
 ensure(['AppointmentCreate','AppointmentUpdate','AppointmentDelete'].includes(event?.type),'EVENT_UNSUPPORTED');
 ensure(event.locationId===ledger.location&&event.appointment?.calendarId===ledger.calendar&&id(event.appointment?.id),'WRONG_BOOKING_TARGET');
 // GET is authoritative. A 404, network error or missing timestamp never means confirmed.
 const a=await reader.get(event.appointment.id);
 ensure(a?.id===event.appointment.id&&a.contactId===event.appointment.contactId,'READBACK_IDENTITY_CONFLICT');
 return ledger.record(event,a,{digest:await sha(canonical(event)),verified:true,contextRef});
}
export class AppointmentReader {
 constructor({fetch,token,verified=false,version=null}){ensure(typeof fetch==='function'&&typeof token==='string','APPOINTMENT_READER_CONFIG');this.fetch=fetch;this.token=token;this.verified=verified;this.version=version;}
 async get(appointment){ensure(this.verified&&this.version==='v3'&&id(appointment),'APPOINTMENT_API_UNVERIFIED');const r=await this.fetch('https://services.leadconnectorhq.com/calendars/events/appointments/'+encodeURIComponent(appointment),{headers:{Authorization:'Bearer '+this.token,Version:this.version},redirect:'error',signal:AbortSignal.timeout(15000)});ensure(r.ok,'APPOINTMENT_READBACK_UNAVAILABLE');const p=await r.json();ensure(p?.event,'APPOINTMENT_SCHEMA_UNVERIFIED');return p.event;}
}
