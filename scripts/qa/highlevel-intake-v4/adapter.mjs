// Offline protocol candidate only. No credentials, environment reader or native fetch fallback.
export const FIXTURE = Object.freeze({locationId:'synthetic-intake-v4', fieldId:'synthetic-marker-v4',
  token:'synthetic-no-provider-access', email:'intake-v4@synthetic.invalid'});
const BASE='https://services.leadconnectorhq.com';
const DENIED=new Set(['s6NVpre4Oyvxkz8UXecn','6mHa8KVDnxEdIsDjAtha']);
export function check(value,code){if(!value)throw new Error(code);}
const id=(value,prefix)=>{check(typeof value==='string'&&new RegExp('^qa-'+prefix+'-[a-z0-9-]{1,80}$').test(value),'FIXTURE_ID_REQUIRED');return value;};
export const matchesEmail=(c,email)=>[c.email,...(c.additionalEmails||[]).map(x=>x.email)].some(x=>typeof x==='string'&&x.toLowerCase()===email.toLowerCase());
async function boundedJSON(response){
  check(response?.headers?.get&&response.body?.getReader,'RESPONSE_REQUIRED');
  const MAX=262144, advertised=response.headers.get('content-length');
  check(!advertised||(/^\d+$/.test(advertised)&&Number(advertised)<=MAX),'RESPONSE_TOO_LARGE');
  const reader=response.body.getReader(), chunks=[];let total=0;
  try{for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;check(total<=MAX,'RESPONSE_TOO_LARGE');chunks.push(part.value);}}
  catch(error){await reader.cancel().catch(()=>{});throw error;}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  check(data&&typeof data==='object'&&!Array.isArray(data),'RESPONSE_SCHEMA');return data;
}
export class OfflineContactNoteV4 {
  #transport;#reads=0;#contacts=0;#notes=0;
  constructor(options={}){
    check(options&&Object.keys(options).every(k=>['transport','profile','writesEnabled'].includes(k)),'UNKNOWN_QA_OPTION');
    const {transport,profile=FIXTURE,writesEnabled=false}=options;
    check(profile&&!DENIED.has(profile.locationId),'PRODUCTION_OR_BOOKING_QA_DENIED');
    check(Object.keys(profile).length===Object.keys(FIXTURE).length&&Object.keys(FIXTURE).every(k=>profile[k]===FIXTURE[k]),'OFFLINE_FIXTURE_PROFILE_ONLY');
    check(typeof transport==='function'&&transport!==globalThis.fetch,'INJECTED_FIXTURE_TRANSPORT_REQUIRED');
    Object.defineProperties(this,{locationId:{value:FIXTURE.locationId,enumerable:true},submissionFieldId:{value:FIXTURE.fieldId},writesEnabled:{value:writesEnabled===true}});
    this.#transport=transport;
  }
  async #request(operation,method,path,body,status){
    if(operation==='contact'){check(this.writesEnabled,'WRITES_ON_HOLD');check(this.#contacts<1,'CONTACT_ATTEMPT_CAP');this.#contacts++;}
    else if(operation==='note'){check(this.writesEnabled,'WRITES_ON_HOLD');check(this.#notes<2,'NOTE_ATTEMPT_CAP');this.#notes++;}
    else{check(this.#reads<30,'READ_CAP');this.#reads++;}
    const response=await this.#transport(BASE+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+FIXTURE.token,Version:'v4',Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    check(response?.status===status,'PROVIDER_RESPONSE_UNCONFIRMED');return boundedJSON(response);
  }
  #contact(c){
    check(c&&c.locationId===FIXTURE.locationId,'CONTACT_LOCATION_MISMATCH');id(c.id,'contact');
    check(c.additionalEmails===undefined||(Array.isArray(c.additionalEmails)&&c.additionalEmails.every(x=>x&&typeof x.email==='string')),'CONTACT_ALIAS_SCHEMA');
    check(c.additionalPhones===undefined||(Array.isArray(c.additionalPhones)&&c.additionalPhones.every(x=>x&&typeof x.phone==='string')),'CONTACT_ALIAS_SCHEMA');
    return c;
  }
  #note(n,contactId){
    check(n&&n.locationId===FIXTURE.locationId,'NOTE_LOCATION_MISMATCH');id(n.id,'note');
    check(typeof n.body==='string'&&typeof n.bodyText==='string'&&n.deleted!==true,'NOTE_SCHEMA');
    check(n.contactId===undefined&&n.businessId===undefined,'V4_NOTE_RELATION_REQUIRED');
    check(Array.isArray(n.relations)&&n.relations.length===1&&n.relations[0]?.objectKey==='contact'&&n.relations[0]?.recordId===contactId,'NOTE_RELATION_MISMATCH');
    check(!n.attachments||(Array.isArray(n.attachments)&&n.attachments.length===0),'FIXTURE_ATTACHMENTS_DENIED');return n;
  }
  async lookup({email,phone,cursor}={}){
    check(Boolean(email)!==Boolean(phone),'ONE_IDENTITY_REQUIRED');
    if(email)check(typeof email==='string'&&email.toLowerCase()===FIXTURE.email,'FIXTURE_EMAIL_REQUIRED');
    if(phone)check(phone==='+15555550199','FIXTURE_PHONE_REQUIRED');
    check(cursor==null||(typeof cursor==='string'&&cursor.length>0&&cursor.length<=2048),'CURSOR_SCHEMA');
    const query=new URLSearchParams({locationId:FIXTURE.locationId,limit:'20',...(email?{email}:{phone}),...(cursor?{nextCursor:cursor}:{})});
    const data=await this.#request('read','GET','/contacts/lookup?'+query,null,200);
    check(Array.isArray(data.contacts)&&data.contacts.length<=20,'CONTACT_LIST_SCHEMA');
    check(data.nextCursor===undefined||data.nextCursor===null||(typeof data.nextCursor==='string'&&data.nextCursor.length>0&&data.nextCursor.length<=2048),'CURSOR_SCHEMA');
    return {items:data.contacts.map(x=>this.#contact(x)),nextCursor:data.nextCursor||null,complete:!data.nextCursor};
  }
  async findUnique(email){
    const seen=new Set(), found=new Map();let cursor=null;
    for(;;){const page=await this.lookup({email,cursor});for(const c of page.items){check(matchesEmail(c,email),'IDENTITY_MISMATCH');found.set(c.id,c);}check(found.size<2,'AMBIGUOUS_CONTACT');
      if(page.complete)return [...found.values()][0]||null;
      check(!seen.has(page.nextCursor),'CURSOR_LOOP');seen.add(page.nextCursor);cursor=page.nextCursor;}
  }
  async getContact(contactId){id(contactId,'contact');const data=await this.#request('read','GET','/contacts/'+contactId,null,200);const c=this.#contact(data.contact);check(c.id===contactId,'CONTACT_ID_MISMATCH');return c;}
  async createContact({submissionId}={}){
    check(/^qa-v4-[a-z0-9-]{1,100}$/.test(submissionId||''),'FIXTURE_SUBMISSION_REQUIRED');
    const data=await this.#request('contact','POST','/contacts',{name:'Synthetic intake QA',email:FIXTURE.email,customFields:[{id:FIXTURE.fieldId,fieldValue:submissionId}]},201);
    const c=this.#contact(data.contact), fields=(c.customFields||[]).filter(x=>x.id===FIXTURE.fieldId);check(fields.length===1&&fields[0].fieldValue===submissionId,'CONTACT_MARKER_MISMATCH');return c;
  }
  async createNote({contactId,body}={}){
    id(contactId,'contact');check(typeof body==='string'&&body.length>0&&body.length<=65000,'NOTE_BODY_REQUIRED');
    const n=await this.#request('note','POST','/notes',{body,relations:[{objectKey:'contact',recordId:contactId}]},201);
    const note=this.#note(n,contactId);check(note.body===body,'NOTE_BODY_MISMATCH');return note;
  }
  async getNote(contactId,noteId){id(contactId,'contact');id(noteId,'note');const n=await this.#request('read','GET','/notes/'+noteId,null,200);check(n.id===noteId,'NOTE_ID_MISMATCH');return this.#note(n,contactId);}
  async searchNotesDiagnostic(contactId,{query='',limit=20}={}){
    id(contactId,'contact');check(typeof query==='string'&&query.length<=256&&Number.isInteger(limit)&&limit>0&&limit<=20,'SEARCH_CONFIG');
    let skip=0,total=null;const rows=new Map();
    for(;;){const data=await this.#request('read','POST','/notes/search',{relations:[{objectKey:'contact',recordId:contactId}],...(query?{query}:{}),count:true,skip,limit},200);
      check(Array.isArray(data.notes)&&data.notes.length<=limit&&Number.isSafeInteger(data.total)&&data.total>=0,'NOTE_SEARCH_SCHEMA');
      check(total===null||total===data.total,'NOTE_SEARCH_CHANGED');total=data.total;
      check(skip+data.notes.length<=total&&!(data.notes.length===0&&skip<total),'NOTE_SEARCH_INCOMPLETE');
      for(const row of data.notes){const n=this.#note(row,contactId);check(!rows.has(n.id),'NOTE_SEARCH_REPEATED');rows.set(n.id,n);}
      skip+=data.notes.length;if(skip===total)return {items:[...rows.values()],total,complete:true,readbackOnly:true,absencePermitsRetry:false};
      check(data.notes.length===limit,'NOTE_SEARCH_INCOMPLETE');}
  }
}
