// Cached Web3Forms-first clients: accept a durable client-reported receipt only.
// This endpoint never sends a second email or treats a browser claim as opportunity authority.
import {receive,publicJSON} from '../_routing/intake.js';
import {registry} from '../_routing/registry.js';
export const onRequestGet=()=>publicJSON({ok:true,endpoint:'website-lead',mode:'receipt-only-candidate',crm_writer_enabled:false});
export async function onRequestPost(context){
 const {request}=context;
 if(new URL(request.url).hostname!=='represent.au'||request.headers.get('origin')!=='https://represent.au')return publicJSON({ok:false,error:'PREVIEW_OR_ORIGIN_DISABLED'},403);
 if(Number(request.headers.get('content-length')||0)>65536)return publicJSON({ok:false,error:'BODY_TOO_LARGE'},413);
 // Same bounded-body implementation as intake; preserve JSON bytes for validation there.
 const reader=request.body?.getReader();if(!reader)return publicJSON({ok:false},422);let bytes=0,chunks=[];
 for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>65536){await reader.cancel();return publicJSON({ok:false,error:'BODY_TOO_LARGE'},413);}chunks.push(value);}
 try{
 const all=new Uint8Array(bytes);let off=0;for(const c of chunks){all.set(c,off);off+=c.length;}
 const p=JSON.parse(new TextDecoder().decode(all));
 const candidates=Object.values(registry).filter(r=>r.stream===p.form_stream&&(!p.submission_page||r.page===p.submission_page));
 const rule=registry[p.source_form]|| (candidates.length===1?candidates[0]:null);
 if(!rule)return publicJSON({ok:false,error:'SOURCE_RECONCILIATION_REQUIRED'},422);
 // Legacy controllers already supply their canonical first-touch fields. Retain
 // that snapshot separately from the actual submission page; never synthesize last-touch CRM writes.
 const firstTouch={};
 for(const key of ['gclid','utm_source','utm_medium','utm_campaign','utm_adgroup','utm_term','utm_content'])if(typeof p[key]==='string'&&p[key].trim())firstTouch[key]=p[key].trim();
 if(typeof p.landing_page==='string'&&p.landing_page.trim()){
  const value=p.landing_page.trim(),u=new URL(value.startsWith('/')||/^https?:/.test(value)?value:'/'+value,'https://represent.au');
  if(u.origin!=='https://represent.au')return publicJSON({ok:false,error:'INVALID_LANDING'},422);
  firstTouch.landing_page=u.pathname;
 }
 if(typeof p.referrer==='string'&&p.referrer.trim()){
  const u=new URL(p.referrer);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return publicJSON({ok:false,error:'INVALID_REFERRER'},422);
  firstTouch.referrer=u.origin;
 }
 const envelope={id:p.website_submission_id,source:rule.source,fields:p,firstTouch,emailEvidence:'client_reported'};
 return receive({...context,request:new Request('https://represent.au/api/enquiry',{method:'POST',headers:request.headers,body:JSON.stringify(envelope)})});
 }catch{return publicJSON({ok:false,error:'INVALID_ENQUIRY'},422);}
}
