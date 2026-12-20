import {ensure,Ledger,sha} from './intake.js';
export function phone(value){let p=String(value||'').replace(/\D/g,'');if(/^0[2-478]\d{8}$/.test(p))p='61'+p.slice(1);return p?'+'+p:'';}
export async function completeSearch(adapter,kind,query){
 const found=new Map(),seen=new Set();let cursor=null;
 for(let i=0;i<100;i++){
  const page=await adapter.search(kind,{...query,cursor,limit:100});ensure(page&&Array.isArray(page.items)&&typeof page.complete==='boolean','INCOMPLETE_SEARCH');
  for(const item of page.items){ensure(item&&typeof item.id==='string','INVALID_SEARCH_ROW');found.set(item.id,item);}
  if(page.complete){ensure(!page.nextCursor,'CONFLICTING_SEARCH_COMPLETENESS');return [...found.values()];}
  ensure(typeof page.nextCursor==='string'&&!seen.has(page.nextCursor),'INCOMPLETE_SEARCH');seen.add(page.nextCursor);cursor=page.nextCursor;
 }
 throw new Error('SEARCH_BUDGET');
}
export async function matchContact(adapter,p){
 const email=p.fields.email.toLowerCase(),tel=phone(p.fields.phone||p.fields.referrer_phone);
 const em=(await completeSearch(adapter,'contact',{email})).filter(c=>String(c.email||'').toLowerCase()===email);
 const ph=tel?(await completeSearch(adapter,'contact',{phone:tel})).filter(c=>phone(c.phone)===tel):[];
 ensure(em.length<=1&&ph.length<=1,'AMBIGUOUS_IDENTITY');
 ensure(!em.length||!ph.length||em[0].id===ph[0].id,'CONFLICTING_IDENTITIES');
 if(ph.length&&!em.length)ensure(!ph[0].email||ph[0].email.toLowerCase()===email,'SHARED_PHONE');
 if(em.length&&tel&&em[0].phone)ensure(phone(em[0].phone)===tel,'CONFLICTING_PHONE');
 return em[0]||ph[0]||null;
}
export function qualified(evidence){
 return evidence?.operatorApproved===true&&typeof evidence.client==='string'&&evidence.client.trim().length>2&&typeof evidence.brief==='string'&&evidence.brief.trim().length>15&&typeof evidence.nextStep==='string'&&evidence.nextStep.trim().length>15&&typeof evidence.reference==='string'&&evidence.reference.length>5&&!/review.*(make contact|contact them|follow.?up)|make contact|review enquiry/i.test(evidence.nextStep);
}
export async function matchOpportunity(adapter,p,contactId,evidence,pipelineIds){
 ensure(qualified(evidence),'QUALIFICATION_REQUIRED');ensure(pipelineIds.length>0,'PIPELINE_CONFIG_REQUIRED');
 // Includes won, lost and abandoned: replays of closed enquiries are still replays.
 const items=await completeSearch(adapter,'opportunity',{contactId,pipelineIds,statuses:['open','won','lost','abandoned']});
 const exact=items.filter(x=>x.submissionId===p.id);ensure(exact.length<=1,'DUPLICATE_SUBMISSION');if(exact.length)return exact[0];
 const same=items.filter(x=>x.contactId===contactId&&x.briefRef===evidence.reference&&x.service===p.route);ensure(same.length<=1,'AMBIGUOUS_MATTER');return same[0]||null;
}
// Entry point for a separately approved authenticated scheduler. No schedule is provisioned.
// Adapter is injected in local tests; there is deliberately no live provider implementation.
export async function processAction({db,id,destination,adapter,now=Date.now(),permit=null}){
 const ledger=new Ledger(db),row=await ledger.stmt('SELECT payload,qa,received_at FROM receipts WHERE id=?',id).first();ensure(row,'RECEIPT_REQUIRED');
 if(row.qa)return {state:'ignored'};
 const p=JSON.parse(row.payload);ensure(adapter?.verified===true,'PROVIDER_NOT_VERIFIED');
 ensure(['contact','note','notification','opportunity'].includes(destination),'ACTION_DISABLED');
 if(destination==='notification')ensure(permit?.serverEmailSupport===true&&p.emailEvidence!=='client_reported','EMAIL_RECONCILIATION_REQUIRED');
 if(destination==='opportunity')ensure(permit?.workflowEffectsVerified===true&&qualified(permit?.qualification),'OPPORTUNITY_ON_HOLD');
 const owner=crypto.randomUUID(),identities=[await sha('email:'+p.fields.email),...(p.fields.phone?[await sha('phone:'+phone(p.fields.phone))]:[])];
 ensure(await ledger.lock(identities,owner,now),'IDENTITY_BUSY');
 let claim;
 try{
  const blocked=await ledger.stmt("SELECT a.receipt FROM actions a JOIN receipts r ON r.id=a.receipt WHERE a.receipt<>? AND a.state IN ('unknown','processing') AND json_extract(r.payload,'$.fields.email')=? LIMIT 1",id,p.fields.email).first();ensure(!blocked,'UNRESOLVED_IDENTITY_WRITE');
  const unknown=await ledger.stmt('SELECT * FROM actions WHERE receipt=? AND destination=?',id,destination).first();
  if(unknown?.state==='processing'&&unknown.lease_until<=now)await ledger.claim(id,destination,{now});
  const current=await ledger.stmt('SELECT * FROM actions WHERE receipt=? AND destination=?',id,destination).first();
  if(current?.state==='unknown'){
   const evidence=await adapter.reconcile(destination,p,current);ensure(evidence?.complete===true,'RECONCILIATION_INCOMPLETE');
   // Absence is not proof that an ambiguous write never committed.
   if(evidence.exact?.length===1){await ledger.stmt("UPDATE actions SET state='successful',external_id=?,completed_at=? WHERE receipt=? AND destination=? AND state='unknown'",evidence.exact[0].id,now,id,destination).run();return {state:'successful',reconciled:true};}
   return {state:'requires_review',code:'NO_POSITIVE_WRITE_EVIDENCE'};
  }
  claim=await ledger.claim(id,destination,{owner,now});if(!claim)return {state:current?.state||'requires_review'};
  let result;
  if(destination==='contact'){
   const existing=await matchContact(adapter,p);
   // Preserve existing fields including first-touch; enrichment is a separate reviewed action.
   result=existing||await adapter.createContact({email:p.fields.email,phone:p.fields.phone||'',name:p.fields.name||[p.fields.first_name,p.fields.last_name].filter(Boolean).join(' '),firstTouch:p.firstTouch,submissionId:p.id});
  }else if(destination==='note'){
   const contact=await ledger.stmt("SELECT external_id FROM actions WHERE receipt=? AND destination='contact' AND state='successful'",id).first();ensure(contact?.external_id,'CONTACT_NOT_COMPLETE');
   const marker='[website-enquiry:'+p.id+']';const notes=await completeSearch(adapter,'note',{contactId:contact.external_id});const exact=notes.filter(x=>x.marker===marker);ensure(exact.length<=1,'DUPLICATE_NOTE');
   result=exact[0]||await adapter.createNote({contactId:contact.external_id,marker,source:p.source,fields:p.fields,submissionId:p.id});
  }else if(destination==='opportunity'){
   const contact=await ledger.stmt("SELECT external_id FROM actions WHERE receipt=? AND destination='contact' AND state='successful'",id).first();ensure(contact?.external_id,'CONTACT_NOT_COMPLETE');
   ensure(await ledger.lock([await sha('contact:'+contact.external_id)],owner,now),'CONTACT_IDENTITY_BUSY');
   const matter=await sha(contact.external_id+':'+p.route+':'+permit.qualification.reference);
   const linked=await ledger.stmt('SELECT external_id FROM matter_links WHERE matter=?',matter).first();
   if(linked)result={id:linked.external_id};
   else {
    const existing=await matchOpportunity(adapter,p,contact.external_id,permit.qualification,permit.pipelineIds||[]);
    result=existing||await adapter.createOpportunity({contactId:contact.external_id,submissionId:p.id,service:p.route,qualification:permit.qualification,firstTouch:p.firstTouch,fields:p.fields,receivedAt:row.received_at});
    ensure(typeof result?.id==='string','WRITE_UNCONFIRMED');
    await ledger.stmt('INSERT INTO matter_links VALUES(?,?,?,?,?) ON CONFLICT(matter) DO NOTHING',matter,contact.external_id,p.route,result.id,p.id).run();
   }
  }else result=await adapter.notify(p);
  ensure(typeof result?.id==='string','WRITE_UNCONFIRMED');
  const saved=await ledger.finish(claim,{state:'successful',externalId:result.id},now+1);ensure(saved,'LEASE_LOST');return {state:'successful'};
 }catch(e){
  if(claim){const prewrite=['CONTACT_NOT_COMPLETE','AMBIGUOUS_IDENTITY','CONFLICTING_IDENTITIES','SHARED_PHONE','CONFLICTING_PHONE','INCOMPLETE_SEARCH','INVALID_SEARCH_ROW','INCOMPLETE_SEARCH','SEARCH_BUDGET','DUPLICATE_NOTE','QUALIFICATION_REQUIRED','DUPLICATE_SUBMISSION','AMBIGUOUS_MATTER'].includes(e.message);
   await ledger.finish(claim,{state:e.definitelyNotCommitted===true?'failed':prewrite?'requires_review':'unknown',code:e.definitelyNotCommitted===true?'TRANSIENT_NOT_COMMITTED':prewrite?'RECONCILIATION_REQUIRED':'WRITE_UNCONFIRMED'},now+1);
  }
  return {state:claim?'unknown':'requires_review',code:'RECONCILIATION_REQUIRED'};
 }finally{await ledger.unlock(owner);}
}
