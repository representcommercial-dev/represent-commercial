import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSeal} from 'mailauth/lib/arc';
import {rsa,txt,unsigned,SECOND} from './fixtures/signer.mjs';
import {LocalDB,envelope,ContactNoteJournal,config} from './helpers.mjs';
import {createGoogleArcAuthenticator,createGoogleArcReceiptBridge} from '../candidate/functions/_routing/contact-note/google-arc.mjs';
import {ReceiptContexts} from '../candidate/functions/_routing/contact-note/receipt-bridge.js';
import {validateArcMimeRoot,extractReceiptFields} from '../candidate/functions/_routing/contact-note/mime.js';
const now=SECOND*1000+1000,mailbox='profile-synthetic',boundary='synthetic-body-boundary';
const providerHeaders=['from','to','mime-version','subject','date','message-id'];
function multipart(body='Synthetic body',html=body){return Buffer.from('From: notify@web3forms.com\r\nTo: enquiries@represent.au\r\nMIME-Version: 1.0\r\nSubject: Synthetic offline fixture\r\nContent-Type: multipart/alternative; boundary="'+boundary+'"\r\n\r\n--'+boundary+'\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 7bit\r\n\r\n'+body+'\r\n--'+boundary+'\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: 7bit\r\n\r\n'+html+'\r\n--'+boundary+'--\r\n');}
const replace=(raw,from,to)=>Buffer.from(raw.toString().replace(from,to));
async function seal(raw= multipart(),headers=providerHeaders){const s=await createSeal(raw,{strict:true,seal:{signingDomain:'google.com',selector:'synthetic',privateKey:rsa.privateKey.export({type:'pkcs8',format:'pem'}),algorithm:'rsa-sha256',signTime:new Date(SECOND*1000),authResults:'mx.google.com; dkim=pass header.i=@web3forms.com; dmarc=pass header.from=web3forms.com',i:1,cv:'none',headerList:headers}});assert.deepEqual(s.errors,[]);return Buffer.concat([Buffer.from(s.headers.join('\r\n')+'\r\n'),raw]);}
const auth=()=>createGoogleArcAuthenticator({mailbox,clock:()=>now,resolveTxt:async()=>[[txt()]]});
const mail=raw=>({mailbox,raw,messageId:'synthetic-profile-message',receivedAt:now,labels:['INBOX']});
test('provider-shaped MIME is interpreted through authenticated body framing',async()=>{const raw=await seal(),a=auth(),m=mail(raw),proof=await a.attest(raw,m);assert.equal((await a.verify(raw,m,proof)).mimeProfile,'body-bound-multipart-alternative-v1');});
for(const [name,from,to] of [
 ['wrong outer type','multipart/alternative; boundary="'+boundary+'"','text/plain; charset=utf-8'],
 ['wrong outer boundary','boundary="'+boundary+'"','boundary="different-boundary"'],
 ['extra root charset','boundary="'+boundary+'"','boundary="'+boundary+'"; charset=utf-8'],
 ['root transfer encoding','MIME-Version: 1.0','MIME-Version: 1.0\r\nContent-Transfer-Encoding: base64'],
 ['root disposition','MIME-Version: 1.0','MIME-Version: 1.0\r\nContent-Disposition: inline'],
 ['duplicate root type','Subject: Synthetic offline fixture','Content-Type: multipart/alternative; boundary="'+boundary+'"\r\nSubject: Synthetic offline fixture']
])test('unsigned MIME discrepancy is held: '+name,async()=>{const good=await seal(),bad=replace(good,from,to),m=mail(bad);await assert.rejects(()=>auth().attest(bad,m));});
test('unsigned single-part interpretation stays held',async()=>{const raw=await seal(unsigned(),providerHeaders);await assert.rejects(()=>auth().attest(raw,mail(raw)),/ARC_MIME_PROFILE/);});
test('signed-root profile still works',async()=>{const raw=await seal(unsigned(),['from','to','mime-version','content-type','content-transfer-encoding']),a=auth(),m=mail(raw);assert.equal((await a.verify(raw,m,await a.attest(raw,m))).mimeProfile,'signed-root');});
test('body-bound profile accepts fixed 7bit root encoding only',()=>{const raw=replace(multipart(),'MIME-Version: 1.0','MIME-Version: 1.0\r\nContent-Transfer-Encoding: 7bit');assert.equal(validateArcMimeRoot(raw,providerHeaders),'body-bound-multipart-alternative-v1');});
test('non-ASCII unsigned root body is held before decoding',()=>{assert.throws(()=>validateArcMimeRoot(multipart('café'),providerHeaders),/ARC_BODY_FRAMING/);});
test('unsigned outer MIME version cannot select a different profile',async()=>{const raw=await seal(replace(multipart(),'MIME-Version: 1.0','MIME-Version: 2.0'));await assert.rejects(()=>auth().attest(raw,mail(raw)),/ARC_MIME_PROFILE/);});
test('missing signed MIME version is held',async()=>{const raw=await seal(multipart(),['from','to','subject']);await assert.rejects(()=>auth().attest(raw,mail(raw)),/ARC_AUTHENTICATION/);});
test('missing signed recipient is held',async()=>{const raw=await seal(multipart(),['from','mime-version','subject']);await assert.rejects(()=>auth().attest(raw,mail(raw)),/ARC_AUTHENTICATION/);});
test('changed nested MIME headers fail ARC verification',async()=>{const raw=replace(await seal(),'Content-Type: text/plain; charset=utf-8','Content-Type: text/html; charset=utf-8');await assert.rejects(()=>auth().attest(raw,mail(raw)));});
test('conflicting plain and HTML reserved values remain rejected',()=>{assert.throws(()=>extractReceiptFields(multipart('Email: one@business.test','<p>Email: two@business.test</p>')),/MIME_ALTERNATIVE_CONFLICT/);});
test('complete body-bound receipt requires durable context and produces one journal entry on replay',async()=>{const db=new LocalDB();try{const contexts=new ReceiptContexts({db,key:new Uint8Array(32).fill(17),epoch:'PROFILE-CORRECTION',validityMs:60000,clock:()=>now}),e=envelope(),token=await contexts.issue(e);const fields={website_submission_id:e.id,email:e.fields.email,rc_routing_context:token,rc_routing_envelope:JSON.stringify(e)},plain=Object.entries(fields).map(([k,v])=>k+': '+v).join('\r\n'),html=Object.entries(fields).map(([k,v])=>'<p>'+k+': '+v.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>').join('\r\n');const raw=await seal(multipart(plain,html)),b=createGoogleArcReceiptBridge({authenticator:auth(),contexts,mailbox,recipients:['enquiries@represent.au'],clock:()=>now}),decoded=await b.decode(mail(raw)),j=new ContactNoteJournal(db);await j.accept({...decoded,verifyReceipt:b.verifyReceipt,config,now});await j.accept({...decoded,verifyReceipt:b.verifyReceipt,config,now});assert.equal(db.db.prepare('SELECT count(*) n FROM cn_receipts').get().n,1);assert.equal(db.db.prepare('SELECT count(*) n FROM cn_effects').get().n,2);}finally{db.close();}});
test('valid body-bound ARC without context remains ineligible',async()=>{const db=new LocalDB();try{const contexts=new ReceiptContexts({db,key:new Uint8Array(32).fill(17),epoch:'PROFILE-CORRECTION',validityMs:60000,clock:()=>now}),raw=await seal(multipart('Email: client@business.test\r\nwebsite_submission_id: missing-context','<p>Email: client@business.test</p><p>website_submission_id: missing-context</p>')),b=createGoogleArcReceiptBridge({authenticator:auth(),contexts,mailbox,recipients:['enquiries@represent.au'],clock:()=>now});await assert.rejects(()=>b.decode(mail(raw)),/RECEIPT_CONTENT_OR_CONTEXT_REJECTED/);assert.equal(db.db.prepare('SELECT count(*) n FROM cn_receipts').get().n,0);}finally{db.close();}});
export {multipart,seal,providerHeaders};
