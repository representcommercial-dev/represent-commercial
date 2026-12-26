import {ensure} from '../intake.js';
import {phone} from '../recovery.js';
import {ContactNoteJournal,checkConfig} from './journal.js';

export function emailMatches(c,email) {
  ensure(!c.additionalEmails||Array.isArray(c.additionalEmails),'CONTACT_ALIAS_SCHEMA');
  return [c.email,...(c.additionalEmails||[]).map(x=>typeof x==='string'?x:x?.email)].some(v=>typeof v==='string'&&v.trim().toLowerCase()===email.toLowerCase());
}
function phoneMatches(c,tel) {
  ensure(!c.additionalPhones||Array.isArray(c.additionalPhones),'CONTACT_ALIAS_SCHEMA');
  return [c.phone,...(c.additionalPhones||[]).map(x=>typeof x==='string'?x:x?.phone)].some(v=>v&&phone(v)===tel);
}
async function allContacts(adapter,query) {
  const seen=new Set(),rows=new Map();let cursor=null;
  for(let i=0;i<100;i++){
    const page=await adapter.lookup({...query,cursor});
    ensure(Array.isArray(page?.items)&&typeof page.complete==='boolean','CONTACT_LIST_INCOMPLETE');
    for(const row of page.items){ensure(typeof row?.id==='string'&&row.id,'CONTACT_LIST_SCHEMA');rows.set(row.id,row);}
    if(page.complete){ensure(!page.nextCursor,'CONFLICTING_COMPLETENESS');return [...rows.values()];}
    ensure(typeof page.nextCursor==='string'&&page.nextCursor&&!seen.has(page.nextCursor),'CONTACT_LIST_INCOMPLETE');
    seen.add(page.nextCursor);cursor=page.nextCursor;
  }
  throw Error('CONTACT_SEARCH_BUDGET');
}
async function findContact(adapter,p) {
  const email=p.fields.email.toLowerCase(),tel=phone(p.fields.phone);
  const em=(await allContacts(adapter,{email})).filter(c=>emailMatches(c,email));
  const ph=tel?(await allContacts(adapter,{phone:tel})).filter(c=>phoneMatches(c,tel)):[];
  ensure(em.length<=1&&ph.length<=1,'AMBIGUOUS_CONTACT');
  ensure(!em.length||!ph.length||em[0].id===ph[0].id,'CONFLICTING_CONTACTS');
  if(ph.length&&!em.length)ensure(!ph[0].email||emailMatches(ph[0],email),'SHARED_PHONE');
  if(em.length&&tel&&em[0].phone)ensure(phoneMatches(em[0],tel),'CONFLICTING_PHONE');
  return em[0]||ph[0]||null;
}
export function noteBody(p) {
  // Existing attribution stays in the immutable journal; no new CRM attribution mapping.
  const attribution=/^(?:utm_|gclid$|landing_page$|referrer$|original_referrer_host$|original_source_classification$)/;
  const details=Object.fromEntries(Object.entries(p.fields).filter(([key])=>!attribution.test(key)));
  const json=JSON.stringify({submission_id:p.id,service:p.route,subtype:p.subtype,source_form:p.source,submission_page:p.source.split('#')[0],details});
  return '[website-enquiry:'+p.id+']\n'+json.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function checkRuntime(config,adapter) {
  checkConfig(config);ensure(adapter?.writesEnabled===true,'PROVIDER_WRITES_ON_HOLD');
  ensure(adapter.locationId===config.locationId,'PROVIDER_LOCATION_MISMATCH');
}
function checkReceipt(row,config) {
  ensure(row&&row.location===config.locationId&&row.epoch===config.epoch&&row.accepted_at>=config.since&&config.sources.includes(row.source),'RECEIPT_CUTOVER_MISMATCH');
}

// Trusted internal function only. Not attached to a route, timer or workflow.
export async function processContactNote({db,id,config,adapter,clock=Date.now}) {
  checkRuntime(config,adapter);
  const journal=new ContactNoteJournal(db),row=await journal.get(id);checkReceipt(row,config);
  if(row.state!=='pending')return {state:row.state,reason:row.reason};
  const owner=crypto.randomUUID();if(!await journal.lock(row,owner,clock()))return {state:'pending',reason:'IDENTITY_BUSY'};
  try{
    if(await journal.otherUnresolved(row)){await journal.review(id,'PRIOR_IDENTITY_WRITE_UNRESOLVED');return {state:'requires_review',reason:'PRIOR_IDENTITY_WRITE_UNRESOLVED'};}
    const p=JSON.parse(row.payload);
    for(const kind of ['contact','note']){
      const claim=await journal.claim(id,kind,owner,clock());
      if(!claim){
        const effect=await journal.effect(id,kind);
        if(effect?.state==='successful')continue;
        await journal.review(id,'EFFECT_NOT_REPLAYABLE');return {state:'requires_review',reason:'EFFECT_NOT_REPLAYABLE'};
      }
      let attempted=false;
      try{
        let result;
        const assertWriteReady=async()=>{
          await journal.assertLock(row,owner,clock());
          const current=await journal.effect(id,kind);
          ensure(current?.state==='processing'&&current.owner===owner&&current.lease_until>clock(),'EFFECT_LEASE_LOST');
        };
        if(kind==='contact'){
          const existing=await findContact(adapter,p);
          if(existing)result={id:existing.id};
          else{
            await assertWriteReady();attempted=true;
            result=await adapter.createContact({name:p.fields.name||[p.fields.first_name,p.fields.last_name].filter(Boolean).join(' '),email:p.fields.email,phone:phone(p.fields.phone),submissionId:p.id});
          }
        }else{
          const contact=await journal.effect(id,'contact');ensure(contact?.state==='successful'&&contact.provider_id,'CONTACT_NOT_CONFIRMED');
          const live=await adapter.getContact(contact.provider_id);
          ensure(live.id===contact.provider_id&&emailMatches(live,p.fields.email),'CONTACT_IDENTITY_CHANGED');
          // For this forward-only, exclusive writer the journal owns note attempt history.
          // Never search a partial historical notes list to authorise a retry.
          await assertWriteReady();attempted=true;
          result=await adapter.createNote({contactId:contact.provider_id,body:noteBody(p)});
        }
        ensure(typeof result?.id==='string'&&result.id,'WRITE_UNCONFIRMED');
        const finished=await journal.finish(claim,'successful',result.id,null,clock());ensure(finished,'EFFECT_LEASE_LOST');
      }catch(e){
        const state=attempted?'unknown':'requires_review';
        // CAS by owner: late responses cannot overwrite a later resolution.
        await journal.stmt("UPDATE cn_effects SET state=?,reason=?,owner=NULL,lease_until=NULL WHERE receipt=? AND kind=? AND state='processing' AND owner=?",state,attempted?'WRITE_OUTCOME_UNKNOWN':(/^[A-Z][A-Z0-9_]{0,79}$/.test(e.message||'')?e.message:'READ_UNCONFIRMED'),id,kind,owner).run();
        await journal.review(id,attempted?'WRITE_OUTCOME_UNKNOWN':(/^[A-Z][A-Z0-9_]{0,79}$/.test(e.message||'')?e.message:'READ_UNCONFIRMED'));
        return {state:'requires_review',reason:attempted?'WRITE_OUTCOME_UNKNOWN':(/^[A-Z][A-Z0-9_]{0,79}$/.test(e.message||'')?e.message:'READ_UNCONFIRMED')};
      }
    }
    await journal.stmt("UPDATE cn_receipts SET state='completed',reason=NULL WHERE id=? AND (SELECT COUNT(*) FROM cn_effects WHERE receipt=? AND state='successful')=2",id,id).run();
    return {state:(await journal.get(id)).state};
  }finally{await journal.unlock(owner);}
}

// No 'not found -> retry' or arbitrary reset operation exists. Operator evidence only.
export async function resolveUnknown({db,id,kind,providerId,operator,reference,resolutionType='confirmed-write',config,adapter,now=Date.now()}) {
  checkRuntime(config,adapter);ensure(['contact','note'].includes(kind),'EFFECT_DISABLED');
  ensure(resolutionType==='confirmed-write'||(kind==='contact'&&resolutionType==='link-existing-contact'),'RESOLUTION_TYPE_REQUIRED');
  ensure(typeof operator==='string'&&operator.trim()&&typeof reference==='string'&&reference.trim().length>=8,'OPERATOR_EVIDENCE_REQUIRED');
  const journal=new ContactNoteJournal(db),row=await journal.get(id);checkReceipt(row,config);
  ensure((await journal.effect(id,kind))?.state==='unknown','UNKNOWN_EFFECT_REQUIRED');
  const p=JSON.parse(row.payload);
  if(kind==='contact'&&resolutionType==='link-existing-contact'){
    // An explicit operator association, NOT proof that an earlier create did not commit.
    // Useful after a crash while linking a pre-existing contact with an older marker.
    const match=await findContact(adapter,p);
    ensure(match?.id===providerId,'CONTACT_ASSOCIATION_MISMATCH');
  }else if(kind==='contact'){
    ensure(typeof adapter.submissionFieldId==='string'&&adapter.submissionFieldId,'SUBMISSION_FIELD_MAPPING_REQUIRED');
    const contact=await adapter.getContact(providerId);
    ensure(Array.isArray(contact.customFields),'CONTACT_EVIDENCE_MISMATCH');
    const markers=(contact.customFields||[]).filter(f=>f.id===adapter.submissionFieldId);
    const values=markers.length===1?[markers[0].value,markers[0].fieldValue,markers[0].fieldValueString].filter(v=>v!==undefined&&v!==null):[];
    ensure(contact.id===providerId&&emailMatches(contact,p.fields.email)&&values.length>0&&values.every(v=>v===id),'CONTACT_EVIDENCE_MISMATCH');
  }else{
    const contact=await journal.effect(id,'contact');ensure(contact?.state==='successful'&&contact.provider_id,'CONTACT_NOT_CONFIRMED');
    const note=await adapter.getNote(contact.provider_id,providerId);
    ensure(note.id===providerId&&note.contactId===contact.provider_id&&note.body===noteBody(p),'NOTE_EVIDENCE_MISMATCH');
  }
  await journal.db.batch([
    journal.stmt("INSERT INTO cn_resolutions SELECT receipt,kind,?,?,?,? FROM cn_effects WHERE receipt=? AND kind=? AND state='unknown' ON CONFLICT DO NOTHING",operator,providerId,JSON.stringify({resolutionType,reference}),now,id,kind),
    journal.stmt("UPDATE cn_effects SET state='successful',provider_id=?,reason=NULL WHERE receipt=? AND kind=? AND state='unknown' AND EXISTS(SELECT 1 FROM cn_resolutions WHERE receipt=? AND kind=? AND provider_id=?)",providerId,id,kind,id,kind,providerId),
    journal.stmt("UPDATE cn_receipts SET state=CASE WHEN (SELECT COUNT(*) FROM cn_effects WHERE receipt=? AND state='successful')=2 THEN 'completed' ELSE 'pending' END,reason=NULL WHERE id=? AND EXISTS(SELECT 1 FROM cn_effects WHERE receipt=? AND kind=? AND state='successful' AND provider_id=?)",id,id,id,kind,providerId)
  ]);
  ensure((await journal.effect(id,kind))?.provider_id===providerId,'RESOLUTION_CONFLICT');return {state:(await journal.get(id)).state};
}
