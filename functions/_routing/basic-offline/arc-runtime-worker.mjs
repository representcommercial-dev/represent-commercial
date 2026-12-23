import {Buffer} from 'node:buffer';
import {dkimVerify} from './node_modules/mailauth/dist/esm/dkim/verify.js';
import {arc} from './node_modules/mailauth/dist/esm/arc/index.js';
import {createGoogleArcAuthenticator,createGoogleArcReceiptBridge} from './candidate/functions/_routing/contact-note/google-arc.mjs';
import {ReceiptContexts} from './candidate/functions/_routing/contact-note/receipt-bridge.js';
export default {async fetch(request,env){
 const input=await request.json(),raw=Buffer.from(input.raw,'base64'),now=input.receivedAt,mail={raw,mailbox:'runtime-test-mailbox',messageId:input.messageId||'synthetic-runtime-message',receivedAt:now,labels:input.labels||['INBOX']},lookups=[];
 const resolver=async(name,type)=>{lookups.push({name,type});if(type!=='TXT'||!input.dns[name])throw Error('OFFLINE_RESOLVER_MISS');return input.dns[name];};
 const start=performance.now();
 try{
 if(input.op==='library'){
 const v=await dkimVerify(raw,{resolver,minBitLength:2048,strict:true,arcOnly:true,curTime:new Date(now)}),r=await arc(v.arc,{resolver,minBitLength:2048,strict:true});
 return Response.json({result:r.status.result,arcDiagnostic:r.status.comment,amsResult:r.signature?.status?.result,amsDiagnostic:r.signature?.status?.comment,bits:r.signature?.modulusLength,fullBody:r.signature?.canonBodyLengthLimited===false,lookups,elapsedMs:performance.now()-start});
 }
 const authenticator=createGoogleArcAuthenticator({resolveTxt:resolver,mailbox:mail.mailbox,clock:()=>now});
 if(input.op==='bridge'){
 const contexts=new ReceiptContexts({db:env.JOURNAL,key:new Uint8Array(32).fill(17),epoch:'RUNTIME-ARC',validityMs:60000,clock:()=>now});
 const token=await contexts.issue(input.envelope);
 return Response.json({token,lookups,elapsedMs:performance.now()-start});
 }
 if(input.op==='decode'){
 const contexts=new ReceiptContexts({db:env.JOURNAL,key:new Uint8Array(32).fill(17),epoch:'RUNTIME-ARC',validityMs:60000,clock:()=>now});
 const bridge=createGoogleArcReceiptBridge({authenticator,contexts,mailbox:mail.mailbox,recipients:['enquiries@represent.au'],clock:()=>now}),decoded=await bridge.decode(mail),proof=await bridge.verifyReceipt(decoded);
 return Response.json({accepted:proof.accepted,submissionId:proof.submissionId,lookups,elapsedMs:performance.now()-start});
 }
 const evidence=await authenticator.attest(raw,mail),auth=await authenticator.verify(raw,mail,evidence);
 return Response.json({method:auth.method,mimeProfile:auth.mimeProfile,lookups,elapsedMs:performance.now()-start});
 }catch(e){return Response.json({error:e.code||e.message,lookups,elapsedMs:performance.now()-start},{status:422});}
}};
