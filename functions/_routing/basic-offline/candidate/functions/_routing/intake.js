// Disabled-by-default candidate. No provider credentials or writes in browser code.
import {registry} from './registry.js';
export class IntakeError extends Error { constructor(code,status=422){super(code);this.status=status;} }
export const ensure=(v,c,s)=>{if(!v)throw new IntakeError(c,s);};
export const canonical=v=>JSON.stringify(v&&typeof v==='object'?Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):Object.fromEntries(Object.keys(v).sort().map(k=>[k,JSON.parse(canonical(v[k]))])):v);
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const attr=new Set(['gclid','utm_source','utm_medium','utm_campaign','utm_adgroup','utm_ad_group','utm_term','utm_content','landing_page','referrer']);
const meta=['name','replyto','access_key','subject','from_name','redirect','botcheck','website_submission_id','submission_id','submission_timestamp','submission_page','source_form','form_stream','cta_clicked','rc_test','original_referrer_host','original_source_classification','service_line','enquiry_service','opportunity_type'];
export function qa(p,query=''){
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
 if(['referral','agreement'].includes(rule.family))route='review';
 const subtypes={renew:'Renewal / Renegotiation',relocate:'Relocation',negotiate:'Lease negotiation','make-good':'Make-good',expand:'Expansion / Contraction',strategy:'Initial premises strategy',buy:'Owner-Occupier Acquisition',acquisition:'Investor Acquisition',management:'Property Management / Leasing assessment'};
 return {id:input.id,source:input.source,fields:cleaned,firstTouch,route,subtype:subtypes[choice]||rule.family,qa:qa(p,input.query),family:rule.family,emailEvidence:input.emailEvidence==='client_reported'?'client_reported':'unverified'};
}
