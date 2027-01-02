import {ensure} from '../intake.js';
export async function boundedJSON(response,maxBytes=262144){
 ensure(response?.body?.getReader,'PROVIDER_BODY_UNCONFIRMED');
 const declared=response.headers.get('content-length');ensure(!declared||/^\d+$/.test(declared)&&Number(declared)<=maxBytes,'PROVIDER_BODY_TOO_LARGE');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;ensure(size<=maxBytes,'PROVIDER_BODY_TOO_LARGE');chunks.push(value);}}
 catch(e){try{await reader.cancel();}catch{}throw e;}
 const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));}catch{throw Error('PROVIDER_JSON_UNCONFIRMED');}
}
