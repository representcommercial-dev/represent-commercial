// Offline composition. No live transport, credential, route or schedule is installed.
import {createCutoverRunner,inventory} from './cutover-runner.js';
import {HOLD_POLICY,receiptConfig,assertFence} from './cutover.js';
import {ContactNoteJournal} from './journal.js';
import {ensure,sha} from '../intake.js';
const safe=e=>/^[A-Z][A-Z0-9_]{0,79}$/.test(e?.message||'')?e.message:'RUNTIME_UNCONFIRMED';
export function createReceiptService({db,getPolicy=async()=>HOLD_POLICY,inspectLegacyFence,verifyReceipt,adapter,ownership,receiptSource,clock=Date.now,maxProcessed=20,budgetMs=45000}) {
 return Object.freeze({async tick(){
  const policy=structuredClone(await getPolicy());
  if(policy?.phase==='hold'&&policy.attributionEnabled===false)return {state:'on_hold',accepted:0,processed:0};
  const config=receiptConfig(policy,inventory,clock());
  ensure(db&&typeof receiptSource?.list==='function'&&typeof ownership?.inspect==='function','CLEARED_RUNTIME_REQUIRED');
  ensure(typeof inspectLegacyFence==='function','TRUSTED_DEPENDENCIES_REQUIRED');
  ensure(Number.isInteger(maxProcessed)&&maxProcessed>0&&maxProcessed<=20&&Number.isInteger(budgetMs)&&budgetMs>0&&budgetMs<=45000,'WORK_BUDGET_CONFIG');
  assertFence(await inspectLegacyFence(),policy,clock());assertFence(await ownership.inspect(),policy,clock());
  const runner=createCutoverRunner({db,getPolicy,inspectLegacyFence,verifyReceipt,adapter,ownership,clock}),journal=new ContactNoteJournal(db),sql=(q,...v)=>db.prepare(q).bind(...v);
  const key=config.locationId+':'+config.epoch,lock='receipt-scan:'+key,owner=crypto.randomUUID(),started=clock();
  await sql('INSERT INTO cn_locks VALUES(?,?,?) ON CONFLICT(identity) DO UPDATE SET owner=excluded.owner,expires=excluded.expires WHERE cn_locks.expires<=?',lock,owner,clock()+120000,clock()).run();
  if((await sql('SELECT owner FROM cn_locks WHERE identity=?',lock).first())?.owner!==owner)return {state:'busy',accepted:0,processed:0};
  async function ready(){
   const current=structuredClone(await getPolicy());ensure(JSON.stringify(current)===JSON.stringify(policy),'SCAN_POLICY_CHANGED');receiptConfig(current,inventory,clock());
   const r=await sql('SELECT owner,expires FROM cn_locks WHERE identity=?',lock).first();ensure(r?.owner===owner&&r.expires>clock(),'SCAN_LEASE_LOST');ensure(clock()-started<budgetMs,'SCAN_WORK_BUDGET');
  }
  async function disposition(item,state){
   if(!item.messageId){ensure(state==='accepted','MAIL_MESSAGE_ID');return;}ensure(/^[A-Za-z0-9._-]{1,128}$/.test(item.messageId),'MAIL_MESSAGE_ID');
   const digest=item.messageDigest||await sha(state+':'+item.messageId),reason=state==='quarantine'?(/^[A-Z][A-Z0-9_]{0,79}$/.test(item.reason||'')?item.reason:'UNTRUSTED_MAIL'):state.toUpperCase();
   ensure(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest),'MAIL_MESSAGE_DIGEST');
   await sql('INSERT INTO cn_mail_dispositions VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING',key,item.messageId,digest,state,reason,clock()).run();
   const r=await sql('SELECT digest,state FROM cn_mail_dispositions WHERE scope=? AND message_id=?',key,item.messageId).first();ensure(r.digest===digest&&r.state===state,'MAIL_MESSAGE_CONFLICT');
  }
  try{
   await sql('INSERT INTO cn_health VALUES(?,?,NULL,NULL) ON CONFLICT(scope) DO UPDATE SET last_attempt=excluded.last_attempt',key,clock()).run();
   await sql('INSERT INTO cn_scans(scope,checkpoint,version) VALUES(?,NULL,0) ON CONFLICT DO NOTHING',key).run();const scan=await sql('SELECT * FROM cn_scans WHERE scope=?',key).first();
   let processed=0,accepted=0;
   for(const row of await journal.pending(clock(),maxProcessed)){await ready();await runner.process(row.id);processed++;}
   if(processed>=maxProcessed)return {state:'backlog_only',accepted,processed};
   await ready();const page=await receiptSource.list({checkpoint:scan.checkpoint,since:config.since,limit:20});
   ensure(page?.complete===true&&Array.isArray(page.items)&&page.items.length<=20&&typeof page.nextCheckpoint==='string'&&page.nextCheckpoint.length>0&&page.nextCheckpoint.length<=16384&&(page.items.length===0||page.nextCheckpoint!==scan.checkpoint),'INCOMPLETE_RECEIPT_PAGE');
   for(const item of page.items){await ready();if(item.disposition){ensure(['quarantine','outside_boundary','excluded'].includes(item.disposition),'MAIL_DISPOSITION_REQUIRED');await disposition(item,item.disposition);}else{await runner.accept(item);await disposition(item,'accepted');accepted++;}}
   await ready();const changed=await sql('UPDATE cn_scans SET checkpoint=?,version=version+1 WHERE scope=? AND version=? AND EXISTS(SELECT 1 FROM cn_locks WHERE identity=? AND owner=? AND expires>?) RETURNING version',page.nextCheckpoint,key,scan.version,lock,owner,clock()).first();ensure(changed,'CHECKPOINT_CONFLICT');
   await sql('UPDATE cn_health SET last_success=?,error=NULL WHERE scope=?',clock(),key).run();
   for(const row of await journal.pending(clock(),maxProcessed-processed)){await ready();await runner.process(row.id);processed++;}
   return {state:'scanned',accepted,processed};
  }catch(e){await sql('UPDATE cn_health SET error=? WHERE scope=?',safe(e),key).run();throw e;}
  finally{await sql('DELETE FROM cn_locks WHERE identity=? AND owner=?',lock,owner).run();}
 }});
}
