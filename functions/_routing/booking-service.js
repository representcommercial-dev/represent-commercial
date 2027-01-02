import {ensure} from './intake.js';
import {BookingLedger,AppointmentReader,DISCOVERY} from './booking.js';
import {authenticateAppointment} from './booking-auth.js';
import {dispatchBooking,ga4Sender} from './booking-measurement.js';
// Composed private adapter for a separately approved binding on the EXISTING
// receipt Worker. No new Worker, route, secret, subscription or schedule created.
export function createBookingService({db,fetch,token,analyticsSecret,clock=Date.now,policy={},resolveContext=async()=>null,consentCheck=async()=>false}){
 const ledger=new BookingLedger(db,{clock}),cache=new Map();
 const assertEnabled=()=>ensure(policy.enabled===true&&policy.providerVerified===true&&policy.sourceAllowlist?.length===1&&policy.sourceAllowlist[0]===DISCOVERY.calendar,'BOOKING_SERVICE_ON_HOLD');
 const reader=new AppointmentReader({fetch,token:token||'',verified:policy.providerVerified===true,version:policy.apiVersion});
 return Object.freeze({
  async admit(ip){assertEnabled();return ledger.admit(ip);},
  async acceptAuthenticated(raw,{signature,kid}){
   assertEnabled();const proof=await authenticateAppointment(raw,new Headers({'x-ghl-signature':signature||'','x-ghl-signature-kid':kid||''}),{fetch,now:clock(),cache});
   const e=proof.event;ensure(e.locationId===DISCOVERY.location&&e.appointment?.calendarId===DISCOVERY.calendar,'WRONG_BOOKING_TARGET');
   const a=await reader.get(e.appointment.id);ensure(a.id===e.appointment.id&&a.contactId===e.appointment.contactId,'READBACK_IDENTITY_CONFLICT');
   // Resolver is an internal, independently verified provider-carriage adapter,
   // never a browser flag, timing match, contact-wide field or callback query.
   const binding=await resolveContext(a);
   let ref=null;if(policy.correlationVerified===true&&binding?.verified===true){const bound=await ledger.bindContext(binding.ref,{lifecycle:a.id,contact:a.contactId,transportEvidence:true});if(bound)ref=binding.ref;}
   await ledger.record(e,a,{verified:true,digest:proof.digest,contextRef:ref});return {accepted:true};
  },
  async dispatch(lifecycle){assertEnabled();return dispatchBooking({ledger,lifecycle,reader,enabled:policy.measurementEnabled===true,consentCheck,sender:ga4Sender({fetch,secret:analyticsSecret,enabled:policy.measurementEnabled===true,mode:policy.measurementMode||'validate',collectApproved:policy.collectionApproved===true})});}
 });
}
