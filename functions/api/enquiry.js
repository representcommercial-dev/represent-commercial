import {receive,publicJSON,enabled,Ledger} from '../_routing/intake.js';
import {registry} from '../_routing/registry.js';
export const onRequestPost=receive;
export async function onRequestGet({request,env}){
 if(new URL(request.url).hostname!=='represent.au')return publicJSON({sources:[]});
 const token=new URL(request.url).searchParams.get('receipt');
 if(token){if(!/^[a-z0-9-]{72}$/.test(token))return publicJSON({ok:false},404);try{return publicJSON(await new Ledger(env.RC_ENQUIRIES).status(token)||{ok:false});}catch{return publicJSON({ok:false},503);}}
 return publicJSON({sources:Object.keys(registry).filter(s=>enabled(env,s))});
}
