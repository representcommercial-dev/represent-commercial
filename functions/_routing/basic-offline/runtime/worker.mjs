import {WorkerEntrypoint} from 'cloudflare:workers';
import {createProductionRuntime,readPolicy,ownership} from './production.mjs';
import {createOperations} from './operations.mjs';
export class ContextIssuer extends WorkerEntrypoint {async issue(request){try{return await createProductionRuntime(this.env).context(request);}catch{return new Response('Context issuance held',{status:503,headers:{'cache-control':'no-store'}});}}}
export class LegacyControl extends WorkerEntrypoint {
 async #owner(){return ownership(this.env,await readPolicy(this.env));}
 async claimLegacy(){return (await this.#owner()).claim('legacy');}
 async guardLegacy(job){if(job.role!=='legacy')throw Error('WRITER_ROLE');return (await this.#owner()).guard(job);}
 async finishLegacy(job,outcome){if(job.role!=='legacy')throw Error('WRITER_ROLE');return (await this.#owner()).finish(job,outcome);}
 async status(){return (await this.#owner()).inspect();}
}
// No public URL or visitor-accessible operator path. Bind this entry only to a separately authorised operator caller.
export class Operations extends WorkerEntrypoint {
 async processOnce(evidence){return createOperations(this.env).processOnce(evidence);}
 async status(){return createOperations(this.env).status();}
 async queue(){return createOperations(this.env).queue();}
 async initialise(policy,evidence){return createOperations(this.env).initialise(policy,evidence);}
 async configure(patch,evidence){return createOperations(this.env).configure(patch,evidence);}
 async enableContext(evidence){return createOperations(this.env).enableContext(evidence);}
 async drain(evidence){return createOperations(this.env).drain(evidence);}
 async activate(evidence){return createOperations(this.env).activate(evidence);}
 async pause(evidence){return createOperations(this.env).pause(evidence);}
 async resumeLegacy(evidence){return createOperations(this.env).resumeLegacy(evidence);}
}
export default {
 async fetch(){return new Response('Routing endpoint held',{status:503,headers:{'cache-control':'no-store'}});},
 async scheduled(_event,env,ctx){ctx.waitUntil(createProductionRuntime(env).tick().catch(()=>{console.error(JSON.stringify({component:'routing',state:'held_or_unconfirmed'}));}));}
};
