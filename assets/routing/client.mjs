// No automatic activation. Boot supplies the captured native fetch only after a separately approved build switch.
import {createTrustedContextPreparation} from './preparation.mjs';
const meta=['name','replyto','botcheck','website_submission_id','submission_id','submission_timestamp','submission_page','source_form','form_stream','cta_clicked','rc_test','original_referrer_host','original_source_classification','enquiry_service','enquiry_type','intent_family','buyer_type'];
const attribution=['gclid','utm_source','utm_medium','utm_campaign','utm_adgroup','utm_ad_group','utm_term','utm_content','landing_page','referrer'];
export function createBrowserDelivery({fetch,page,origin,inventory,firstTouch=()=>({}),readFields=()=>({})}){
 const pending=new Map(),frozen=new Map(),generated=new Map();
 const preparation=createTrustedContextPreparation({issue:async envelope=>{
  const parent=frozen.get(envelope.id)?.signal,timeout=typeof globalThis.AbortSignal?.timeout==='function'?globalThis.AbortSignal.timeout(15000):undefined;
  const signal=parent&&timeout&&typeof globalThis.AbortSignal?.any==='function'?globalThis.AbortSignal.any([parent,timeout]):parent||timeout;
  const rule=inventory.find(r=>r.source===envelope.source),response=await fetch('/api/enquiry-context',{method:'POST',credentials:'same-origin',redirect:'error',signal,headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify({page:rule.page,form:rule.form,id:envelope.id,fields:envelope.fields,firstTouch:envelope.firstTouch,query:envelope.query})});
  if(!response.ok)throw Error('CONTEXT_UNAVAILABLE');return response.json();
 }});
 return async function send(input,options={}){
  const url=new URL(typeof input==='string'?input:input.url,origin),email=url.origin==='https://api.web3forms.com'&&url.pathname==='/submit',crm=url.origin===origin&&url.pathname==='/api/website-lead';
  if(!email&&!crm)return fetch(input,options);
  if(origin!=='https://represent.au')throw Error('PREVIEW_DELIVERY_HELD');
  if(crm)return Response.json({ok:false,crm_status:'pending_receipt',crm_complete:false,opportunity_created:false,email_status:'not_verified_by_this_endpoint'},{status:202});
  if(options.signal?.aborted)throw Error('ENQUIRY_ABORTED_BEFORE_EMAIL');
  let payload;if(typeof options.body==='string')payload=JSON.parse(options.body);else if(options.body?.forEach){payload={};options.body.forEach((v,k)=>{if(typeof v!=='string')throw Error('UNSUPPORTED_ATTACHMENT');payload[k]=v;});}else throw Error('ENQUIRY_BODY_REQUIRED');
  const matches=inventory.filter(r=>r.page===page&&(payload.source_form?r.source===payload.source_form:r.stream===payload.form_stream));
  if(matches.length!==1)throw Error('SOURCE_ADAPTER_REQUIRED');const rule=matches[0];
  // Manual/referral-party journeys keep email delivery, with no automatic CRM handoff.
  if(['referral','agreement'].includes(rule.family))return fetch(input,options);
  if(typeof payload.website_submission_id!=='string'||!payload.website_submission_id){const k=rule.source+':'+JSON.stringify(payload);if(!generated.has(k))generated.set(k,crypto.randomUUID());payload.website_submission_id=generated.get(k);}
  const id=payload.website_submission_id,allowed=new Set([...rule.fields,...meta,...attribution]),fields={},dom=readFields(rule)||{};
  for(const [k,v]of Object.entries({...dom,...payload}))if(allowed.has(k)&&typeof v==='string')fields[k]=v;
  fields.website_submission_id=id;
  const original=JSON.stringify({source:rule.source,payload,fields});
  if(frozen.has(id)&&frozen.get(id).original!==original)throw Error('FROZEN_ENQUIRY_CHANGED');
  if(!frozen.has(id)){
   const touch={},existing=firstTouch()||{};for(const k of attribution)if(typeof existing[k]==='string'&&existing[k])touch[k]=existing[k];
   // Existing first-touch fields only. No last-touch collection, writes or events.
   frozen.set(id,{original,signal:options.signal,envelope:{id,source:rule.source,fields,firstTouch:touch}});
  }
  if(pending.has(id))return (await pending.get(id)).clone();
  frozen.get(id).signal=options.signal;
  let sent=false;
  const promise=(async()=>{
   const enriched=await preparation(frozen.get(id).envelope,payload);if(options.signal?.aborted)throw Error('ENQUIRY_ABORTED_BEFORE_EMAIL');sent=true;
   const response=await fetch(input,{...options,body:JSON.stringify(enriched),headers:{Accept:'application/json','Content-Type':'application/json'}});
   // Cache success/uncertain outcomes to prevent a second email after a lost response.
   // A positively rejected provider response permits the same frozen retry.
   try{const data=await response.clone().json();if(data?.success===false)pending.delete(id);}catch{}
   return response;
  })().catch(e=>{if(!sent)pending.delete(id);throw e;});
  pending.set(id,promise);return (await promise).clone();
 };
}
export function install({window:w,document:d,inventory,nativeFetch}){
 const page=w.location.pathname.replace(/\.html$/,'')||'/';
 const readFields=rule=>{const container=d.getElementById(rule.form),out={};if(!container)return out;for(const field of container.querySelectorAll('[name]'))if(!['checkbox','radio'].includes(field.type)||field.checked)out[field.name]=field.value;return out;};
 return createBrowserDelivery({fetch:nativeFetch,page,origin:w.location.origin,inventory,firstTouch:()=>w.rcAttribution?.fields()||{},readFields});
}
