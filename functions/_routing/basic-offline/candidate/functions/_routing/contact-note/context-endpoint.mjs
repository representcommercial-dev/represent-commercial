// Handler factory only; deliberately not exported by the live/inert Worker.
import {ensure,normalize} from '../intake.js';
import {registry} from '../registry.js';
import {strictJson} from './strict-json.js';
const MAX=65536;
export function createContextEndpoint({contexts,origin,enabled=false,admit=async()=>false}) {
 ensure(new URL(origin).origin===origin&&contexts,'CONTEXT_ENDPOINT_CONFIG');
 return async request=>{
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
  try{
   ensure(enabled,'CONTEXT_DISABLED',503);
   const url=new URL(request.url);
   ensure(url.origin===origin&&url.pathname==='/api/enquiry-context'&&!url.search&&request.method==='POST','CONTEXT_REQUEST',405);
   ensure(request.headers.get('origin')===origin&&request.headers.get('sec-fetch-site')==='same-origin','CONTEXT_ORIGIN',403);
   ensure(/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''),'CONTEXT_TYPE',415);
   const reader=request.body?.getReader();ensure(reader,'CONTEXT_BODY',400);let length=0,chunks=[];
   for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX){await reader.cancel();ensure(false,'CONTEXT_SIZE',413);}chunks.push(value);}
   const raw=new Uint8Array(length);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}
   const body=strictJson(new TextDecoder('utf-8',{fatal:true}).decode(raw));
   ensure(body&&Object.keys(body).every(k=>['page','form','id','fields','firstTouch','query'].includes(k)),'CONTEXT_FIELDS');
   const referer=new URL(request.headers.get('referer')||'https://invalid.test');
   ensure(referer.origin===origin&&referer.pathname===body.page,'CONTEXT_PAGE',403);
   const rule=Object.values(registry).find(r=>r.page===body.page&&r.form===body.form);
   ensure(rule&&!['referral','agreement'].includes(rule.family),'CONTEXT_SOURCE_HELD',403);
   const envelope={id:body.id,source:rule.source,fields:body.fields,...(body.firstTouch?{firstTouch:body.firstTouch}:{}),...(body.query?{query:body.query}:{})};
   normalize(envelope);
   // A same-origin header is not human authentication. Real admission/rate controls
   // must be supplied and reviewed before enabling any public endpoint.
   ensure(await admit({request,source:rule.source,id:envelope.id})===true,'CONTEXT_ADMISSION',429);
   const context=await contexts.issue(envelope);return reply(200,{context,envelope});
  }catch(e){return reply(e.status||503,{error:'CONTEXT_UNAVAILABLE'});}
 };
}
