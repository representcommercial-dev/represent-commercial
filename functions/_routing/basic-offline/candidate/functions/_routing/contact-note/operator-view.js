import {ensure} from '../intake.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Server/private caller only. Authentication must be supplied; no public operator route exists.
export function createOperatorView({db,authorize,scope,clock=Date.now,staleAfterMs=900000}){
 ensure(db&&typeof authorize==='function'&&scope&&Number.isInteger(staleAfterMs)&&staleAfterMs>0,'OPERATOR_VIEW_CONFIG');
 return Object.freeze({async render(request){
  ensure((await authorize(request))?.role==='enquiry-operator','OPERATOR_ACCESS_REQUIRED');
  const location=scope.split(':')[0],epoch=scope.slice(location.length+1);
  const rows=(await db.prepare("SELECT r.id,r.source,r.state,r.reason,r.accepted_at,e.kind,e.state AS effect_state,e.provider_id FROM cn_receipts r LEFT JOIN cn_effects e ON e.receipt=r.id WHERE r.location=? AND r.epoch=? ORDER BY CASE r.state WHEN 'requires_review' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,r.accepted_at,r.id,e.kind LIMIT 100").bind(location,epoch).all()).results;
  const quarantines=(await db.prepare("SELECT message_id,state,reason,at FROM cn_mail_dispositions WHERE scope=? AND state='quarantine' ORDER BY at LIMIT 100").bind(scope).all()).results;
  const health=await db.prepare('SELECT last_attempt,last_success,error FROM cn_health WHERE scope=?').bind(scope).first();
  const stale=Boolean(health?.error)||!health?.last_success||clock()-health.last_success>=staleAfterMs;
  return new Response('<!doctype html><html lang="en-AU"><meta charset="utf-8"><title>Private enquiry intake</title><h1>Enquiry intake</h1><p role="status">'+(stale?'Receipt collection needs attention.':'Receipt collection recently succeeded.')+'</p><p>Review at the start and end of each business day. Follow up enquiries manually.</p><table><caption>First 100 receipt effect rows; not a completeness report</caption><tr><th>ID</th><th>Source</th><th>State</th><th>Reason</th><th>Effect</th><th>CRM ID</th></tr>'+rows.map(r=>'<tr>'+[r.id,r.source,r.state,r.reason,r.kind+': '+r.effect_state,r.provider_id].map(v=>'<td>'+escape(v)+'</td>').join('')+'</tr>').join('')+'</table><h2>Quarantined notifications</h2><p>'+quarantines.length+' shown, maximum 100; review the restricted journal for complete reconciliation.</p><ul>'+quarantines.map(q=>'<li>'+escape(q.message_id)+': '+escape(q.reason)+'</li>').join('')+'</ul></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'}});
 }});
}
