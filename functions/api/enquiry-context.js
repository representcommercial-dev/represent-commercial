// Private Worker service binding only. No credential or public downstream URL.
export async function onRequest(context){
 if(context.request.method!=='POST')return new Response('Method not allowed',{status:405,headers:{Allow:'POST','cache-control':'no-store'}});
 if(context.env.RC_CONTEXT_ENABLED!=='reviewed'||!context.env.RC_CONTEXT_ISSUER)return new Response('Context issuance held',{status:503,headers:{'cache-control':'no-store'}});
 try{return await context.env.RC_CONTEXT_ISSUER.issue(context.request);}catch{return new Response('Context issuance held',{status:503,headers:{'cache-control':'no-store'}});}
}
