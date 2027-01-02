// Network adapter candidate. NOT wired to a public endpoint or scheduler.
// Tests inject fetch. Activation requires independent workflow, API completeness and privacy sign-off.
import {ensure,sha} from './intake.js';
import {verifiedFields,fieldValue} from './verified-field-map.js';
import {qualified} from './recovery.js';
const BASE='https://services.leadconnectorhq.com';
export const targets=Object.freeze({
 buyer:{pipelineId:'v8z9NrC8f37OZypoEpHj',stageId:'80b9f2d7-ab8a-4892-9be5-d6878b9dbb86'},
 tenant:{pipelineId:'KUfwo1AWriKvXhaCxXdy',stageId:'6087d9be-4b4b-4c3a-af4c-04f57520e845'},
 owner:{pipelineId:'REUXHKTWrVxrvnx7ilkY',stageId:'c3f152a3-142e-4869-8e8c-a2596976679b'}
});
const contactKeys={gclid:'contact.website_firsttouch_gclid',utm_source:'contact.utm_source',utm_medium:'contact.utm_medium',utm_campaign:'contact.utm_campaign',utm_adgroup:'contact.utm_ad_group',utm_ad_group:'contact.utm_ad_group',utm_term:'contact.utm_term',utm_content:'contact.utm_content',landing_page:'contact.landing_page',referrer:'contact.original_referrer',website_submission_id:'contact.website_submission_id'};
export class HighLevelAdapter {
 constructor({fetch,locationId,token,fieldMap={},verified=false,allowWrites=false}){
  ensure(typeof fetch==='function'&&locationId&&token,'HIGHLEVEL_CONFIG');this.fetch=fetch;this.location=locationId;this.token=token;this.fields=fieldMap;this.verified=verified===true;this.allowWrites=allowWrites===true;
 }
 async request(path,{method='GET',body}={}){
  ensure(path.startsWith('/')&&!path.startsWith('//'),'UPSTREAM_PATH');
  if(method!=='GET')ensure(this.verified&&this.allowWrites,'CRM_WRITES_ON_HOLD');
  const r=await this.fetch(BASE+path,{method,headers:{Authorization:'Bearer '+this.token,Version:'2021-07-28',Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
  ensure(r.ok,'UPSTREAM_RESPONSE_UNCONFIRMED',503);let data;try{data=await r.json();}catch{throw Error('UPSTREAM_JSON_UNCONFIRMED');}ensure(data&&typeof data==='object','UPSTREAM_SCHEMA');return data;
 }
 async search(kind,q){
  // These read contracts are intentionally fail-closed when pagination/total is absent.
  let data,items,meta;
  if(kind==='contact'){
   const params=new URLSearchParams({locationId:this.location,limit:'100',...(q.email?{email:q.email}:{phone:q.phone})});
   if(q.cursor)params.set('startAfterId',q.cursor);
   data=await this.request('/contacts/lookup?'+params);items=data.contacts;meta=data.meta;
  }else if(kind==='opportunity'){
   const params=new URLSearchParams({location_id:this.location,contact_id:q.contactId,limit:'100'});
   if(q.cursor)params.set('startAfterId',q.cursor);
   // No status filter: exact submissions in closed opportunities must also match.
   data=await this.request('/opportunities/search?'+params);items=data.opportunities;meta=data.meta;
   if(Array.isArray(items))items=items.map(o=>({...o,contactId:o.contactId||o.contact?.id,submissionId:fieldValue((o.customFields||[]).find(f=>f.id==='ZEOPYBowxYLCAhwkV6qN')),briefRef:fieldValue((o.customFields||[]).find(f=>f.id===this.fields['opportunity.defined_brief_reference'])),service:({[targets.buyer.pipelineId]:'buyer',[targets.tenant.pipelineId]:'tenant',[targets.owner.pipelineId]:'owner'})[o.pipelineId]}));
  }else if(kind==='note'){
   data=await this.request('/contacts/'+encodeURIComponent(q.contactId)+'/notes');items=data.notes;meta=data.meta;
   if(Array.isArray(items))items=items.map(n=>({...n,marker:/\[website-enquiry:[A-Za-z0-9._-]+\]/.exec(n.body||'')?.[0]}));
  }else throw Error('UNSUPPORTED_SEARCH');
  ensure(Array.isArray(items),'UPSTREAM_SEARCH_SCHEMA');
  const next=meta?.startAfterId||null;
  const complete=meta?.hasMore===false||(Number.isInteger(meta?.total)&&meta.total===items.length&&!q.cursor);
  return {items,complete,nextCursor:complete?null:next};
 }
 async createContact(p){
  const customFields=[];
  for(const [key,value] of Object.entries({...p.firstTouch,website_submission_id:p.submissionId})){
   const id=this.fields[contactKeys[key]];ensure(id||!contactKeys[key],'CONTACT_FIELD_MAPPING_REQUIRED');if(id&&value)customFields.push({id,field_value:value});
  }
  const data=await this.request('/contacts/',{method:'POST',body:{locationId:this.location,name:p.name,email:p.email,...(p.phone?{phone:p.phone}:{}),customFields}});
  ensure(typeof data.contact?.id==='string','CONTACT_WRITE_UNCONFIRMED');return {id:data.contact.id};
 }
 async createNote(p){
  const body=p.marker+'\n'+p.source+'\n'+Object.entries(p.fields).map(([k,v])=>k+': '+v).join('\n');
  const data=await this.request('/contacts/'+encodeURIComponent(p.contactId)+'/notes',{method:'POST',body:{body}});
  ensure(typeof data.note?.id==='string','NOTE_WRITE_UNCONFIRMED');return {id:data.note.id};
 }
 async createOpportunity(p){
  const target=targets[p.service];ensure(target,'REVIEW_ROUTE_NO_OPPORTUNITY');
  ensure(qualified(p.qualification),'QUALIFICATION_REQUIRED');
  const pairs={gclid:'gclid',utm_source:'utm_source',utm_medium:'utm_medium',utm_campaign:'utm_campaign',utm_adgroup:'utm_ad_group',utm_term:'utm_term',utm_content:'utm_content',landing_page:'landing_page',referrer:'referrer'};
  const customFields=[{id:'ZEOPYBowxYLCAhwkV6qN',field_value:p.submissionId}];
  for(const [key,suffix] of Object.entries(pairs)){const value=p.firstTouch?.[key],mapping=verifiedFields['opportunity.'+suffix];if(value&&mapping?.dataType==='TEXT')customFields.push({id:mapping.id,field_value:value});}
  const context={form_stream:p.fields?.form_stream,enquiry_service:p.fields?.enquiry_service,cta_clicked:p.fields?.cta_clicked,enquiry_received_timestamp:Number.isSafeInteger(p.receivedAt)?new Date(p.receivedAt).toISOString():null,campaign__source_detail:p.firstTouch?.utm_campaign};
  const sources={google:'Google',facebook:'Meta',instagram:'Meta',fb:'Meta',ig:'Meta',linkedin:'LinkedIn',youtube:'YouTube',chatgpt:'ChatGPT',realcommercial:'RealCommercial',commercialrealestate:'CommercialRealEstate.com.au'};
  const original=sources[String(p.firstTouch?.utm_source||'').toLowerCase()],sourceField=verifiedFields['opportunity.original_lead_source'];
  if(original&&sourceField?.picklistOptions?.includes(original))customFields.push({id:sourceField.id,field_value:original});
  for(const [key,value] of Object.entries(context)){const mapping=verifiedFields['opportunity.'+key];if(typeof value==='string'&&value&&mapping?.dataType==='TEXT')customFields.push({id:mapping.id,field_value:value});}
  // Conversion touch remains private; no extra opportunity is created for attribution.
  // No owner, fees, value, tasks, tags, follow-up or stage changes to existing opportunities.
  const data=await this.request('/opportunities/',{method:'POST',body:{locationId:this.location,contactId:p.contactId,pipelineId:target.pipelineId,pipelineStageId:target.stageId,name:p.qualification.client+' | '+p.qualification.brief.slice(0,120),status:'open',customFields}});
  ensure(typeof data.opportunity?.id==='string','OPPORTUNITY_WRITE_UNCONFIRMED');return {id:data.opportunity.id};
 }
 async reconcile(kind,p,action){
  // Search/API result completeness and contact creation effect ownership are not assumed.
  // Positive reconciliation needs a durable, verified provider receipt; absence is never permission to replay.
  return {complete:false,exact:[],reason:'VERIFIED_EFFECT_RECEIPT_REQUIRED'};
 }
 async notify(){throw Error('WEB3FORMS_SERVER_DELIVERY_NOT_VERIFIED');}
}
