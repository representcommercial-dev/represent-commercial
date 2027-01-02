// Offline-only adapter. No default resolver, mailbox, network or live Worker binding.
import {Buffer} from 'node:buffer';
import {dkimVerify} from 'mailauth/lib/dkim/verify';
import {arc} from 'mailauth/lib/arc';
import {ensure,IntakeError} from '../intake.js';
import {validateArcMimeRoot} from './mime.js';
import {shaBytes,ReceiptRejected} from './receipt-bridge.js';
export function createGoogleArcAuthenticator({resolveTxt,mailbox,clock=Date.now,lookupTimeoutMs=1000}) {
 ensure(typeof resolveTxt==='function'&&mailbox&&lookupTimeoutMs>0&&lookupTimeoutMs<=5000,'ARC_CONFIG');
 const proofs=new WeakMap();
 const binding=async(raw,mail)=>JSON.stringify([await shaBytes(raw),mail.mailbox,mail.messageId,mail.receivedAt]);
 return Object.freeze({
  async attest(raw,mail){
   ensure(raw instanceof Uint8Array&&raw.length<=131072&&mail.mailbox===mailbox&&typeof mail.messageId==='string'&&Number.isSafeInteger(mail.receivedAt)&&mail.receivedAt<=clock(),'ARC_RECEIVER');
   raw=Uint8Array.from(raw); // Stable verification/parsing snapshot across awaits.
   let lookups=0,infrastructure=false;
   const resolver=async(name,type)=>{
    ensure(type==='TXT'&&/^[a-z0-9_-]{1,63}\._domainkey\.google\.com$/i.test(name)&&++lookups<=4,'ARC_DNS_SCOPE');
    let timer;try{return await Promise.race([Promise.resolve().then(()=>resolveTxt(name,type)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('TIMEOUT')),lookupTimeoutMs);})]);}catch{infrastructure=true;throw Error('ARC_LOOKUP_UNAVAILABLE');}finally{clearTimeout(timer);}
   };
   const v=await dkimVerify(Buffer.from(raw),{resolver,minBitLength:2048,strict:true,arcOnly:true,curTime:new Date(mail.receivedAt)});
   if(infrastructure)throw Error('ARC_INFRASTRUCTURE_UNCONFIRMED');
   const chain=v.arc?.chain;
   if(!Array.isArray(chain)||chain.length!==1)throw new ReceiptRejected('ARC_PROFILE');
   const seal=chain[0]['arc-seal']?.parsed,ams=chain[0]['arc-message-signature']?.parsed;
   for(const part of [seal,ams])if(part?.d?.value!=='google.com'||part?.a?.value!=='rsa-sha256'||part?.i?.value!==1)throw new ReceiptRejected('ARC_PROFILE');
   if(seal.cv?.value!=='none')throw new ReceiptRejected('ARC_PROFILE');
   // The verified AS covers this ARC set, including the AMS and its AAR.
   // Require fresh AS time; an absent optional AMS t= is not an authentication failure.
   const signedAt=Number(seal.t?.value),fresh=t=>Number.isSafeInteger(t)&&t>=0&&t*1000<=mail.receivedAt+30000&&mail.receivedAt-t*1000<=3600000;
   if(!fresh(signedAt)||(ams.t!==undefined&&!fresh(Number(ams.t.value))))throw new ReceiptRejected('ARC_TIME');
   if(ams.x!==undefined&&(!Number.isSafeInteger(Number(ams.x.value))||Number(ams.x.value)*1000<mail.receivedAt))throw new ReceiptRejected('ARC_TIME');
   const result=await arc(v.arc,{resolver,minBitLength:2048,strict:true});
   if(infrastructure)throw Error('ARC_INFRASTRUCTURE_UNCONFIRMED');
   const sig=result.signature,a=result.authenticationResults;
   const signed=(sig?.signingHeaders?.keys||'').toLowerCase().split(':').map(s=>s.trim());
   if(result.status.result!=='pass'||result.i!==1||sig?.status?.result!=='pass'||sig.modulusLength<2048||sig.canonBodyLengthLimited||!['from','to','mime-version'].every(n=>signed.includes(n)))throw new ReceiptRejected('ARC_AUTHENTICATION');
   if(a?.mta!=='mx.google.com'||a.dmarc?.result!=='pass'||a.dmarc.header?.from!=='web3forms.com'||!a.dkim?.some(d=>d.result==='pass'&&d.header?.i==='@web3forms.com'))throw new ReceiptRejected('ARC_PROVIDER_ALIGNMENT');
   let mimeProfile;try{mimeProfile=validateArcMimeRoot(raw,signed);}catch(e){if(e instanceof IntakeError)throw new ReceiptRejected('ARC_MIME_PROFILE');throw e;}
   const evidence=Object.freeze({});proofs.set(evidence,{binding:await binding(raw,mail),signedAt,mimeProfile});return evidence;
  },
  async verify(raw,mail,evidence){const p=proofs.get(evidence);ensure(p&&p.binding===await binding(raw,mail),'PRIVATE_ARC_PROOF_REQUIRED');return {method:'google-arc',signedAt:p.signedAt,mimeProfile:p.mimeProfile};}
 });
}
export {createArcReceiptBridge as createGoogleArcReceiptBridge} from './receipt-bridge.js';
