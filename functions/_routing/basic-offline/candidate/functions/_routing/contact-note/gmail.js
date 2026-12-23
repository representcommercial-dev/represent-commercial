import {Buffer} from 'node:buffer';
// Read-only adapter. The authorised credential transport must be injected; no token or live wiring here.
import {ensure,sha} from '../intake.js';
import {boundedJSON} from './bounded-json.js';
import {ReceiptRejected,shaBytes} from './receipt-bridge.js';
export class HistoryExpired extends Error {constructor(){super('GMAIL_HISTORY_EXPIRED');}}
const history=s=>typeof s==='string'&&/^\d{1,40}$/.test(s);
const messageId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
export function createGmailSource({request,account,since,decode,candidateQuery,isCandidate}){
  ensure(typeof request==='function'&&typeof decode==='function'&&typeof isCandidate==='function'&&typeof candidateQuery==='string'&&candidateQuery.length>0&&candidateQuery.length<=512&&account&&Number.isSafeInteger(since),'GMAIL_CONFIG');
  let bound=false;
  async function get(path,params={}){const r=await request(path,params);if(r?.status===404&&path==='/history')throw new HistoryExpired();ensure(r?.ok===true,'GMAIL_READ_UNCONFIRMED');return boundedJSON(r);}
  async function bind(){if(!bound){const p=await get('/profile');ensure(p.emailAddress?.toLowerCase()===account.toLowerCase(),'MAILBOX_BINDING_MISMATCH');bound=true;}}
  async function record(id){
    ensure(messageId(id),'GMAIL_MESSAGE_ID');const metadata=await get('/messages/'+id,{format:'metadata'});
    ensure(metadata.id===id&&typeof metadata.internalDate==='string'&&/^\d{1,16}$/.test(metadata.internalDate),'GMAIL_MESSAGE_SCHEMA');
    if(Number(metadata.internalDate)<since)return {disposition:'outside_boundary',messageId:id};
    if(!await isCandidate(metadata))return {disposition:'excluded',messageId:id};
    if(Number.isInteger(metadata.sizeEstimate)&&metadata.sizeEstimate>131072)return {disposition:'quarantine',messageId:id,messageDigest:await sha(id+':size:'+metadata.sizeEstimate),reason:'RECEIPT_RAW_TOO_LARGE'};
    let r;try{r=await get('/messages/'+id,{format:'raw'});}catch(e){if(e.message==='PROVIDER_BODY_TOO_LARGE')return {disposition:'quarantine',messageId:id,messageDigest:await sha(id+':raw-read-limit'),reason:'RECEIPT_RAW_TOO_LARGE'};throw e;}
    ensure(r.id===id&&typeof r.raw==='string'&&r.raw.length<=180000&&/^[A-Za-z0-9_-]+={0,2}$/.test(r.raw),'GMAIL_MESSAGE_SCHEMA');
    ensure(typeof r.internalDate==='string'&&/^\d{1,16}$/.test(r.internalDate),'GMAIL_MESSAGE_TIME');
    const receivedAt=Number(r.internalDate);ensure(Number.isSafeInteger(receivedAt),'GMAIL_MESSAGE_TIME');
    if(receivedAt<since)return {disposition:'outside_boundary',messageId:id};
    const raw=Uint8Array.from(Buffer.from(r.raw,'base64url'));
    try{return await decode({mailbox:account,messageId:id,receivedAt,labels:r.labelIds||[],raw});}
    catch(e){if(e instanceof ReceiptRejected)return {disposition:'quarantine',messageId:id,messageDigest:await shaBytes(raw),reason:e.code};throw e;}
  }
  function state(checkpoint){
    if(!checkpoint)return null;let c;try{c=JSON.parse(checkpoint);}catch{throw Error('GMAIL_CHECKPOINT_SCHEMA');}
    ensure(c?.v===1&&c.account===account&&c.since===since&&['bootstrap','history'].includes(c.mode)&&history(c.highWater)&&Array.isArray(c.seen)&&c.seen.length<=100&&c.seen.every(x=>typeof x==='string'),'GMAIL_CHECKPOINT_SCHEMA');
    ensure(c.token===null||typeof c.token==='string'&&c.token.length<=1024,'GMAIL_CHECKPOINT_SCHEMA');
    return c;
  }
  return Object.freeze({async list({checkpoint,limit=20}){
    ensure(Number.isInteger(limit)&&limit>0&&limit<=20,'GMAIL_BATCH_LIMIT');await bind();
    let c=state(checkpoint);
    if(!c){const p=await get('/profile');ensure(history(p.historyId),'GMAIL_HISTORY_ID');c={v:1,account,since,mode:'bootstrap',highWater:p.historyId,token:null,seen:[]};}
    const q=c.mode==='bootstrap'?{q:'('+candidateQuery+') after:'+Math.max(0,Math.floor(since/1000)-1),maxResults:1,includeSpamTrash:true,...(c.token?{pageToken:c.token}:{})}:{startHistoryId:c.highWater,historyTypes:'messageAdded',maxResults:1,...(c.token?{pageToken:c.token}:{})};
    const page=c.pending?{}:await get(c.mode==='bootstrap'?'/messages':'/history',q);
    ensure(page&&typeof page==='object'&&!Array.isArray(page),'GMAIL_PAGE_SCHEMA');
    const ids=c.mode==='bootstrap'?(page.messages||[]).map(x=>x.id):[...new Set((page.history||[]).flatMap(h=>(h.messagesAdded||[]).map(x=>x.message?.id)))];
    ensure(ids.every(messageId)&&ids.length<=100,'GMAIL_PAGE_SCHEMA');
    const seen=new Set(c.seen);if(!c.pending){ensure(c.token===null||!seen.has(c.token),'GMAIL_REPEATED_CURSOR');if(c.token)seen.add(c.token);}
    const next=page.nextPageToken;
    ensure(next===undefined||typeof next==='string'&&next&&next.length<=1024&&!seen.has(next),'GMAIL_REPEATED_CURSOR');
    // A single history record can contain many messages: retain its complete ID set and offset.
    const queued=c.pending||ids,offset=c.offset||0;
    ensure(Array.isArray(queued)&&queued.every(messageId)&&queued.length<=100&&Number.isInteger(offset)&&offset>=0&&offset<=queued.length,'GMAIL_CHECKPOINT_SCHEMA');
    // Do not use freshly returned page data when resuming a partially consumed page.
    const hasPending=Array.isArray(c.pending),actualNext=hasPending?c.pageNext:(next||null),actualHigh=hasPending?c.pageHigh:page.historyId;
    const items=[];
    for(const id of queued.slice(offset,offset+limit))items.push(await record(id));
    let out={...c,seen:[...seen]};
    if(offset+limit<queued.length)out={...out,pending:queued,offset:offset+limit,pageNext:actualNext,pageHigh:actualHigh||null};
    else if(actualNext)out={v:1,account,since,mode:c.mode,highWater:c.highWater,token:actualNext,seen:[...seen]};
    else {const high=c.mode==='bootstrap'?c.highWater:actualHigh;ensure(history(high)&&BigInt(high)>=BigInt(c.highWater),'GMAIL_HISTORY_ID');out={v:1,account,since,mode:'history',highWater:high,token:null,seen:[]};}
    const nextCheckpoint=JSON.stringify(out);ensure(nextCheckpoint.length<=16384,'GMAIL_CHECKPOINT_BUDGET');return {items,complete:true,nextCheckpoint};
  }});
}
