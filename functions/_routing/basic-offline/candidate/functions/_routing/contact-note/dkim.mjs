import {Buffer} from 'node:buffer';
// OFFLINE ONLY. Constrained DKIM verifier; DNS and mailbox facts must be supplied.
// No network, mailbox client, SPF/ARC evaluator, DMARC-policy lookup or dispatcher.
import {createHash, createPublicKey, verify, timingSafeEqual} from 'node:crypto';
export class AuthenticationHold extends Error {
  constructor(code) { super(code); this.code = code; }
}
const need = (v,c) => { if (!v) throw new AuthenticationHold(c); };
const hash = b => createHash('sha256').update(b).digest();
const bytes = s => Buffer.from(s,'latin1');
const domain = s => typeof s==='string' && s.length<=253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s);
const critical = ['from','to','date','subject','message-id','mime-version','content-type','content-transfer-encoding','content-disposition'];
const required = ['from','to','date','subject','message-id'];
function base64(s,code) {
  const flat=s.replace(/[ \t\r\n]/g,'');
  need(flat.length>0 && /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(flat),code);
  const b=Buffer.from(flat,'base64'); need(b.toString('base64')===flat,code); return b;
}
function tags(value) {
  const out=Object.create(null);
  for (const part of value.split(';')) {
    if (!part.trim()) continue;
    const m=/^[ \t\r\n]*([a-z][a-z0-9_]*)[ \t]*=([\s\S]*)$/i.exec(part);
    need(m && !Object.hasOwn(out,m[1]),'TAG_SYNTAX_OR_DUPLICATE');
    // Tag names are case sensitive under DKIM's ABNF.
    out[m[1]]=m[2].replace(/\r\n[ \t]+/g,' ').trim();
  }
  return out;
}
export function canonicalHeader(raw,mode) {
  need(['simple','relaxed'].includes(mode),'CANONICALIZATION');
  if(mode==='simple') return bytes(raw+'\r\n');
  const colon=raw.indexOf(':'); need(colon>0,'HEADER_SYNTAX');
  const name=raw.slice(0,colon).trim().toLowerCase();
  const value=raw.slice(colon+1).replace(/\r\n[ \t]+/g,' ').replace(/[ \t]+/g,' ').trim();
  return bytes(name+':'+value+'\r\n');
}
export function canonicalBody(body,mode) {
  need(Buffer.isBuffer(body) && ['simple','relaxed'].includes(mode),'CANONICALIZATION');
  let s=body.toString('latin1');
  if(mode==='relaxed') s=s.split('\r\n').map(l=>l.replace(/[ \t]+/g,' ').replace(/[ \t]+$/,'')).join('\r\n');
  s=s.replace(/(?:\r\n)*$/,'');
  return bytes(s ? s+'\r\n' : mode==='simple'?'\r\n':'');
}
function message(raw) {
  need(Buffer.isBuffer(raw) && raw.length<=131072,'MESSAGE_SIZE');
  const s=raw.toString('latin1'); need(!/\r(?!\n)|(?<!\r)\n/.test(s),'LINE_ENDINGS');
  const end=s.indexOf('\r\n\r\n'); need(end>0 && end<=16384,'HEADER_SIZE');
  const lines=s.slice(0,end).split('\r\n'), hs=[];
  need(lines.length<=200,'HEADER_COUNT');
  for(const line of lines) {
    need(line.length<=998 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\xff]/.test(line),'HEADER_BYTES');
    if(/^[ \t]/.test(line)) { need(hs.length,'HEADER_FOLD'); hs.at(-1).raw+='\r\n'+line; }
    else { const m=/^([A-Za-z0-9!#$%&'*+.^_`|~-]+):/.exec(line); need(m,'HEADER_SYNTAX'); hs.push({name:m[1].toLowerCase(),raw:line}); }
  }
  for(const name of critical) need(hs.filter(h=>h.name===name).length<=1,'DUPLICATE_CRITICAL_HEADER');
  for(const name of required) need(hs.some(h=>h.name===name),'MISSING_CRITICAL_HEADER');
  return {hs,body:bytes(s.slice(end+4))};
}
function headerValue(h) { return h.raw.slice(h.raw.indexOf(':')+1).replace(/\r\n[ \t]+/g,' ').trim(); }
function address(s) {
  // Deliberately excludes comments, groups, lists and encoded address syntax.
  const m=/^(?:[A-Za-z0-9 .'_-]+[ \t]+)?<([^<>\s]+@[^<>\s]+)>$/.exec(s);
  const a=m?m[1]:s; need(/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/i.test(a),'ADDRESS_SUBSET'); return a.toLowerCase();
}
function emptyB(raw) {
  const colon=raw.indexOf(':'); const value=raw.slice(colon+1);
  const parts=value.split(';'); let count=0;
  const result=parts.map(p=>{
    const m=/^([ \t\r\n]*b[ \t]*=)[\s\S]*$/.exec(p);
    if(!m)return p; count++; return m[1];
  }).join(';');
  need(count===1,'SIGNATURE_B_TAG'); return raw.slice(0,colon+1)+result;
}
function integer(s,code) { need(/^\d{1,12}$/.test(s||''),code); const n=Number(s); need(Number.isSafeInteger(n),code); return n; }
async function keyFor(t,resolveTxt,policy) {
  let records,timer;
  try { records=await Promise.race([
    Promise.resolve().then(()=>resolveTxt(t.s+'._domainkey.'+t.d)),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(new AuthenticationHold('KEY_LOOKUP_TIMEOUT')),policy.lookupTimeoutMs);})
  ]); } catch(e) { if(e instanceof AuthenticationHold)throw e; throw new AuthenticationHold('KEY_LOOKUP_FAILED'); }
  finally { clearTimeout(timer); }
  // Node resolveTxt shape: array of TXT records; each record is an array of chunks.
  need(Array.isArray(records) && records.length===1 && Array.isArray(records[0]) && records[0].length>0 && records[0].every(x=>typeof x==='string'),'KEY_RECORD_AMBIGUOUS');
  const record=records[0].join(''); need(record.length<=8192,'KEY_RECORD_SIZE'); const k=tags(record);
  need(!k.v || (k.v==='DKIM1' && /^\s*v=DKIM1(?:\s*;|$)/.test(record)),'KEY_VERSION');
  need(k.p!==undefined && k.p!=='','KEY_REVOKED');
  const type=k.k||'rsa'; need(type===(t.a==='rsa-sha256'?'rsa':'ed25519'),'KEY_ALGORITHM');
  need(!k.h || k.h.split(':').map(x=>x.trim()).includes('sha256'),'KEY_HASH_RESTRICTION');
  need(!k.s || k.s.split(':').map(x=>x.trim()).some(x=>x==='email'||x==='*'),'KEY_SERVICE');
  const flags=(k.t||'').split(':').map(x=>x.trim()); need(!flags.includes('y'),'KEY_TEST_MODE');
  if(flags.includes('s')) need(!t.i || t.i.slice(t.i.lastIndexOf('@')+1).toLowerCase()===t.d,'KEY_IDENTITY_RESTRICTION');
  const p=base64(k.p,'KEY_BASE64'); let key;
  try {
    if(type==='ed25519') { need(p.length===32,'ED25519_KEY_SIZE'); key=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),p]),format:'der',type:'spki'}); }
    else key=createPublicKey({key:p,format:'der',type:'spki'});
  } catch(e) { if(e instanceof AuthenticationHold)throw e; throw new AuthenticationHold('KEY_FORMAT'); }
  need(key.asymmetricKeyType===type,'KEY_TYPE');
  const bits=type==='rsa'?key.asymmetricKeyDetails.modulusLength:256;
  need(type!=='rsa'||(bits>=policy.minRsaBits && bits<=4096),'RSA_KEY_SIZE');
  return {key,bits};
}
async function signature(sig,m,resolveTxt,policy,now) {
  const t=tags(headerValue(sig));
  for(const n of ['v','a','b','bh','d','h','s']) need(t[n]!==undefined,'SIGNATURE_REQUIRED_TAG');
  need(t.v==='1' && /^\s*v\s*=\s*1\s*;/.test(sig.raw.slice(sig.raw.indexOf(':')+1)),'SIGNATURE_VERSION');
  need(['rsa-sha256','ed25519-sha256'].includes(t.a),'SIGNATURE_ALGORITHM');
  need(domain(t.d) && t.d.toLowerCase()===policy.signingDomain,'SIGNING_DOMAIN'); t.d=t.d.toLowerCase();
  need(/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(t.s) && t.s.length<=128,'SELECTOR');
  need(!Object.hasOwn(t,'l'),'PARTIAL_BODY_FORBIDDEN'); need(!t.q || t.q==='dns/txt','QUERY_METHOD');
  if(t.i) { const id=t.i.slice(t.i.lastIndexOf('@')+1).toLowerCase(); need(t.i.includes('@') && domain(id) && (id===t.d||id.endsWith('.'+t.d)),'SIGNING_IDENTITY'); }
  const modes=(t.c||'simple/simple').split('/'); if(modes.length===1)modes.push('simple');
  need(modes.length===2 && modes.every(x=>['simple','relaxed'].includes(x)),'CANONICALIZATION');
  // Timestamp required by this intake profile, stricter than base DKIM.
  const signedAt=integer(t.t,'SIGNATURE_TIME');
  need(signedAt<=now+policy.futureSkewSeconds,'SIGNATURE_FUTURE');
  need(now-signedAt<=policy.maxAgeSeconds,'SIGNATURE_STALE');
  if(t.x!==undefined) { const expiry=integer(t.x,'SIGNATURE_EXPIRY'); need(expiry>signedAt && now<expiry,'SIGNATURE_EXPIRED'); }
  const names=t.h.split(':').map(n=>n.trim().toLowerCase());
  need(names.length<=64 && names.every(n=>/^[a-z0-9!#$%&'*+.^_`|~-]+$/.test(n)),'SIGNED_HEADER_LIST');
  for(const n of critical) if(m.hs.some(h=>h.name===n)) need(names.includes(n),'UNSIGNED_CRITICAL_HEADER');
  const bh=base64(t.bh,'BODY_HASH_BASE64'), actual=hash(canonicalBody(m.body,modes[1]));
  need(bh.length===32 && timingSafeEqual(bh,actual),'BODY_HASH_MISMATCH');
  const selected=[], used=new Set([sig]);
  for(const name of names) {
    const h=m.hs.findLast(h=>h.name===name&&!used.has(h));
    if(h) { used.add(h); selected.push(canonicalHeader(h.raw,modes[0])); }
  }
  const own=canonicalHeader(emptyB(sig.raw),modes[0]);
  const input=Buffer.concat([...selected,own.subarray(0,-2)]);
  const signatureBytes=base64(t.b,'SIGNATURE_BASE64'); const {key,bits}=await keyFor(t,resolveTxt,policy);
  let valid=false;
  try { valid=t.a==='rsa-sha256'?verify('RSA-SHA256',input,key,signatureBytes):verify(null,hash(input),key,signatureBytes); } catch {}
  need(valid,'SIGNATURE_INVALID');
  return {algorithm:t.a,selector:t.s,signingDomain:t.d,keyBits:bits,canonicalization:modes.join('/'),signedHeaders:names,signedAt};
}
export function createOfflineDkimVerifier({resolveTxt,policy}={}) {
  need(typeof resolveTxt==='function' && policy && domain(policy.signingDomain),'EXPLICIT_OFFLINE_POLICY');
  need([1024,2048,3072,4096].includes(policy.minRsaBits) && Number.isSafeInteger(policy.maxAgeSeconds) && policy.maxAgeSeconds>0 && Number.isSafeInteger(policy.futureSkewSeconds) && policy.futureSkewSeconds>=0 && Number.isSafeInteger(policy.lookupTimeoutMs) && policy.lookupTimeoutMs>=10 && policy.lookupTimeoutMs<=5000,'EXPLICIT_OFFLINE_POLICY');
  need(typeof policy.sender==='string'&&typeof policy.recipient==='string','EXPLICIT_OFFLINE_POLICY');
  policy=Object.freeze({...policy,signingDomain:policy.signingDomain.toLowerCase()});
  need(policy.sender.toLowerCase().endsWith('@'+policy.signingDomain),'EXACT_FROM_ALIGNMENT');
  return Object.freeze({async verify(raw,{nowSeconds}={}) {
    need(Number.isSafeInteger(nowSeconds)&&nowSeconds>=0,'VERIFICATION_TIME_REQUIRED');
    raw=Buffer.isBuffer(raw)?Buffer.from(raw):raw; const m=message(raw);
    const get=n=>headerValue(m.hs.find(h=>h.name===n));
    need(address(get('from'))===policy.sender.toLowerCase() && address(get('to'))===policy.recipient.toLowerCase(),'SENDER_RECIPIENT');
    const sigs=m.hs.filter(h=>h.name==='dkim-signature'); need(sigs.length>0&&sigs.length<=5,'SIGNATURE_COUNT');
    const failures=[];
    for(const sig of sigs) {
      try { const evidence=await signature(sig,m,resolveTxt,policy,nowSeconds);
        return Object.freeze({method:'direct-dkim',dkim:'pass',exactFromAlignment:true,rawSha256:hash(raw).toString('hex'),...evidence});
      } catch(e) { if(!(e instanceof AuthenticationHold))throw new AuthenticationHold('VERIFICATION_ERROR'); failures.push(e.code); }
    }
    // Bounded codes only: never expose email bodies, addresses, tokens or key material.
    const e=new AuthenticationHold('NO_VALID_ALIGNED_SIGNATURE'); e.reasons=[...new Set(failures)]; throw e;
  }});
}
