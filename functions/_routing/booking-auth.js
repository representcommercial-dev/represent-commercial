// Standard provider signature verification only. No webhook is registered here.
import {verify} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {ensure,sha} from './intake.js';
import {strictJson} from './contact-note/strict-json.js';
export async function authenticateAppointment(raw,headers,{fetch,now=Date.now(),maxAge=300000,cache=new Map()}={}){
 ensure(raw instanceof Uint8Array&&raw.length>0&&raw.length<=65536,'WEBHOOK_SIZE');
 const signature=headers.get('x-ghl-signature'),kid=headers.get('x-ghl-signature-kid');
 ensure(typeof signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(signature)&&/^[A-Za-z0-9_-]{16}$/.test(kid||''),'WEBHOOK_SIGNATURE_REQUIRED');
 let key=cache.get(kid);
 if(!key){
  ensure(typeof fetch==='function','WEBHOOK_KEY_LOOKUP_REQUIRED');
  const r=await fetch('https://services.leadconnectorhq.com/marketplace/webhook/verification-key/'+kid,{redirect:'error',signal:AbortSignal.timeout(10000)});
  ensure(r.ok,'WEBHOOK_KEY_UNAVAILABLE');
  const p=await r.json();ensure(p?.algorithm==='Ed25519'&&typeof p.publicKey==='string'&&p.publicKey.length<1000,'WEBHOOK_KEY_SCHEMA');key=p.publicKey;
  // Bounded cache prevents attacker-selected IDs from growing memory indefinitely.
  if(cache.size>=8)cache.delete(cache.keys().next().value);cache.set(kid,key);
 }
 let ok=false;try{ok=verify(null,raw,key,Buffer.from(signature,'base64'));}catch{}
 ensure(ok,'WEBHOOK_SIGNATURE_INVALID');
 const event=strictJson(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 ensure(['AppointmentCreate','AppointmentUpdate','AppointmentDelete'].includes(event?.type),'EVENT_UNSUPPORTED');
 // Provider examples omit a top-level timestamp. Require the signed appointment
 // version timestamp; missing/late versions need separate read-only reconciliation.
 const at=Date.parse(event.appointment?.dateUpdated||event.appointment?.dateAdded);
 ensure(Number.isSafeInteger(at)&&at<=now+60000&&now-at<=maxAge,'WEBHOOK_FRESHNESS_UNVERIFIED');
 return {event,digest:await sha(Buffer.from(raw).toString('base64')),verified:true};
}
