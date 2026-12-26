// Private operational view. Separate credential; no anonymous listing or PII.
import {Ledger,publicJSON,sha} from '../_routing/intake.js';
export async function onRequestGet({request,env}){
 const auth=request.headers.get('authorization')||'',expected=env.RC_LEDGER_READ_TOKEN;
 if(new URL(request.url).hostname!=='represent.au'||!expected||expected.length<32||await sha(auth)!==await sha('Bearer '+expected))return publicJSON({ok:false},404);
 try{
  const id=new URL(request.url).searchParams.get('id');if(!/^[A-Za-z0-9._-]{8,128}$/.test(id||''))return publicJSON({ok:false},422);
  const l=new Ledger(env.RC_ENQUIRIES),row=await l.stmt('SELECT id,source,received_at,qa,email_evidence,qualification FROM receipts WHERE id=?',id).first();
  if(!row)return publicJSON({ok:false},404);
  const actions=(await l.stmt('SELECT destination,state,attempts,next_at,error_class,completed_at FROM actions WHERE receipt=?',id).all()).results;
  return publicJSON({receipt:row,actions});
 }catch{return publicJSON({ok:false},503);}
}
