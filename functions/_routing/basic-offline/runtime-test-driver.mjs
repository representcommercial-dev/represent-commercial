import {createProductionRuntime} from './runtime/production.mjs';
export default {async fetch(request,env){const input=await request.json();try{
 if(input.op==='issue'){const r=await env.CONTEXT.issue(new Request('https://represent.au/api/enquiry-context',{method:'POST',headers:{origin:'https://represent.au',referer:'https://represent.au'+input.body.page,'sec-fetch-site':'same-origin','content-type':'application/json','cf-connecting-ip':'192.0.2.2'},body:JSON.stringify(input.body)}));return Response.json({status:r.status,body:r.ok?await r.json():{held:true}});}
 if(input.op==='tick')return Response.json(await env.OPS.processOnce({operator:'synthetic-owner',reference:'SYNTHETIC-TEST-REFERENCE'}));
 if(input.op==='claim')return Response.json(await env.CONTROL.claimLegacy());
 if(input.op==='finish')return Response.json({done:await env.CONTROL.finishLegacy(input.job,{unknown:input.unknown===true})});
 if(input.op==='operate'){const name=input.action;if(!['initialise','enableContext','drain','activate','pause','resumeLegacy'].includes(name))throw Error('OPERATION');const args=name==='initialise'?[input.policy,input.evidence]:[input.evidence];return Response.json(await env.OPS[name](...args));}
 throw Error('TEST_ONLY');
 }catch(e){return Response.json({error:e.message},{status:422});}}};
