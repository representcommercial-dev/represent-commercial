// Explicit, in-process provider double; never calls fetch or loads a credential.
import assert from 'node:assert/strict';
import {FIXTURE,OfflineContactNoteV4} from './adapter.mjs';
export const input=(n='one')=>({id:'qa-v4-'+n,email:FIXTURE.email,message:'Synthetic enquiry '+n});
export const contact=(id='qa-contact-one',extra={})=>({id,locationId:FIXTURE.locationId,email:FIXTURE.email,customFields:[{id:FIXTURE.fieldId,fieldValue:'qa-v4-one'}],...extra});
export const note=(id='qa-note-one',extra={})=>({id,body:'fixture',bodyText:'fixture',locationId:FIXTURE.locationId,relations:[{objectKey:'contact',recordId:'qa-contact-one'}],...extra});
export function provider({contacts=[],notes=[],intercept=null}={}){
  const people=new Map(contacts.map(x=>[x.id,structuredClone(x)])),items=new Map(notes.map(x=>[x.id,structuredClone(x)])),calls=[];
  const transport=async(url,opts)=>{
    const u=new URL(url),body=opts.body?JSON.parse(opts.body):null,call={url,method:opts.method,headers:opts.headers,body};calls.push(call);
    assert.equal(u.origin,'https://services.leadconnectorhq.com');assert.equal(opts.headers.Version,'v4');assert.equal(opts.headers.Authorization,'Bearer '+FIXTURE.token);assert.equal(opts.redirect,'error');
    if(intercept){const override=await intercept({u,opts,body,call,calls,people,items});if(override!==undefined)return override;}
    let response,status=200;
    if(u.pathname==='/contacts/lookup'&&opts.method==='GET'){
      assert.equal(u.searchParams.get('locationId'),FIXTURE.locationId);assert.equal(u.searchParams.has('email')!==u.searchParams.has('phone'),true);
      const email=u.searchParams.get('email'),phone=u.searchParams.get('phone');response={contacts:[...people.values()].filter(c=>email?[c.email,...(c.additionalEmails||[]).map(x=>x.email)].some(x=>x?.toLowerCase()===email.toLowerCase()):[c.phone,...(c.additionalPhones||[]).map(x=>x.phone)].includes(phone))};
    }else if(u.pathname==='/contacts'&&opts.method==='POST'){
      assert.equal(u.search,'');assert.equal('locationId'in body,false);status=201;const c=contact('qa-contact-created',{...body});people.set(c.id,c);response={contact:c};
    }else if(u.pathname.startsWith('/contacts/qa-contact-')&&opts.method==='GET')response={contact:people.get(u.pathname.split('/').at(-1))};
    else if(u.pathname==='/notes'&&opts.method==='POST'){
      assert.equal(u.search,'');assert.equal('locationId'in body,false);status=201;const n=note('qa-note-created-'+(items.size+1),{...body,bodyText:body.body});items.set(n.id,n);response=n;
    }else if(u.pathname.startsWith('/notes/qa-note-')&&opts.method==='GET'){assert.equal(u.search,'');response=items.get(u.pathname.split('/').at(-1));}
    else if(u.pathname==='/notes/search'&&opts.method==='POST'){
      assert.equal('locationId'in body,false);assert.equal(body.count,true);const all=[...items.values()].filter(n=>n.relations.some(r=>r.recordId===body.relations[0].recordId)&&(!body.query||n.body.toLowerCase().includes(body.query.toLowerCase())));response={notes:all.slice(body.skip,body.skip+body.limit),total:all.length};
    }else throw Error('UNEXPECTED_FIXTURE_OPERATION');
    return response?Response.json(response,{status}):new Response('',{status:404});
  };
  return {transport,people,items,calls,adapter:(options={})=>new OfflineContactNoteV4({transport,writesEnabled:true,...options}),mutations:()=>calls.filter(x=>x.method==='POST'&&['/contacts','/notes'].includes(new URL(x.url).pathname))};
}
