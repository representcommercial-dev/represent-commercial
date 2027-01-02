// Disabled-by-default candidate. No provider credentials or writes in browser code.
import {registry} from './registry.js';
import {isDiagnostic} from './attribution.js';
export class IntakeError extends Error { constructor(code,status=422){super(code);this.status=status;} }
export const ensure=(v,c,s)=>{if(!v)throw new IntakeError(c,s);};
export const canonical=v=>JSON.stringify(v&&typeof v==='object'?Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):Object.fromEntries(Object.keys(v).sort().map(k=>[k,JSON.parse(canonical(v[k]))])):v);
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const attr=new Set(['gclid','utm_source','utm_medium','utm_campaign','utm_adgroup','utm_ad_group','utm_term','utm_content','landing_page','referrer']);
const meta=['name','replyto','access_key','subject','from_name','redirect','botcheck','website_submission_id','submission_id','submission_timestamp','submission_page','source_form','form_stream','cta_clicked','rc_test','original_referrer_host','original_source_classification','service_line','enquiry_service','opportunity_type'];
export function qa(p,query=''){
 if(isDiagnostic({query,fields:p}))return true;
 const q=new URLSearchParams(query),normal=v=>String(v||'').trim().toLowerCase().replace(/[ _-]+/g,' ');
 const email=String(p.email||'').toLowerCase(),local=email.split('@')[0],phone=String(p.phone||p.referrer_phone||'').replace(/\D/g,'');
 return p.rc_test==='1'||q.getAll('rc_test').includes('1')||[...q.getAll('utm_source'),p.utm_source].some(v=>normal(v)==='qa')||[...q.getAll('utm_medium'),p.utm_medium].some(v=>normal(v)==='tracking test')||/^nick(?:\+[^@]+)?@represent\.au$|^nick\.otoole(?:\+[^@]+)?@gmail\.com$|@example\.(com|net|org)$|@[^@]+\.invalid$/.test(email)||/(?:^|[._+\-])(?:qa|test|testing|websiteqa|website[ _-]*test|measurementtest|trackingtest|formtest|qatest|testenquiry|testsubmission)\d*(?:$|[._+\-])/.test(local)||normal(p.name||[p.first_name,p.last_name].filter(Boolean).join(' '))==='rc tracking check'||/\b(?:website[ _-]*qa|live[ _-]*test|test[ _-]*enquiry)\b/i.test(p.name||p.first_name||'')||['0401825999','61401825999','401825999'].includes(phone);
}
export function normalize(input){
 ensure(input&&typeof input==='object'&&!Array.isArray(input),'INVALID_ENVELOPE');
 ensure(Object.keys(input).every(k=>['id','source','fields','firstTouch','query','emailEvidence'].includes(k)),'UNSUPPORTED_ENVELOPE');
 ensure(/^[A-Za-z0-9._-]{8,128}$/.test(input.id||''),'INVALID_ID');
 const rule=registry[input.source];ensure(rule,'UNKNOWN_SOURCE');
 const p=input.fields;ensure(p&&typeof p==='object'&&!Array.isArray(p),'INVALID_FIELDS');
 const allowed=new Set([...rule.fields,...meta,...attr]);
 ensure(Object.keys(p).length<=100&&Object.keys(p).every(k=>allowed.has(k)&&!['__proto__','constructor','prototype'].includes(k)),'UNSUPPORTED_FIELD');
 for(const [k,v] of Object.entries(p))ensure(typeof v==='string'&&v.length<=12000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v),'FIELD_LENGTH_OR_TYPE');
 ensure(!p.botcheck,'HONEYPOT');
 ensure(!p.form_stream||p.form_stream===rule.stream,'STREAM_MISMATCH');
 ensure(!p.source_form||p.source_form===input.source,'SOURCE_MISMATCH');
 ensure(!p.submission_page||p.submission_page===rule.page,'PAGE_MISMATCH');
 ensure(!p.website_submission_id||p.website_submission_id===input.id,'ID_MISMATCH');
 ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email||''),'EMAIL_REQUIRED');
 const cleaned={};for(const [k,v] of Object.entries(p))if(!['access_key','subject','from_name','redirect','replyto','botcheck','service_line','opportunity_type'].includes(k))cleaned[k]=v.trim();
 cleaned.email=cleaned.email.toLowerCase();
 for(const c of rule.controls){if((c.required===null||c.required===true||c.required==='')&&c.type!=='hidden'&&c.type!=='checkbox')ensure(typeof p[c.name]==='string'&&p[c.name].trim(),'REQUIRED_FIELD');if(c.maxlength&&p[c.name])ensure(p[c.name].length<=Number(c.maxlength),'FIELD_TOO_LONG');}
 if(p.phone)ensure(/^\+?[\d ()-]{8,30}$/.test(p.phone),'INVALID_PHONE');
 const firstTouch={};ensure(!input.firstTouch||typeof input.firstTouch==='object'&&!Array.isArray(input.firstTouch),'INVALID_ATTRIBUTION');
 for(const [k,v] of Object.entries(input.firstTouch||{})){
  ensure(attr.has(k)&&typeof v==='string'&&v.length<=500&&!/[\x00-\x1f]/.test(v),'INVALID_ATTRIBUTION');
  if(k==='landing_page'){ensure(v.startsWith('/')&&!v.startsWith('//')&&!/[?#\\]/.test(v),'INVALID_LANDING');firstTouch[k]=v;}
  else if(k==='referrer'){const u=new URL(v);ensure(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password,'INVALID_REFERRER');firstTouch[k]=u.origin;}
  else firstTouch[k]=v;
 }
 const choice=p.enquiry_type||p.service||'';
 const choices={renew:'tenant',relocate:'tenant',negotiate:'tenant','make-good':'tenant',expand:'tenant',strategy:'review',buy:'buyer',acquisition:'buyer',management:'owner',compare:'review',unsure:'review',other:'review'};
 let route=rule.route;
 if(['contact','calculator'].includes(rule.family)||rule.form==='tq-form')route=choices[choice]||'review';
 if(rule.form==='tq-form'&&choice==='strategy')route='tenant';
 if(['referral','agreement'].includes(rule.family))route='review';
 const subtypes={renew:'Renewal / Renegotiation',relocate:'Relocation',negotiate:'Lease negotiation','make-good':'Make-good',expand:'Expansion / Contraction',strategy:'Initial premises strategy',buy:'Owner-Occupier Acquisition',acquisition:'Investor Acquisition',management:'Property Management / Leasing assessment'};
 return {id:input.id,source:input.source,fields:cleaned,firstTouch,route,subtype:subtypes[choice]||rule.family,qa:qa(p,input.query),family:rule.family,emailEvidence:input.emailEvidence==='client_reported'?'client_reported':'unverified'};
}
export class Ledger {
 constructor(db){ensure(db,'STORAGE_UNCONFIGURED',503);this.db=db.withSession?db.withSession('first-primary'):db;}
 stmt(sql,...args){return this.db.prepare(sql).bind(...args);}
 async accept(p,now=Date.now()){
  const hash=await sha(canonical({source:p.source,fields:p.fields,firstTouch:p.firstTouch,route:p.route,subtype:p.subtype,qa:p.qa}));
  const token=crypto.randomUUID()+crypto.randomUUID();
  const state=p.qa?'ignored':'pending';
  // INSERT..SELECT binds action creation to the receipt's original digest; every statement is one D1 batch transaction.
  await this.db.batch([
   this.stmt('INSERT INTO receipts(id,token,hash,source,payload,qa,received_at,email_evidence) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',p.id,token,hash,p.source,canonical(p),Number(p.qa),now,p.emailEvidence),
   ...['notification','contact','note','opportunity','task','booking','last_touch'].map(dest=>this.stmt("INSERT INTO actions(receipt,destination,state) SELECT id,?,? FROM receipts WHERE id=? AND hash=? ON CONFLICT DO NOTHING",dest,p.qa?'ignored':['task','booking','last_touch'].includes(dest)?'not_applicable':dest==='opportunity'?'requires_review':dest==='notification'?'requires_review':state,p.id,hash))
  ]);
  const row=await this.stmt('SELECT token,hash FROM receipts WHERE id=?',p.id).first();ensure(row?.hash===hash,'SUBMISSION_CONFLICT',409);
  return {ok:true,success:true,receipt:row.token,state:p.qa?'ignored':'accepted'};
 }
 async status(token){const r=await this.stmt('SELECT id,qa FROM receipts WHERE token=?',token).first();return r?{ok:true,state:r.qa?'ignored':'accepted'}:null;}
 async claim(id,dest,{now=Date.now(),ttl=60000,owner=crypto.randomUUID()}={}){
  // A timed-out write is unknown, never a fresh pending write.
  await this.stmt("UPDATE actions SET state='unknown',error_class='LEASE_EXPIRED' WHERE receipt=? AND destination=? AND state='processing' AND lease_until<=?",id,dest,now).run();
  const row=await this.stmt("UPDATE actions SET state='processing',owner=?,lease_until=?,attempts=attempts+1 WHERE receipt=? AND destination=? AND state IN ('pending','failed') AND next_at<=? AND attempts<5 RETURNING *",owner,now+ttl,id,dest,now).first();
  return row?{...row,owner}:null;
 }
 async finish(c,out,now=Date.now()){
  ensure(['successful','failed','unknown','requires_review','ignored','not_applicable'].includes(out.state),'INVALID_OUTCOME');
  const retry=out.state==='failed'?now+Math.min(3600000,1000*2**c.attempts):0;
  return this.stmt("UPDATE actions SET state=?,external_id=?,error_class=?,completed_at=?,next_at=?,lease_until=NULL WHERE receipt=? AND destination=? AND state='processing' AND owner=? AND lease_until>? RETURNING receipt",out.state,out.externalId||null,out.code||null,out.state==='successful'?now:null,retry,c.receipt,c.destination,c.owner,now).first();
 }
 async lock(identities,owner,now=Date.now()){
  const keys=[...new Set(identities)].sort();ensure(keys.length>0,'IDENTITY_REQUIRED');
  await this.db.batch(keys.map(k=>this.stmt('INSERT INTO identity_locks VALUES(?,?,?) ON CONFLICT(identity) DO UPDATE SET owner=excluded.owner,expires=excluded.expires WHERE identity_locks.expires<=?',k,owner,now+120000,now)));
  const rows=await Promise.all(keys.map(k=>this.stmt('SELECT owner FROM identity_locks WHERE identity=?',k).first()));
  if(!rows.every(r=>r?.owner===owner)){await this.unlock(owner);return false;}return true;
 }
 async unlock(owner){await this.stmt('DELETE FROM identity_locks WHERE owner=?',owner).run();}
 async due(now=Date.now()){return (await this.stmt("SELECT receipt,destination FROM actions WHERE state IN ('pending','failed') AND attempts<5 AND next_at<=? LIMIT 25",now).all()).results;}
 async rate(key,now=Date.now()){
  const b=await this.stmt('INSERT INTO rate_buckets VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count',key,now+60000,now,now).first();return b.count<=10;
 }
}
export function publicJSON(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
export function enabled(env,source){return env?.RC_INTAKE_MODE==='receipt-only'&&String(env.RC_INTAKE_SOURCES||'').split(',').includes(source);}
export async function receive({request,env}){
 try{
  ensure(new URL(request.url).hostname==='represent.au','PREVIEW_DISABLED',403);
  ensure(request.headers.get('origin')==='https://represent.au','ORIGIN_REQUIRED',403);
  ensure(request.method==='POST','METHOD_NOT_ALLOWED',405);
  ensure((request.headers.get('content-type')||'').split(';')[0]==='application/json','JSON_REQUIRED',415);
  ensure(Number(request.headers.get('content-length')||0)<=65536,'BODY_TOO_LARGE',413);
  const reader=request.body?.getReader();ensure(reader,'BODY_REQUIRED');let size=0,chunks=[];
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();throw new IntakeError('BODY_TOO_LARGE',413);}chunks.push(value);}
  const body=new Uint8Array(size);let pos=0;for(const c of chunks){body.set(c,pos);pos+=c.length;}
  let input;try{input=JSON.parse(new TextDecoder().decode(body));}catch{throw new IntakeError('INVALID_JSON');}
  const p=normalize(input);ensure(enabled(env,p.source),'INTAKE_ON_HOLD',503);
  const ledger=new Ledger(env.RC_ENQUIRIES);
  const ip=request.headers.get('cf-connecting-ip');ensure(ip,'EDGE_IDENTITY_REQUIRED',403);
  const rateKey=await sha(ip+':'+Math.floor(Date.now()/60000));ensure(await ledger.rate(rateKey),'RATE_LIMITED',429);
  return publicJSON(await ledger.accept(p));
 }catch(e){return publicJSON({ok:false,error:e instanceof IntakeError?e.message:'TEMPORARILY_UNAVAILABLE'},e instanceof IntakeError?e.status:503);}
}
