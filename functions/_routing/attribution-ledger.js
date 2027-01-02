import {ensure,canonical,sha} from './intake.js';
// Use the existing private receipt DB. No browser assertion confers booking,
// acceptance, consent, qualification or provider-identity authority.
export class AttributionLedger {
 constructor(db,{receiptTable='receipts'}={}){ensure(db,'STORAGE_REQUIRED');ensure(['receipts','cn_receipts'].includes(receiptTable),'RECEIPT_FAMILY_REQUIRED');this.family=receiptTable;this.db=db.withSession?db.withSession('first-primary'):db;}
 stmt(sql,...v){return this.db.prepare(sql).bind(...v);}
 async save({receipt,context,accepted=false,qa=false,consent=false}){
  ensure(accepted===true&&qa===false&&consent===true&&context?.consent==='granted'&&context.qa===false,'ATTRIBUTION_NOT_ELIGIBLE');
  ensure(typeof receipt==='string'&&/^[A-Za-z0-9._-]{8,128}$/.test(receipt),'RECEIPT_REQUIRED');
  const parent=await this.stmt(this.family==='receipts'?'SELECT id,qa FROM receipts WHERE id=?':"SELECT id,CASE WHEN state='ignored' OR json_extract(payload,'$.qa')=1 THEN 1 ELSE 0 END AS qa FROM cn_receipts WHERE id=?",receipt).first();ensure(parent&&!parent.qa,'ACCEPTED_RECEIPT_REQUIRED');
  const payload=canonical(context),digest=await sha(payload);
  await this.stmt('INSERT INTO attribution_snapshots(family,receipt,digest,payload) VALUES(?,?,?,?) ON CONFLICT DO NOTHING',this.family,receipt,digest,payload).run();
  const r=await this.stmt('SELECT digest FROM attribution_snapshots WHERE family=? AND receipt=?',this.family,receipt).first();ensure(r?.digest===digest,'ATTRIBUTION_CONFLICT');return {receipt,digest};
 }
 async link({receipt,contact,appointment=null,opportunity=null,verified=false,qualified=false}){
  ensure(verified===true&&typeof contact==='string'&&contact,'VERIFIED_LINK_REQUIRED');ensure(!opportunity||qualified===true,'QUALIFICATION_REQUIRED');
  const old=await this.stmt('SELECT * FROM attribution_links WHERE family=? AND receipt=?',this.family,receipt).first();
  ensure(!old||(old.contact===contact&&(!appointment||!old.appointment||old.appointment===appointment)&&(!opportunity||!old.opportunity||old.opportunity===opportunity)),'ATTRIBUTION_LINK_CONFLICT');
  await this.stmt('INSERT INTO attribution_links VALUES(?,?,?,?,?) ON CONFLICT(family,receipt) DO UPDATE SET appointment=COALESCE(attribution_links.appointment,excluded.appointment),opportunity=COALESCE(attribution_links.opportunity,excluded.opportunity)',this.family,receipt,contact,appointment,opportunity).run();
 }
}
