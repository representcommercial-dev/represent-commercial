import {Buffer} from 'node:buffer';
import {ReceiptContexts,createReceiptBridge,createDkimAttestor} from './candidate/functions/_routing/contact-note/receipt-bridge.js';
import {createGmailSource} from './candidate/functions/_routing/contact-note/gmail.js';
import {createOperatorView} from './candidate/functions/_routing/contact-note/operator-view.js';
import {Ownership} from './candidate/functions/_routing/contact-note/ownership.js';
import {createReceiptService} from './candidate/functions/_routing/contact-note/service.js';
// Local synthetic test wrapper only; outside the candidate site and never deployed.
import {ContactNoteJournal,payloadDigest} from './candidate/functions/_routing/contact-note/journal.js';
import {processContactNote,resolveUnknown} from './candidate/functions/_routing/contact-note/processor.js';
import {ContactNoteHighLevel} from './candidate/functions/_routing/contact-note/highlevel.js';
import {normalize} from './candidate/functions/_routing/intake.js';
import {registry} from './candidate/functions/_routing/registry.js';
const config={draftEnabled:true,locationId:'s6NVpre4Oyvxkz8UXecn',epoch:'synthetic-cutover-001',since:1000,exclusiveWriter:true,downstreamReviewed:true,sources:Object.keys(registry),recipients:['enquiries@represent.au','referrals@represent.au']};
function envelope(id,source,fields={}){const r=registry[source],p={email:'person-'+id+'@synthetic-business.test',...(r.fields.includes('first_name')?{first_name:'Customer'}:{}),form_stream:r.stream};for(const c of r.controls)if((c.required===null||c.required===true||c.required==='')&&c.type!=='hidden'&&c.type!=='checkbox')p[c.name]=c.name==='email'?p.email:c.type==='tel'?'+61400000000':c.name==='enquiry_type'?'buy':c.value||'Synthetic';return{id,source,fields:{...p,...fields},firstTouch:{utm_source:'original',landing_page:'/original'}};}
export default {async fetch(request,env){
 const p=await request.json(),j=new ContactNoteJournal(env.JOURNAL),calls=[];
 try{
  if(p.op==='context-issue'||p.op==='authenticate'){
   const now=1800000003000,ctx=new ReceiptContexts({db:env.JOURNAL,key:new Uint8Array(32).fill(7),epoch:config.epoch,validityMs:100000,clock:()=>p.op==='context-issue'?now-2000:now});
   if(p.op==='context-issue'){const e=envelope(p.id,p.source||'/contact#appraisal-form',p.fields);return Response.json({envelope:e,token:await ctx.issue(e)});}
   const policy={signingDomain:'web3forms.com',sender:'notify@web3forms.com',recipient:'enquiries@represent.au',minRsaBits:2048,maxAgeSeconds:3600,futureSkewSeconds:30,lookupTimeoutMs:50};
   const bridge=createReceiptBridge({authenticateOriginal:createDkimAttestor({resolveTxt:async()=>[[p.txt]],policies:[policy,{...policy,recipient:'referrals@represent.au'}],nowSeconds:()=>1800000003}),contexts:ctx,mailbox:'nick@represent.au',recipients:config.recipients,clock:()=>now});
   const item=await bridge.decode({mailbox:'nick@represent.au',messageId:p.id+'-mail',receivedAt:now-1000,labels:[],raw:Buffer.from(p.raw,'base64')});
   return Response.json({result:await j.accept({...item,verifyReceipt:bridge.verifyReceipt,config,now})});
  }
  if(p.op==='gmail-chunks'){
   let reads=0;const source=createGmailSource({account:'nick@represent.au',since:1000,candidateQuery:'from:notify@web3forms.com',isCandidate:()=>false,decode:async()=>{throw Error('UNRELATED_BODY_FETCHED');},request:async(path,q)=>{
    if(path==='/profile')return Response.json({emailAddress:'nick@represent.au',historyId:'100'});
    if(path==='/history'){reads++;return Response.json({history:[{messagesAdded:Array.from({length:25},(_,i)=>({message:{id:'runtime-mail-'+i}}))}],historyId:'900'});}
    return Response.json({id:path.split('/')[2],internalDate:'2000'});
   }});let checkpoint=JSON.stringify({v:1,account:'nick@represent.au',since:1000,mode:'history',highWater:'100',token:null,seen:[]}),ids=[];
   for(let i=0;i<5;i++){const page=await source.list({checkpoint,limit:5});ids.push(...page.items.map(x=>x.messageId));checkpoint=page.nextCheckpoint;}
   return Response.json({reads,count:new Set(ids).size,checkpoint:JSON.parse(checkpoint)});
  }
  if(p.op==='owner'){
   const o=new Ownership(env.JOURNAL,{location:'runtime-owner',epoch:'runtime-epoch',revision:'runtime-revision',clock:()=>p.now||3000});await o.initialise();const evidence={operator:'Synthetic',reference:'SYNTHETIC-OPERATOR-EVIDENCE'};
   if(p.action==='claim')return Response.json({job:await o.claim(p.role)});
   if(p.action==='transition')return Response.json({result:await o.transition(p.phase,evidence)});
   if(p.action==='finish'){await o.finish(p.job);return Response.json({ok:true});}
   return Response.json({state:await o.read(),fence:await o.inspect()});
  }
  if(p.op==='operator'){
   const view=createOperatorView({db:env.JOURNAL,scope:config.locationId+':'+config.epoch,authorize:async()=>p.authorized?{role:'enquiry-operator'}:null,clock:()=>3000});const r=await view.render(request);return Response.json({html:await r.text(),cache:r.headers.get('cache-control')});
  }
  if(p.op==='accept'){
   const e=envelope(p.id,p.source||'/contact#appraisal-form',p.fields),n=normalize(e);
   const result=await j.accept({envelope:e,evidence:{synthetic:true},verifyReceipt:async()=>({verified:!p.badProof,accepted:true,submissionId:e.id,source:e.source,payloadHash:await payloadDigest(n),acceptedAt:2000,receiptId:'synthetic-'+p.id,recipient:'enquiries@represent.au'}),config,now:3000});return Response.json({result});
  }
  if(p.op==='inspect')return Response.json({receipt:await j.get(p.id),effects:(await env.JOURNAL.prepare('SELECT * FROM cn_effects WHERE receipt=? ORDER BY kind').bind(p.id).all()).results,contacts:(await env.JOURNAL.prepare('SELECT COUNT(*) n FROM test_crm_contacts').first()).n,notes:(await env.JOURNAL.prepare('SELECT COUNT(*) n FROM test_crm_notes').first()).n,exceptions:await j.exceptions(),pending:await j.pending(p.now||3000),scans:(await env.JOURNAL.prepare('SELECT * FROM cn_scans').all()).results});
  if(p.op==='crash-state'){await j.claim(p.id,p.kind||'contact','synthetic-crashed-owner',0);return Response.json({ok:true});}
  const mockFetch=async(url,opts)=>{
   const u=new URL(url),body=opts.body?JSON.parse(opts.body):null;calls.push({path:u.pathname,method:opts.method});
   if(p.badLookup&&u.pathname==='/contacts/lookup')return Response.json({wrong:[]});
   if(u.pathname==='/contacts/lookup'){
    const email=u.searchParams.get('email'),phone=u.searchParams.get('phone'),rows=(await env.JOURNAL.prepare('SELECT payload FROM test_crm_contacts').all()).results.map(x=>JSON.parse(x.payload));
    return Response.json({contacts:rows.filter(c=>email?c.email===email:c.phone===phone)});
   }
   if(u.pathname==='/contacts'&&opts.method==='POST'){
    const contact={...body,id:'c-'+crypto.randomUUID(),customFields:body.customFields.map(f=>({id:f.id,value:f.fieldValue}))};await env.JOURNAL.prepare('INSERT INTO test_crm_contacts VALUES(?,?)').bind(contact.id,JSON.stringify(contact)).run();
    if(p.lose==='contact')throw Error('SYNTHETIC_LOST_RESPONSE');return Response.json({contact});
   }
   if(u.pathname==='/notes'&&opts.method==='POST'){
    const note={id:'n-'+crypto.randomUUID(),contactId:body.relations[0].recordId,locationId:config.locationId,relations:body.relations,body:body.body};await env.JOURNAL.prepare('INSERT INTO test_crm_notes VALUES(?,?)').bind(note.id,JSON.stringify(note)).run();
    if(p.lose==='note')throw Error('SYNTHETIC_LOST_RESPONSE');return Response.json({note});
   }
   if(/^\/notes\/[^/]+$/.test(u.pathname)){
    const row=await env.JOURNAL.prepare('SELECT payload FROM test_crm_notes WHERE id=?').bind(u.pathname.split('/')[2]).first();return Response.json({note:row?JSON.parse(row.payload):null});
   }
   if(/^\/contacts\/[^/]+$/.test(u.pathname)){
    const row=await env.JOURNAL.prepare('SELECT payload FROM test_crm_contacts WHERE id=?').bind(u.pathname.split('/')[2]).first();return Response.json({contact:row?JSON.parse(row.payload):null});
   }
   throw Error('UNEXPECTED_PROVIDER_ENDPOINT');
  };
  const adapter=new ContactNoteHighLevel({fetch:mockFetch,locationId:config.locationId,token:'synthetic-no-live-token',submissionFieldId:'existing-synthetic-field',writesEnabled:p.writes!==false});
  if(p.op==='tick'){
   const keys=['activation','mailboxAccessDecision','mailboxRuntime','receiptValidation','storageAndRecovery','runtimeCompatibility','legacyWriterDrained','followUpOperation','cutover','noteEndpointDecision'];
   const policy={phase:'receipt',attributionEnabled:false,historicalReplay:false,locationId:config.locationId,since:1000,epoch:config.epoch,legacyFenceRevision:'synthetic-fence',exceptionOwner:'Synthetic',reviewChannel:'Synthetic',reviewCadence:'Synthetic',sources:Object.keys(registry),manualSources:Object.values(registry).filter(x=>['referral','agreement'].includes(x.family)).map(x=>x.source),recipients:config.recipients,approvalReferences:Object.fromEntries(keys.map(k=>[k,'SYNTHETIC-ONLY-'+k]))};
   const ownership=new Ownership(env.JOURNAL,{location:policy.locationId,epoch:policy.epoch,revision:policy.legacyFenceRevision,clock:()=>3000});
   if(!(await env.JOURNAL.prepare('SELECT location FROM cn_ownership WHERE location=?').bind(policy.locationId).first())){await ownership.initialise();await ownership.transition('draining',{operator:'Synthetic',reference:'SYNTHETIC-DRAIN'});await ownership.transition('receipt',{operator:'Synthetic',reference:'SYNTHETIC-ACTIVATE'});}
   const service=createReceiptService({ownership,db:env.JOURNAL,getPolicy:async()=>policy,inspectLegacyFence:async()=>({legacyBlocked:true,epoch:policy.epoch,revision:policy.legacyFenceRevision,observedAt:3000}),verifyReceipt:async({envelope:e})=>({verified:!p.badProof,accepted:true,submissionId:e.id,source:e.source,payloadHash:await payloadDigest(normalize(e)),acceptedAt:2000,receiptId:'synthetic-'+e.id,recipient:'enquiries@represent.au'}),adapter,clock:()=>3000,receiptSource:{list:async()=>({complete:true,nextCheckpoint:p.cursor||'synthetic-tick-cursor',items:p.empty?[]:[{envelope:envelope(p.id,p.source||'/contact#appraisal-form',p.fields),evidence:{synthetic:true}}]})}});
   return Response.json({result:await service.tick(),calls});
  }
  if(p.op==='run')return Response.json({result:await processContactNote({db:env.JOURNAL,id:p.id,config,adapter,clock:()=>p.now||3000}),calls});
  if(p.op==='resolve'){
   const row=await env.JOURNAL.prepare('SELECT id FROM '+(p.kind==='contact'?'test_crm_contacts':'test_crm_notes')+' ORDER BY rowid DESC LIMIT 1').first();
   return Response.json({result:await resolveUnknown({db:env.JOURNAL,id:p.id,kind:p.kind,providerId:row.id,operator:'Synthetic operator',reference:'synthetic-observed-provider-id',config,adapter,now:4000}),calls});
  }
  return Response.json({error:'UNKNOWN_TEST_OPERATION'},{status:400});
 }catch(e){return Response.json({error:e.message,calls},{status:422});}
}};
