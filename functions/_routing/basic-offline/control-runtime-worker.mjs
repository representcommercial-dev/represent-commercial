// Synthetic local multi-Worker driver. Never deploy.
import {Ownership} from './candidate/functions/_routing/contact-note/ownership.js';
import {runLegacyGateway} from './candidate/functions/_routing/contact-note/legacy-gateway.js';
export default {async fetch(request,env){const p=await request.json(),o=new Ownership(env.JOURNAL,{location:'runtime-control',epoch:'control-epoch',revision:'control-revision'}),ref={operator:'Synthetic',reference:'SYNTHETIC-ONLY'};try{
 if(p.action==='init'){await o.initialise();return Response.json({ok:true});}
 if(p.action==='transition')return Response.json(await o.transition(p.phase,ref));
 if(p.action==='admit')return Response.json({job:await env.RC_ROUTING_CONTROL.claimLegacy()});
 if(p.action==='finish'){await env.RC_ROUTING_CONTROL.finishLegacy(p.job,{unknown:false});return Response.json({ok:true});}
 if(p.action==='misuse'){await env.RC_ROUTING_CONTROL.guardLegacy({id:'fake',role:'receipt'});return Response.json({ok:true});}
 if(p.action==='legacy'){let sends=0;const response=await runLegacyGateway({control:env.RC_ROUTING_CONTROL,providerFetch:async()=>{sends++;return Response.json({synthetic:true});},run:async fetch=>{await fetch('https://services.leadconnectorhq.com/contacts',{method:'POST'});return Response.json({ok:true});}});return Response.json({status:response.status,sends});}
 return Response.json(await env.RC_ROUTING_CONTROL.status());
}catch(e){return Response.json({error:e.message},{status:422});}}};
