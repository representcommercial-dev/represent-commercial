import {ensure} from './intake.js';
const placements=['home-hero','home-close','buy-hero','lease-hero','contact','calculator','guide','calendar-load','calendar-fallback'];
export function ga4BookingPayload(context,confirmedAt,now){
 ensure(context?.consent==='granted'&&context.qa===false,'ANALYTICS_CONSENT_OR_QA');
 const a=context.analytics;
 ensure(a?.measurementId==='G-D0RB6DF7H3'&&a.property==='554766700'&&a.verified===true,'GA4_STREAM_UNVERIFIED');
 ensure(/^\d{1,20}\.\d{1,20}$/.test(a.clientId||'')&&/^\d{1,20}$/.test(String(a.sessionId||'')),'GA4_IDENTIFIERS_REQUIRED');
 ensure([a.sessionStart,a.sessionEnd,confirmedAt,now].every(Number.isSafeInteger)&&a.sessionStart<=confirmedAt&&confirmedAt<=a.sessionEnd&&a.sessionEnd<=now&&now-a.sessionStart<=86400000&&now-confirmedAt<=72*3600000,'GA4_SESSION_UNAVAILABLE');
 // No invented engagement time or IDs. No contact, receipt, appointment, click ID,
 // free-text field, URL or raw campaign is copied to event parameters.
 return {client_id:a.clientId,timestamp_micros:confirmedAt*1000,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},events:[{name:'discovery_call_booked',params:{session_id:String(a.sessionId),booking_calendar:'premises_discovery',booking_placement:placements.includes(context.conversion?.placement)?context.conversion.placement:'unknown'}}]};
}
export async function dispatchBooking({ledger,lifecycle,reader,sender,enabled=false,consentCheck}){
 ensure(enabled===true,'BOOKING_MEASUREMENT_ON_HOLD');ensure(reader?.verified&&typeof sender==='function'&&typeof consentCheck==='function','DELIVERY_DEPENDENCIES_REQUIRED');
 const claim=await ledger.claim(lifecycle);if(!claim)return {state:(await ledger.delivery(lifecycle))?.state||'missing'};
 let dispatched=false,retryable=false;
 try{
  const row=await ledger.get(lifecycle);let a;
  // Only a failed read before dispatch is recoverable. Invalid readback data and
  // eligibility failures still fail closed; no sender outcome is retried here.
  try{a=await reader.get(row.appointment);}catch(e){retryable=true;throw e;}
  ensure(a.id===row.appointment&&a.locationId===ledger.location&&a.calendarId===ledger.calendar&&a.contactId===row.contact,'READBACK_IDENTITY_CONFLICT');
  const fresh=await ledger.record({locationId:ledger.location},a,{digest:'readback:'+lifecycle+':'+String(a.dateUpdated),verified:true});
  retryable=fresh.status==='new'&&a.appointmentStatus==='new'&&!a.deleted;
  ensure(fresh.status==='confirmed'&&a.appointmentStatus==='confirmed'&&!a.deleted,'BOOKING_NOT_CONFIRMED');
  const context=await ledger.context(row.context_ref,lifecycle,row.contact);
  ensure(context&&context.transportVerified===true&&context.websiteOriginVerified===true&&context.providerCreatedAtVerified===true,'WEBSITE_CORRELATION_UNAVAILABLE');
  ensure(await consentCheck(row.context_ref)===true,'CONSENT_WITHDRAWN');
  // A later status update must never be relabelled as the initial confirmation.
  // record() binds the first verified confirmed version durably to this exact
  // lifecycle/contact. Later updates cannot replace it; context input is ignored.
  ensure(Number.isSafeInteger(fresh.confirmed),'CONFIRMATION_TIMESTAMP_UNVERIFIED');
  const payload=ga4BookingPayload(context,fresh.confirmed,ledger.clock());
  const owned=await ledger.delivery(lifecycle);
  ensure(owned?.state==='processing'&&owned.owner===claim.owner&&owned.lease_until>ledger.clock(),'DISPATCH_LEASE_LOST');
  dispatched=true;const result=await sender(payload);
  // GA4 collection returns no positive per-event receipt. HTTP 2xx is deliberately
  // left unknown rather than declared delivered or retried. Validation is not collection.
  if(result?.nonCollecting===true){await ledger.finish(claim,'suppressed','VALIDATION_ONLY');return {state:'suppressed',reason:'VALIDATION_ONLY'};}
  await ledger.finish(claim,'unknown','GA4_REPORT_VERIFICATION_REQUIRED');return {state:'unknown'};
 }catch(e){const state=dispatched?'unknown':retryable?'pending':'suppressed';await ledger.finish(claim,state,dispatched?'DISPATCH_OUTCOME_UNKNOWN':String(e.message).slice(0,80));return {state};}
}
export function ga4Sender({fetch,secret,enabled=false,mode='validate',collectApproved=false}){
 return async payload=>{
  ensure(enabled&&typeof fetch==='function'&&typeof secret==='string'&&secret.length>10,'GA4_DELIVERY_ON_HOLD');
  ensure(mode==='validate'||(mode==='collect'&&collectApproved===true),'GA4_COLLECTION_ON_HOLD');
  const r=await fetch('https://www.google-analytics.com/'+(mode==='validate'?'debug/':'')+'mp/collect?measurement_id=G-D0RB6DF7H3&api_secret='+encodeURIComponent(secret),{method:'POST',body:JSON.stringify({...payload,validation_behavior:'ENFORCE_RECOMMENDATIONS'}),headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(mode==='collect'){ensure(r.ok,'GA4_COLLECTION_UNCONFIRMED');return {nonCollecting:false};}
  ensure(r.ok,'GA4_VALIDATION_UNAVAILABLE');const data=await r.json();ensure(Array.isArray(data.validationMessages)&&!data.validationMessages.length,'GA4_VALIDATION_FAILED');return {nonCollecting:true};
 };
}
