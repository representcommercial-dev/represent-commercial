// Offline acceptance driver; does not import/replace the held receipt processor.
import {FIXTURE,check,matchesEmail} from './adapter.mjs';
export const noteBody=input=>'[website-enquiry:'+input.id+']\n'+JSON.stringify({message:input.message});
function inputCheck(input){check(input&&Object.keys(input).sort().join(',')==='email,id,message'&&/^qa-v4-[a-z0-9-]{1,100}$/.test(input.id)&&input.email===FIXTURE.email&&typeof input.message==='string'&&input.message.length<=4096,'FIXTURE_INPUT_REQUIRED');}
function marker(c,id){const fields=(c.customFields||[]).filter(x=>x.id===FIXTURE.fieldId);check(fields.length===1&&fields[0].fieldValue===id,'CONTACT_MARKER_MISMATCH');}
export class OfflineScenario {
  constructor(adapter,journal){this.adapter=adapter;this.journal=journal;}
  async run(input){
    inputCheck(input);check(this.adapter.writesEnabled,'WRITES_ON_HOLD');
    const j=this.journal;
    if(j.otherUnresolved(input.id))return {state:'requires_review',reason:'PRIOR_IDENTITY_UNRESOLVED'};
    const r=j.begin(input.id,JSON.stringify({id:input.id,email:input.email,message:input.message}));
    if(r.stage==='completed')return {state:'completed',contactId:r.contact_id,noteId:r.note_id};
    if(!['new','contact_confirmed'].includes(r.stage))return {state:'requires_review',reason:r.stage};
    if(!j.claim(input.id))return {state:'requires_review',reason:'IN_FLIGHT'};
    try{
      let contactId=r.contact_id;
      if(r.stage==='new'){
        const existing=await this.adapter.findUnique(input.email);
        if(existing)contactId=existing.id;
        else{j.reserve('contact',input.id);const c=await this.adapter.createContact({submissionId:input.id});contactId=c.id;j.move(input.id,'contact_pending',{contactId});}
        const c=await this.adapter.getContact(contactId);check(matchesEmail(c,input.email),'CONTACT_IDENTITY_MISMATCH');if(!existing)marker(c,input.id);
        j.move(input.id,'contact_confirmed',{contactId});
      }
      const current=await this.adapter.getContact(contactId);check(matchesEmail(current,input.email),'CONTACT_IDENTITY_MISMATCH');
      j.reserve('note',input.id);const n=await this.adapter.createNote({contactId,body:noteBody(input)});j.move(input.id,'note_pending',{noteId:n.id});
      const verified=await this.adapter.getNote(contactId,n.id);check(verified.body===noteBody(input),'NOTE_BODY_MISMATCH');
      j.move(input.id,'completed');return {state:'completed',contactId,noteId:n.id};
    }catch(error){const stage=j.get(input.id).stage, unknown=stage==='contact_pending'?'unknown_contact':stage==='note_pending'?'unknown_note':'review';j.move(input.id,unknown,{reason:/^[A-Z_]+$/.test(error.message)?error.message:'PROVIDER_UNCONFIRMED'});return {state:'requires_review',reason:unknown};}finally{j.release(input.id);}
  }
  async reconcile(id,providerId,reference){
    check(typeof reference==='string'&&reference.trim().length>=8,'OPERATOR_REFERENCE_REQUIRED');const j=this.journal,r=j.get(id);
    check(r&&r.busy===0&&['unknown_contact','unknown_note'].includes(r.stage),'UNKNOWN_EFFECT_REQUIRED');const input=JSON.parse(r.payload);
    if(r.stage.includes('contact')){const c=await this.adapter.getContact(providerId);check(matchesEmail(c,input.email),'CONTACT_IDENTITY_MISMATCH');marker(c,id);const unique=await this.adapter.findUnique(input.email);check(unique?.id===providerId,'CONTACT_IDENTITY_MISMATCH');j.move(id,'contact_confirmed',{contactId:c.id,reference});return {state:'awaiting_explicit_resume'};}
    const n=await this.adapter.getNote(r.contact_id,providerId);check(n.body===noteBody(input),'NOTE_BODY_MISMATCH');j.move(id,'completed',{noteId:n.id,reference});return {state:'completed'};
  }
}
