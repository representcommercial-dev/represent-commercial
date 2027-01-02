import {Buffer} from 'node:buffer';
import {ensure,canonical,normalize,sha,IntakeError} from '../intake.js';
import {payloadDigest} from './journal.js';
import {extractReceiptFields} from './mime.js';
import {strictJson} from './strict-json.js';
import {createOfflineDkimVerifier} from './dkim.mjs';
const bytes=s=>new TextEncoder().encode(s);
function tokenJson(body){let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(body,'base64url'));}catch{throw new IntakeError('CONTEXT_ENCODING');}return strictJson(text);}
export class ReceiptRejected extends Error {constructor(code){super(code);this.code=code;}}
// Trusted context storage. The separate handler factory remains disabled/unwired.
export class ReceiptContexts {
  constructor({db,key,epoch,validityMs,clock=Date.now}){ensure(db&&key instanceof Uint8Array&&key.byteLength>=32&&epoch&&Number.isSafeInteger(validityMs)&&validityMs>0&&validityMs<=86400000,'CONTEXT_CONFIG');Object.assign(this,{db,key:crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']),epoch,validityMs,clock});}
  async issue(envelope){
    const p=normalize(envelope),digest=await payloadDigest(p),issued=this.clock(),expires=issued+this.validityMs;
    const body=Buffer.from(canonical({id:p.id,digest,epoch:this.epoch,issued,expires,nonce:crypto.randomUUID()})).toString('base64url');
    const signature=Buffer.from(await crypto.subtle.sign('HMAC',await this.key,bytes(body))).toString('base64url'),token=body+'.'+signature;
    await this.db.prepare('INSERT INTO cn_contexts VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(p.id,digest,this.epoch,issued,expires,await sha(token),body).run();
    const row=await this.db.prepare('SELECT * FROM cn_contexts WHERE submission=?').bind(p.id).first();ensure(row.digest===digest&&row.epoch===this.epoch,'CONTEXT_ALREADY_ISSUED');ensure(this.clock()<=row.expires,'CONTEXT_EXPIRED');
    const saved=row.token_body+'.'+Buffer.from(await crypto.subtle.sign('HMAC',await this.key,bytes(row.token_body))).toString('base64url');ensure(await sha(saved)===row.token_hash,'CONTEXT_KEY_CHANGED');return saved;
  }
  async verify(token,envelope,receivedAt){
    ensure(typeof token==='string'&&token.length<=4096&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token),'CONTEXT_FORMAT');
    const [body,signature]=token.split('.'),sig=Buffer.from(signature,'base64url');ensure(sig.length===32&&sig.toString('base64url')===signature&&Buffer.from(body,'base64url').toString('base64url')===body,'CONTEXT_FORMAT');ensure(await crypto.subtle.verify('HMAC',await this.key,sig,bytes(body)),'CONTEXT_INVALID');
    const c=tokenJson(body),p=normalize(envelope),digest=await payloadDigest(p);
    const row=await this.db.prepare('SELECT * FROM cn_contexts WHERE submission=?').bind(p.id).first();
    ensure(row&&c.id===p.id&&c.epoch===this.epoch&&c.digest===digest&&row.digest===digest&&row.epoch===this.epoch&&row.token_hash===await sha(token),'CONTEXT_BINDING');
    ensure([c.issued,c.expires,receivedAt].every(Number.isSafeInteger)&&c.issued===row.issued&&c.expires===row.expires&&receivedAt>=c.issued&&receivedAt<=c.expires&&receivedAt<=this.clock(),'CONTEXT_TIME');return{digest,submissionId:p.id,source:p.source};
  }
}
// Reuses prior bounded functional verifier unchanged. Resolver/policy are explicit; no live DNS default.
export function createDkimAttestor({resolveTxt,policies,nowSeconds}){
  ensure(Array.isArray(policies)&&policies.length===2&&typeof nowSeconds==='function','RECEIPT_AUTH_CONFIG');
  const verifiers=policies.map(policy=>createOfflineDkimVerifier({resolveTxt,policy}));
  return async raw=>{for(const verifier of verifiers){try{return await verifier.verify(Buffer.from(raw),{nowSeconds:nowSeconds()});}catch(e){if(!e.code)throw e;if([e.code,...(e.reasons||[])].some(c=>['KEY_LOOKUP_FAILED','KEY_LOOKUP_TIMEOUT'].includes(c)))throw Error('AUTH_INFRASTRUCTURE_UNCONFIRMED');}}throw new ReceiptRejected('AUTHENTICATION_REJECTED');};
}
export function createReceiptBridge(config){return receiptBridge({...config,validateAuth:auth=>auth?.method==='direct-dkim'&&auth.dkim==='pass'&&auth.exactFromAlignment===true&&auth.signingDomain==='web3forms.com'});}
export function createArcReceiptBridge({authenticator,...config}){
 ensure(typeof authenticator?.attest==='function'&&typeof authenticator?.verify==='function','ARC_CONFIG');
 return receiptBridge({...config,validateAuth:auth=>auth?.method==='google-arc',authenticateOriginal:async(raw,mail)=>{
  const evidence=await authenticator.attest(raw,mail),auth=await authenticator.verify(raw,mail,evidence);
  return {...auth,rawSha256:await shaBytes(raw)};
 }});
}
function receiptBridge({authenticateOriginal,validateAuth,contexts,mailbox,recipients,clock=Date.now}){
  ensure(typeof authenticateOriginal==='function'&&contexts&&mailbox&&Array.isArray(recipients),'RECEIPT_AUTH_CONFIG');
  const proofs=new WeakMap();
  return Object.freeze({
    async decode(mail){
      ensure(mail.mailbox===mailbox&&typeof mail.messageId==='string'&&Number.isSafeInteger(mail.receivedAt),'RECEIVER_METADATA');
      ensure(mail.raw instanceof Uint8Array,'RAW_MESSAGE_SIZE');if(mail.raw.byteLength>131072)throw new ReceiptRejected('RECEIPT_RAW_TOO_LARGE');
      // Transport/verifier infrastructure failures throw and retain the checkpoint, not quarantine.
      const auth=await authenticateOriginal(mail.raw,mail),rawSha256=await shaBytes(mail.raw);
      try{
        ensure(validateAuth(auth)&&auth.rawSha256===rawSha256,'RECEIPT_AUTHENTICATION');
        ensure(Number.isSafeInteger(auth.signedAt)&&auth.signedAt*1000<=mail.receivedAt+30000,'RECEIPT_SIGNATURE_TIME');
        const parsed=extractReceiptFields(mail.raw);
        ensure(parsed.from==='notify@web3forms.com'&&recipients.includes(parsed.to),'RECEIPT_RECIPIENT');
        ensure(!mail.labels?.some(x=>['SPAM','TRASH'].includes(x)),'RECEIPT_SPAM_OR_TRASH');
        const e=strictJson(parsed.fields.rc_routing_envelope),p=normalize(e);
        ensure(parsed.fields.website_submission_id===p.id&&parsed.fields.email.toLowerCase()===p.fields.email.toLowerCase(),'RECEIPT_MIRROR_MISMATCH');
        const context=await contexts.verify(parsed.fields.rc_routing_context,e,mail.receivedAt),proof={verified:true,accepted:true,submissionId:p.id,source:p.source,payloadHash:context.digest,acceptedAt:mail.receivedAt,receiptId:mail.messageId,recipient:parsed.to};
        const evidence=Object.freeze({});proofs.set(evidence,{proof,digest:await payloadDigest(p)});
        return {messageId:mail.messageId,messageDigest:rawSha256,envelope:e,evidence};
      }catch(e){if(e instanceof ReceiptRejected)throw e;if(!(e instanceof IntakeError))throw e;throw new ReceiptRejected(e.message==='RECEIPT_SPAM_OR_TRASH'?e.message:'RECEIPT_CONTENT_OR_CONTEXT_REJECTED');}
    },
    async verifyReceipt({envelope,evidence}){const r=proofs.get(evidence);ensure(r&&r.digest===await payloadDigest(normalize(envelope)),'PRIVATE_RECEIPT_PROOF_REQUIRED');return structuredClone(r.proof);}
  });
}
export async function shaBytes(raw){return Buffer.from(await crypto.subtle.digest('SHA-256',raw)).toString('hex');}
