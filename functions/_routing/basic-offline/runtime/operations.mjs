import {ensure} from '../candidate/functions/_routing/intake.js';
import {receiptConfig} from '../candidate/functions/_routing/contact-note/cutover.js';
import {inventory} from '../candidate/functions/_routing/contact-note/cutover-runner.js';
import {readPolicy,ownership,LOCATION,createProductionRuntime} from './production.mjs';
export function createOperations(env,{clock=Date.now}={}){
 const allowed=()=>ensure(env.RC_OPERATOR_ENABLED==='reviewed','OPERATOR_ON_HOLD');
 const evidence=e=>ensure(e?.operator&&e.reference?.length>=8,'OPERATOR_EVIDENCE_REQUIRED');
 const save=async(p,old)=>ensure(await env.RC_ROUTING_D1.prepare('UPDATE cn_runtime_policy SET body=? WHERE id=1 AND body=? RETURNING id').bind(JSON.stringify(p),JSON.stringify(old)).first(),'POLICY_CONCURRENT_CHANGE');
 return Object.freeze({
  async processOnce(e){allowed();evidence(e);return createProductionRuntime(env,{clock}).tick();},
  async status(){allowed();const p=await readPolicy(env),counts=await env.RC_ROUTING_D1.prepare('SELECT state,count(*) count FROM cn_receipts GROUP BY state').all(),health=await env.RC_ROUTING_D1.prepare('SELECT last_attempt,last_success,error FROM cn_health WHERE scope=?').bind(p.locationId+':'+p.epoch).first();return {phase:p.phase,contextEnabled:p.contextEnabled===true,counts:counts.results,health};},
  async queue(){allowed();return (await env.RC_ROUTING_D1.prepare('SELECT id,source,state,reason,accepted_at FROM cn_receipts ORDER BY accepted_at DESC LIMIT 20').all()).results;},
  async initialise(p,e){allowed();evidence(e);ensure(p.phase==='hold'&&p.contextEnabled===false&&p.attributionEnabled===false&&p.locationId===LOCATION&&p.epoch?.length>=8&&p.legacyFenceRevision?.length>=8,'INITIAL_POLICY');
   await env.RC_ROUTING_D1.prepare('INSERT INTO cn_runtime_policy(id,body) VALUES(1,?) ON CONFLICT DO NOTHING').bind(JSON.stringify(p)).run();const current=await readPolicy(env);ensure(JSON.stringify(current)===JSON.stringify(p),'POLICY_ALREADY_INITIALISED');await ownership(env,p,clock).initialise();return {phase:'hold'};},
  async configure(patch,e){allowed();evidence(e);const p=await readPolicy(env);ensure(['hold','paused','rollback-paused'].includes(p.phase),'CONFIGURATION_WHILE_ACTIVE');const keys=['approvalReferences','contextApprovalReference','contextValidityMs','contextRate','exceptionOwner','reviewChannel','reviewCadence'];ensure(patch&&Object.keys(patch).every(k=>keys.includes(k)),'CONFIGURATION_SCOPE');if(p.contextEnabled)ensure(Object.keys(patch).every(k=>k==='approvalReferences'),'CONTEXT_CONFIGURATION_ACTIVE');const next={...p,...patch};if(patch.approvalReferences)next.approvalReferences={...p.approvalReferences,...patch.approvalReferences};await save(next,p);return {phase:next.phase};},
  async enableContext(e){allowed();evidence(e);const p=await readPolicy(env);ensure(p.phase==='hold'&&p.contextApprovalReference?.length>=8,'CONTEXT_POLICY');await save({...p,contextEnabled:true},p);return {phase:p.phase,contextEnabled:true};},
  async drain(e){allowed();evidence(e);const p=await readPolicy(env);ensure(p.phase==='hold'&&p.contextEnabled===true,'DRAIN_ORDER');await ownership(env,p,clock).transition('draining',e);await save({...p,phase:'paused'},p);return {phase:'paused'};},
  async activate(e){allowed();evidence(e);const p=await readPolicy(env);ensure(p.phase==='paused','ACTIVATION_ORDER');const next={...p,phase:'receipt',since:clock()};receiptConfig(next,inventory,clock());ensure(next.approvalReferences.fieldMapping?.length>=8,'FIELD_MAPPING_UNCONFIRMED');await ownership(env,p,clock).transition('receipt',e);await save(next,p);return {phase:'receipt'};},
  async pause(e){allowed();evidence(e);const p=await readPolicy(env);await ownership(env,p,clock).transition('rollback-paused',e);await save({...p,phase:'rollback-paused',contextEnabled:false},p);return {phase:'rollback-paused'};},
  async resumeLegacy(e){allowed();evidence(e);const p=await readPolicy(env);ensure(p.phase==='rollback-paused','ROLLBACK_ORDER');await ownership(env,p,clock).transition('hold',e);await save({...p,phase:'hold',contextEnabled:false},p);return {phase:'hold'};}
 });
}
