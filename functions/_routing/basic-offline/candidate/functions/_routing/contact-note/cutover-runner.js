// Trusted internal proposal only; no public endpoint, timer, secret or worker binding.
import {registry} from '../registry.js';
import {ContactNoteJournal} from './journal.js';
import {processContactNote} from './processor.js';
import {receiptConfig,assertFence} from './cutover.js';
export const inventory=Object.values(registry).map(r=>({source:r.source,manual:['referral','agreement'].includes(r.family)}));
export function createCutoverRunner({db,getPolicy,inspectLegacyFence,verifyReceipt,adapter,ownership,clock=Date.now}) {
  if(typeof getPolicy!=='function'||typeof inspectLegacyFence!=='function'||typeof verifyReceipt!=='function'||typeof ownership?.claim!=='function')throw Error('TRUSTED_DEPENDENCIES_REQUIRED');
  const journal=new ContactNoteJournal(db);
  async function ready(original) {
    // Re-read trusted policy at entry and again immediately before each CRM write.
    const policy=structuredClone(await getPolicy());
    const config=receiptConfig(policy,inventory,clock());
    const identity=JSON.stringify({config,revision:policy.legacyFenceRevision});
    if(original && identity!==original.identity)throw Error('CUTOVER_CHANGED_DURING_WORK');
    assertFence(await inspectLegacyFence(),policy,clock());
    assertFence(await ownership.inspect(),policy,clock());
    return {policy,config,identity};
  }
  return Object.freeze({
    async accept({envelope,evidence}) {
      const {config}=await ready();
      return journal.accept({envelope,evidence,verifyReceipt,config,now:clock()});
    },
    async process(id) {
      const start=await ready();
      const job=await ownership.claim('receipt');
      const guarded={writesEnabled:adapter?.writesEnabled===true,locationId:adapter?.locationId,
        lookup:q=>adapter.lookup(q),getContact:id=>adapter.getContact(id),
        createContact:async data=>{await ready(start);await ownership.guard(job);return adapter.createContact(data);},
        createNote:async data=>{await ready(start);await ownership.guard(job);return adapter.createNote(data);}};
      try{const result=await processContactNote({db,id,config:start.config,adapter:guarded,clock});await ownership.finish(job,{unknown:result.reason==='WRITE_OUTCOME_UNKNOWN'});return result;}
      catch(e){try{await ownership.finish(job,{unknown:true});}catch{}throw e;}
    }
  });
}
