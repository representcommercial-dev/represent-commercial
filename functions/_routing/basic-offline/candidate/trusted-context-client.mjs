// Disconnected pure adapter: no fetch, DOM, delivery or analytics side effects.
export function createTrustedContextPreparation({issue}) {
 const pending=new Map();
 return async(envelope,web3Payload)=>{
  const frozen=structuredClone(envelope),payload=structuredClone(web3Payload),key=JSON.stringify(frozen);
  if(pending.has(frozen.id)) {const previous=pending.get(frozen.id);if(previous.key!==key)throw Error('FROZEN_ENQUIRY_CHANGED');return structuredClone(await previous.promise);}
  const promise=(async()=>{
   if(payload.website_submission_id!==frozen.id||payload.email?.toLowerCase()!==frozen.fields.email?.toLowerCase()||'rc_routing_context' in payload||'rc_routing_envelope' in payload)throw Error('CONTEXT_PAYLOAD_MISMATCH');
   const result=await issue(structuredClone(frozen));
   if(typeof result?.context!=='string'||!result.context||JSON.stringify(result.envelope)!==key)throw Error('CONTEXT_RESPONSE_MISMATCH');
   return {...payload,rc_routing_context:result.context,rc_routing_envelope:key};
  })();
  pending.set(frozen.id,{key,promise});
  try{return structuredClone(await promise);}catch(e){pending.delete(frozen.id);throw e;}
 };
}
