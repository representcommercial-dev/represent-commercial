// No subscriptions, routes, credentials or schedulers are provisioned by this draft.
// Even a mis-set feature flag cannot enable this endpoint without a trusted binding.
export async function onRequestPost({request,env}){
 const headers={'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
 if(new URL(request.url).hostname!=='represent.au'||env.RC_BOOKING_CONFIRMATION!=='approved'||env.RC_BOOKING_PROVIDER_VERIFIED!=='approved'||!env.RC_BOOKING_PRIVATE?.acceptAuthenticated||!env.RC_BOOKING_PRIVATE?.admit)return new Response('{"ok":false}',{status:404,headers});
 try{if(await env.RC_BOOKING_PRIVATE.admit(request.headers.get('cf-connecting-ip'))!==true)return new Response('{"ok":false}',{status:429,headers});}catch{return new Response('{"ok":false}',{status:503,headers});}
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return new Response('{"ok":false}',{status:415,headers});
 // Bounded streaming read; do not trust Content-Length.
 const reader=request.body?.getReader();if(!reader)return new Response('{"ok":false}',{status:400,headers});
 const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();return new Response('{"ok":false}',{status:413,headers});}chunks.push(value);}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
 try{await env.RC_BOOKING_PRIVATE.acceptAuthenticated(bytes,{signature:request.headers.get('x-ghl-signature'),kid:request.headers.get('x-ghl-signature-kid')});return new Response('{"ok":true}',{status:202,headers});}catch{return new Response('{"ok":false}',{status:400,headers});}
}
