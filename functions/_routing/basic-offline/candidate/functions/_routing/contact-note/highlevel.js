import {ensure} from '../intake.js';
import {boundedJSON} from './bounded-json.js';

const BASE = 'https://services.leadconnectorhq.com';
const id = value => { ensure(typeof value==='string'&&/^[A-Za-z0-9_-]+$/.test(value),'INVALID_PROVIDER_ID'); return encodeURIComponent(value); };
export class ContactNoteHighLevel {
  constructor({fetch,locationId,token,submissionFieldId,writesEnabled=false}) {
    ensure(typeof fetch==='function'&&locationId&&token,'PROVIDER_CONFIG_REQUIRED');
    this.fetch=fetch;this.locationId=locationId;this.token=token;this.submissionFieldId=submissionFieldId;this.writesEnabled=writesEnabled===true;
  }
  // Fixed methods below are the entire request surface: no generic public request method.
  async #request(method,path,body) {
    if(method!=='GET')ensure(this.writesEnabled,'PROVIDER_WRITES_ON_HOLD');
    const response=await this.fetch(BASE+path,{method,headers:{Authorization:'Bearer '+this.token,Version:'v3',Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
    ensure(response.ok,'PROVIDER_RESPONSE_UNCONFIRMED');
    const data=await boundedJSON(response);
    ensure(data&&typeof data==='object'&&!Array.isArray(data),'PROVIDER_SCHEMA');return data;
  }
  #contact(row) {
    ensure(row&&typeof row.id==='string'&&row.id&&(!row.locationId||row.locationId===this.locationId),'CONTACT_RESPONSE_SCOPE');return row;
  }
  async lookup({email,phone,cursor}) {
    ensure(Boolean(email)!==Boolean(phone),'EXACT_IDENTITY_REQUIRED');
    const params=new URLSearchParams({locationId:this.locationId,limit:'20',...(email?{email}:{phone}),...(cursor?{nextCursor:cursor}:{})});
    const data=await this.#request('GET','/contacts/lookup?'+params);
    ensure(Array.isArray(data.contacts),'CONTACT_LIST_SCHEMA');
    ensure(data.nextCursor===undefined||data.nextCursor===null||(typeof data.nextCursor==='string'&&data.nextCursor),'CONTACT_CURSOR_SCHEMA');
    return {items:data.contacts.map(c=>this.#contact(c)),nextCursor:data.nextCursor||null,complete:!data.nextCursor};
  }
  async getContact(contactId) {
    const data=await this.#request('GET','/contacts/'+id(contactId));
    const contact=this.#contact(data.contact);ensure(contact.id===contactId,'CONTACT_ID_MISMATCH');return contact;
  }
  async createContact({name,email,phone,submissionId}) {
    ensure(this.submissionFieldId,'SUBMISSION_FIELD_MAPPING_REQUIRED');
    const data=await this.#request('POST','/contacts',{locationId:this.locationId,name,email,...(phone?{phone}:{}),customFields:[{id:this.submissionFieldId,fieldValue:submissionId}]});
    return {id:this.#contact(data.contact).id};
  }
  #note(row,contactId) {
    ensure(row&&typeof row.id==='string'&&row.id&&row.locationId===this.locationId&&typeof row.body==='string'&&row.deleted!==true,'NOTE_RESPONSE_SCOPE');
    ensure(row.relations===undefined||Array.isArray(row.relations),'NOTE_RELATION_SCHEMA');
    const relations=row.relations||[];
    ensure(relations.every(r=>r&&r.objectKey==='contact'&&r.recordId===contactId),'NOTE_RESPONSE_SCOPE');
    ensure(row.contactId===undefined||row.contactId===contactId,'NOTE_RESPONSE_SCOPE');
    ensure(row.contactId===contactId||relations.some(r=>r.recordId===contactId),'NOTE_RESPONSE_SCOPE');
    return {...row,contactId};
  }
  async createNote({contactId,body}) {
    ensure(typeof body==='string'&&body.length>0,'NOTE_BODY_REQUIRED');
    const data=await this.#request('POST','/notes?'+new URLSearchParams({locationId:this.locationId}),{body,relations:[{objectKey:'contact',recordId:contactId}]});
    return {id:this.#note(data.note,contactId).id};
  }
  async getNote(contactId,noteId) {
    const data=await this.#request('GET','/notes/'+id(noteId)+'?'+new URLSearchParams({locationId:this.locationId}));
    const note=this.#note(data.note,contactId);ensure(note.id===noteId,'NOTE_ID_MISMATCH');return note;
  }
}

// Separate readback capability. The write adapter intentionally has no searchNotes method.
// Search results are diagnostic evidence only, never permission to resend an unknown write.
export async function readContactNotes({fetch,locationId,token,contactId,query='',limit=20,skip=0}) {
  id(contactId);ensure(typeof fetch==='function'&&locationId&&token&&typeof query==='string'&&query.length<=256&&Number.isInteger(limit)&&limit>0&&limit<=20&&Number.isInteger(skip)&&skip>=0&&skip%limit===0,'NOTE_SEARCH_CONFIG');
  const response=await fetch(BASE+'/notes/search',{method:'POST',headers:{Authorization:'Bearer '+token,Version:'v3',Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({locationId,relations:[{objectKey:'contact',recordId:contactId}],...(query?{query}:{}),limit,skip,count:true}),redirect:'error',signal:AbortSignal.timeout(15000)});
  ensure(response.ok,'PROVIDER_RESPONSE_UNCONFIRMED');const data=await boundedJSON(response);
  ensure(data&&Array.isArray(data.notes)&&data.notes.length<=limit&&Number.isSafeInteger(data.total)&&data.total>=data.notes.length&&Number.isSafeInteger(data.page)&&data.page===skip/limit+1&&data.pageLimit===limit,'NOTE_SEARCH_INCOMPLETE');
  for(const n of data.notes){ensure(n&&typeof n.id==='string'&&n.id&&n.locationId===locationId&&typeof n.body==='string'&&n.deleted!==true&&Array.isArray(n.relations)&&n.relations.length===1&&n.relations[0]?.objectKey==='contact'&&n.relations[0]?.recordId===contactId,'NOTE_RESPONSE_SCOPE');}
  return {items:data.notes,total:data.total,page:data.page,pageLimit:data.pageLimit,readbackOnly:true};
}
