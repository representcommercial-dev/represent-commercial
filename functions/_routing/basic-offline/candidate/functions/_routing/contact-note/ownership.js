// Private control library only; no public route or deployed service binding.
import {ensure} from '../intake.js';
export class Ownership {
  constructor(db,{location,epoch,revision,clock=Date.now}){ensure(db&&location&&epoch&&revision,'OWNERSHIP_CONFIG');Object.assign(this,{db,location,epoch,revision,clock});}
  q(s,...v){return this.db.prepare(s).bind(...v);}
  async initialise(){await this.q("INSERT INTO cn_ownership VALUES(?,?,?,'hold') ON CONFLICT DO NOTHING",this.location,this.epoch,this.revision).run();return this.read();}
  async read(){const r=await this.q('SELECT * FROM cn_ownership WHERE location=?',this.location).first();ensure(r?.epoch===this.epoch&&r.revision===this.revision,'OWNERSHIP_CONTEXT');return r;}
  async expire(){await this.q("UPDATE cn_jobs SET state='unknown' WHERE location=? AND state='active' AND deadline<=?",this.location,this.clock()).run();}
  async claim(role){
    ensure(['legacy','receipt'].includes(role),'WRITER_ROLE');await this.expire();const id=crypto.randomUUID();
    const row=await this.q("INSERT INTO cn_jobs SELECT ?,location,epoch,?,?,'active' FROM cn_ownership WHERE location=? AND epoch=? AND revision=? AND phase=? RETURNING *",id,role,this.clock()+60000,this.location,this.epoch,this.revision,role==='legacy'?'hold':'receipt').first();
    ensure(row,'WRITER_NOT_OWNER');return row;
  }
  async guard(job){await this.expire();const r=await this.q("SELECT j.* FROM cn_jobs j JOIN cn_ownership o ON o.location=j.location WHERE j.id=? AND j.location=? AND j.epoch=? AND j.state='active' AND j.deadline>? AND o.epoch=j.epoch AND o.revision=? AND ((j.role='legacy' AND o.phase IN ('hold','draining')) OR (j.role='receipt' AND o.phase='receipt'))",job.id,this.location,this.epoch,this.clock(),this.revision).first();ensure(r,'WRITER_LEASE_OR_OWNERSHIP_LOST');}
  async finish(job,{unknown=false}={}){await this.expire();const r=await this.q("UPDATE cn_jobs SET state=? WHERE id=? AND location=? AND epoch=? AND state='active' AND deadline>? RETURNING id",unknown?'unknown':'completed',job.id,this.location,this.epoch,this.clock()).first();ensure(r,'WRITER_OUTCOME_REQUIRES_REVIEW');}
  // Trusted operator/admin caller only. No visitor payload selects policy.
  async transition(phase,{operator,reference}={}){
    ensure(['draining','receipt','rollback-paused','hold'].includes(phase)&&operator&&reference?.length>=8,'OPERATOR_EVIDENCE_REQUIRED');await this.expire();
    const old=await this.read(),allowed={hold:['draining'],draining:['receipt','rollback-paused'],receipt:['rollback-paused'],'rollback-paused':['hold']};ensure(allowed[old.phase].includes(phase),'INVALID_OWNER_TRANSITION');
    const mustDrain=['receipt','hold'].includes(phase);
    const audit=crypto.randomUUID();
    await this.db.batch([this.q("UPDATE cn_ownership SET phase=? WHERE location=? AND epoch=? AND revision=? AND phase=? AND (?=0 OR NOT EXISTS(SELECT 1 FROM cn_jobs WHERE location=? AND state IN ('active','unknown')))",phase,this.location,this.epoch,this.revision,old.phase,Number(mustDrain),this.location),this.q('INSERT INTO cn_owner_audit SELECT ?,?,?,?,?,?,? WHERE changes()=1',audit,this.location,old.phase,phase,operator,reference,this.clock())]);
    ensure(await this.q('SELECT id FROM cn_owner_audit WHERE id=?',audit).first(),'WRITER_NOT_DRAINED');return {phase};
  }
  async reconcile(jobId,{operator,reference,verifyResolution}={}){
    ensure(operator&&reference?.length>=8&&typeof verifyResolution==='function','OPERATOR_EVIDENCE_REQUIRED');
    const job=await this.q("SELECT * FROM cn_jobs WHERE id=? AND location=? AND epoch=? AND state='unknown'",jobId,this.location,this.epoch).first();ensure(job,'UNKNOWN_JOB_REQUIRED');
    const proof=await verifyResolution(job,reference);ensure(proof?.verified===true&&proof.jobId===job.id&&proof.epoch===job.epoch&&proof.location===job.location&&proof.reference===reference,'RESOLUTION_UNVERIFIED');
    const audit=crypto.randomUUID();await this.db.batch([this.q("UPDATE cn_jobs SET state='completed' WHERE id=? AND location=? AND epoch=? AND state='unknown'",jobId,this.location,this.epoch),this.q('INSERT INTO cn_owner_audit SELECT ?,?,?,?,?,?,? WHERE changes()=1',audit,this.location,'unknown',jobId,operator,reference,this.clock())]);ensure(await this.q('SELECT id FROM cn_owner_audit WHERE id=?',audit).first(),'RESOLUTION_CONFLICT');
  }
  async inspect(){const r=await this.read();await this.expire();const pending=await this.q("SELECT COUNT(*) n FROM cn_jobs WHERE location=? AND role='legacy' AND state IN ('active','unknown')",this.location).first();return{legacyBlocked:r.phase==='receipt'&&pending.n===0,epoch:r.epoch,revision:r.revision,observedAt:this.clock()};}
}
export function privateLegacyControl(owner){return Object.freeze({claimLegacy:()=>owner.claim('legacy'),guardLegacy:j=>owner.guard(j),finishLegacy:(j,out)=>owner.finish(j,out),status:()=>owner.inspect()});}
