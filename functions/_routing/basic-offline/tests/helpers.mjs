import {Ownership} from '../candidate/functions/_routing/contact-note/ownership.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ContactNoteJournal,payloadDigest} from '../candidate/functions/_routing/contact-note/journal.js';
import {ContactNoteHighLevel} from '../candidate/functions/_routing/contact-note/highlevel.js';
import {normalize} from '../candidate/functions/_routing/intake.js';
import {registry} from '../candidate/functions/_routing/registry.js';
export {registry,normalize,payloadDigest,ContactNoteJournal,ContactNoteHighLevel};
export const config={draftEnabled:true,locationId:'synthetic-location',epoch:'synthetic-cutover-001',since:1000,exclusiveWriter:true,downstreamReviewed:true,sources:Object.keys(registry),recipients:['enquiries@represent.au','referrals@represent.au']};
export class LocalDB {
 constructor(path=':memory:'){this.db=new DatabaseSync(path);this.db.exec(readFileSync(new URL('../candidate/functions/_routing/contact-note/schema.sql',import.meta.url),'utf8'));this.failBatchAt=-1;}
 prepare(sql){const make=args=>({bind:(...values)=>make(values),first:async()=>this.db.prepare(sql).get(...args)||null,all:async()=>({results:this.db.prepare(sql).all(...args)}),run:async()=>({meta:this.db.prepare(sql).run(...args)}),_run:()=>this.db.prepare(sql).run(...args)});return make([]);}
 async batch(stmts){this.db.exec('BEGIN IMMEDIATE');try{const out=stmts.map((s,i)=>{if(this.failBatchAt===i)throw Error('SYNTHETIC_BATCH_CRASH');return s._run();});this.db.exec('COMMIT');return out;}catch(e){this.db.exec('ROLLBACK');throw e;}}
 close(){this.db.close();}
}
export function envelope(source='/contact#appraisal-form',fields={}){
 const r=registry[source],p={email:'customer@synthetic-business.test',...(r.fields.includes('first_name')?{first_name:'Customer'}:{}),form_stream:r.stream};
 for(const c of r.controls)if((c.required===null||c.required===true||c.required==='')&&c.type!=='hidden'&&c.type!=='checkbox')p[c.name]=c.name==='email'?p.email:c.type==='tel'?'+61400000000':c.name==='enquiry_type'?'buy':c.value||'Synthetic';
 return {id:'simple-'+crypto.randomUUID(),source,fields:{...p,...fields},firstTouch:{utm_source:'original-source',utm_campaign:'original-campaign',landing_page:'/original'}};
}
// Synthetic verification double only, NOT real mailbox authentication.
export async function proofFor(e,override={}){return {verified:true,accepted:true,submissionId:e.id,source:e.source,payloadHash:await payloadDigest(normalize(e)),acceptedAt:2000,receiptId:'synthetic-provider-receipt',recipient:'enquiries@represent.au',...override};}
export async function accept(db,e=envelope(),overrides={}){const j=new ContactNoteJournal(db);await j.accept({envelope:e,evidence:{synthetic:true},verifyReceipt:async()=>proofFor(e),config,now:3000,...overrides});return {j,e,p:normalize(e)};}
export function crm({contacts=[],beforeResponse=null}={}){
 const calls=[],notes=new Map(),rows=new Map(contacts.map(x=>[x.id,structuredClone(x)]));let created=0,noteCount=0;
 const fetch=async(url,opts)=>{
  const u=new URL(url),data=opts.body?JSON.parse(opts.body):null;calls.push({path:u.pathname,url:u,method:opts.method,data,headers:opts.headers});
  let response;
  if(u.pathname==='/contacts/lookup'){
   const email=u.searchParams.get('email'),phone=u.searchParams.get('phone');response={contacts:[...rows.values()].filter(c=>email?[c.email,...(c.additionalEmails||[])].some(v=>(typeof v==='string'?v:v.email)?.toLowerCase()===email.toLowerCase()):[c.phone,...(c.additionalPhones||[])].includes(phone))};
  }else if(u.pathname==='/contacts'&&opts.method==='POST'){
   const c={id:'contact-'+(++created),locationId:config.locationId,...data,customFields:data.customFields.map(f=>({id:f.id,value:f.fieldValue}))};rows.set(c.id,c);response={contact:c};
  }else if(u.pathname==='/notes'&&opts.method==='POST'){
   const n={id:'note-'+(++noteCount),contactId:data.relations[0].recordId,locationId:adapter.locationId,relations:data.relations,body:data.body};notes.set(n.id,n);response={note:n};
  }else if(/^\/notes\/[^/]+$/.test(u.pathname)&&opts.method==='GET')response={note:notes.get(u.pathname.split('/')[2])};
  else if(/^\/contacts\/[^/]+$/.test(u.pathname)&&opts.method==='GET')response={contact:rows.get(u.pathname.split('/')[2])};
  else throw Error('UNEXPECTED_ENDPOINT '+opts.method+' '+u.pathname);
  if(beforeResponse)await beforeResponse({u,opts,data,response,calls,rows,notes});return Response.json(response);
 };
 const adapter=new ContactNoteHighLevel({fetch,locationId:config.locationId,token:'synthetic-no-live-token',submissionFieldId:'synthetic-existing-submission-field',writesEnabled:true});
 return {adapter,calls,rows,notes,counts:()=>({contacts:created,notes:noteCount})};
}

// Explicit synthetic ownership setup; never part of candidate or a runtime default.
export function seedOwnership(db,p){db.db.prepare('INSERT OR IGNORE INTO cn_ownership VALUES(?,?,?,?)').run(p.locationId,p.epoch,p.legacyFenceRevision,'receipt');return new Ownership(db,{location:p.locationId,epoch:p.epoch,revision:p.legacyFenceRevision,clock:()=>3000});}
