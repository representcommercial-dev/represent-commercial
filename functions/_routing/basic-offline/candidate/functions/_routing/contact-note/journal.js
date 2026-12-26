import {ensure,canonical,sha,normalize} from '../intake.js';
import {phone} from '../recovery.js';

// No route, scheduler, environment switch or provider credential is installed here.
// Config and verifyReceipt must be supplied by a separately approved trusted caller.
export function checkConfig(c) {
  ensure(c?.draftEnabled === true, 'IMPLEMENTATION_ON_HOLD');
  ensure(typeof c.locationId === 'string' && c.locationId, 'LOCATION_REQUIRED');
  ensure(typeof c.epoch === 'string' && c.epoch.length >= 8, 'CUTOVER_REQUIRED');
  ensure(Number.isSafeInteger(c.since) && c.since >= 0, 'CUTOVER_REQUIRED');
  ensure(c.exclusiveWriter === true && c.downstreamReviewed === true, 'SINGLE_WRITER_REVIEW_REQUIRED');
  ensure(Array.isArray(c.sources) && c.sources.length && c.sources.every(x=>typeof x==='string'), 'SOURCE_APPROVAL_REQUIRED');
  ensure(Array.isArray(c.recipients) && c.recipients.length, 'RECIPIENT_APPROVAL_REQUIRED');
}
export async function payloadDigest(p) { return sha(canonical(p)); }
export class ContactNoteJournal {
  constructor(db) { ensure(db, 'STORAGE_REQUIRED'); this.db = db.withSession ? db.withSession('first-primary') : db; }
  stmt(sql, ...values) { return this.db.prepare(sql).bind(...values); }
  async accept({envelope,evidence,verifyReceipt,config,now=Date.now()}) {
    checkConfig(config);
    ensure(typeof verifyReceipt === 'function', 'RECEIPT_VERIFIER_REQUIRED');
    const p = normalize(envelope), digest = await payloadDigest(p);
    ensure(config.sources.includes(p.source), 'SOURCE_NOT_IN_CUTOVER');
    const proof = await verifyReceipt({envelope, evidence});
    ensure(proof?.verified === true && proof.accepted === true && proof.submissionId === p.id && proof.source === p.source && proof.payloadHash === digest, 'AUTHENTICATED_ACCEPTANCE_REQUIRED');
    ensure(typeof proof.receiptId === 'string' && proof.receiptId.length > 0 && config.recipients.includes(proof.recipient), 'RECEIPT_CONTEXT_REQUIRED');
    ensure(Number.isSafeInteger(proof.acceptedAt) && proof.acceptedAt >= config.since && proof.acceptedAt <= now, 'OUTSIDE_CUTOVER');
    const state = p.qa ? 'ignored' : ['referral','agreement'].includes(p.family) ? 'requires_review' : 'pending';
    const reason = p.qa ? 'QA_EXCLUDED' : state === 'requires_review' ? 'PARTY_MAPPING_REVIEW' : null;
    const emailKey = await sha(p.fields.email.toLowerCase()), phoneKey = p.fields.phone ? await sha(phone(p.fields.phone)) : '';
    // Bind both effects to this exact immutable receipt and epoch in one D1 batch.
    await this.db.batch([
      this.stmt('INSERT INTO cn_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',p.id,digest,canonical(p),p.source,config.locationId,config.epoch,proof.acceptedAt,proof.receiptId,state,reason,emailKey,phoneKey),
      ...['contact','note'].map(kind=>this.stmt("INSERT INTO cn_effects(receipt,kind,state) SELECT id,?,? FROM cn_receipts WHERE id=? AND payload_hash=? AND location=? AND epoch=? ON CONFLICT DO NOTHING",kind,state==='pending'?'pending':state,p.id,digest,config.locationId,config.epoch))
    ]);
    const row = await this.get(p.id);
    ensure(row?.payload_hash === digest && row.location === config.locationId && row.epoch === config.epoch, 'SUBMISSION_CONFLICT');
    return {id:p.id,state:row.state,reason:row.reason};
  }
  async get(id) { return this.stmt('SELECT * FROM cn_receipts WHERE id=?',id).first(); }
  async effect(id,kind) { return this.stmt('SELECT * FROM cn_effects WHERE receipt=? AND kind=?',id,kind).first(); }
  async review(id,reason) { await this.stmt("UPDATE cn_receipts SET state='requires_review',reason=? WHERE id=?",reason,id).run(); }
  async lock(row,owner,now) {
    const keys=[row.location+':email:'+row.email_key,...(row.phone_key?[row.location+':phone:'+row.phone_key]:[])].sort();
    await this.db.batch(keys.map(k=>this.stmt('INSERT INTO cn_locks VALUES(?,?,?) ON CONFLICT(identity) DO UPDATE SET owner=excluded.owner,expires=excluded.expires WHERE cn_locks.expires<=?',k,owner,now+120000,now)));
    const rows=await Promise.all(keys.map(k=>this.stmt('SELECT owner FROM cn_locks WHERE identity=?',k).first()));
    if(!rows.every(x=>x?.owner===owner)){await this.unlock(owner);return false;}return true;
  }
  async assertLock(row,owner,now) {
    const keys=[row.location+':email:'+row.email_key,...(row.phone_key?[row.location+':phone:'+row.phone_key]:[])];
    const locks=await Promise.all(keys.map(k=>this.stmt('SELECT owner,expires FROM cn_locks WHERE identity=?',k).first()));
    ensure(locks.every(x=>x?.owner===owner&&x.expires>now),'IDENTITY_LEASE_LOST');
  }
  async unlock(owner) { await this.stmt('DELETE FROM cn_locks WHERE owner=?',owner).run(); }
  async otherUnresolved(row) {
    return this.stmt("SELECT r.id FROM cn_receipts r JOIN cn_effects e ON e.receipt=r.id WHERE r.id<>? AND r.location=? AND (r.email_key=? OR (?<>'' AND r.phone_key=?)) AND e.state IN ('processing','unknown') LIMIT 1",row.id,row.location,row.email_key,row.phone_key,row.phone_key).first();
  }
  async claim(id,kind,owner,now) {
    ensure(['contact','note'].includes(kind),'EFFECT_DISABLED');
    await this.stmt("UPDATE cn_effects SET state='unknown',reason='EXPIRED_WRITE_LEASE' WHERE receipt=? AND kind=? AND state='processing' AND lease_until<=?",id,kind,now).run();
    return this.stmt("UPDATE cn_effects SET state='processing',owner=?,lease_until=? WHERE receipt=? AND kind=? AND state='pending' RETURNING *",owner,now+60000,id,kind).first();
  }
  async finish(claim,state,providerId,reason,now) {
    return this.stmt("UPDATE cn_effects SET state=?,provider_id=?,reason=?,owner=NULL,lease_until=NULL WHERE receipt=? AND kind=? AND state='processing' AND owner=? AND lease_until>? RETURNING receipt",state,providerId||null,reason||null,claim.receipt,claim.kind,claim.owner,now).first();
  }
  async exceptions(limit=50) {
    ensure(Number.isInteger(limit)&&limit>0&&limit<=100,'INVALID_LIMIT');
    const result=await this.stmt("SELECT r.id,r.source,r.accepted_at,r.reason,e.kind,e.state,e.provider_id,e.reason AS effect_reason FROM cn_receipts r JOIN cn_effects e ON e.receipt=r.id WHERE r.state='requires_review' OR e.state IN ('unknown','requires_review') ORDER BY r.accepted_at,r.id,e.kind LIMIT ?",limit).all();
    return result.results;
  }
  async pending(now=Date.now(),limit=50) {
    ensure(Number.isInteger(limit)&&limit>0&&limit<=100,'INVALID_LIMIT');
    const result=await this.stmt("SELECT r.id FROM cn_receipts r WHERE r.state='pending' AND NOT EXISTS(SELECT 1 FROM cn_effects e WHERE e.receipt=r.id AND e.state='processing' AND e.lease_until>?) ORDER BY r.accepted_at,r.id LIMIT ?",now,limit).all();
    return result.results;
  }
}
