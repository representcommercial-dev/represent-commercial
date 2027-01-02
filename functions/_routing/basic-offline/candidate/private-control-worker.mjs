// Proposed named service entrypoint, not configured/deployed. No operator transition RPC is exported.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {Ownership} from './functions/_routing/contact-note/ownership.js';
function owner(env){const p=JSON.parse(env.RC_ROUTING_POLICY||'{}');return new Ownership(env.RC_ROUTING_D1,{location:p.locationId,epoch:p.epoch,revision:p.legacyFenceRevision});}
export class LegacyControl extends WorkerEntrypoint {
 async claimLegacy(){return owner(this.env).claim('legacy');}
 async guardLegacy(job){if(job.role!=='legacy')throw Error('WRITER_ROLE');return owner(this.env).guard(job);}
 async finishLegacy(job,outcome){if(job.role!=='legacy')throw Error('WRITER_ROLE');return owner(this.env).finish(job,outcome);}
 async status(){return owner(this.env).inspect();}
}
export default {async fetch(){return new Response('Routing held',{status:503});},async scheduled(){return {state:'on_hold'};}};
