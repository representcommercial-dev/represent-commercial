// Fixed read-only transport. Tokens are injected; no credential file, cron or live binding.
import {ensure} from '../intake.js';
export function createGmailTransport({fetch,getAccessToken}) {
 ensure(typeof fetch==='function'&&typeof getAccessToken==='function','GMAIL_TRANSPORT_CONFIG');
 return async function request(path,params={}) {
  ensure(typeof path==='string'&&(path==='/profile'||path==='/history'||path==='/messages'||/^\/messages\/[A-Za-z0-9_-]{1,128}$/.test(path)),'GMAIL_READ_PATH');
  const allowed=path==='/profile'?[]:path==='/history'?['startHistoryId','historyTypes','maxResults','pageToken']:path==='/messages'?['q','maxResults','includeSpamTrash','pageToken']:['format','metadataHeaders'];
  ensure(params&&typeof params==='object'&&!Array.isArray(params)&&Object.keys(params).every(k=>allowed.includes(k)),'GMAIL_READ_PARAMS');
  if(path.startsWith('/messages/'))ensure(['metadata','raw'].includes(params.format),'GMAIL_READ_FORMAT');
  const url=new URL('https://gmail.googleapis.com/gmail/v1/users/me'+path);
  for(const [key,value]of Object.entries(params)){
   const values=Array.isArray(value)?value:[value];ensure(!Array.isArray(value)||key==='metadataHeaders','GMAIL_READ_PARAMS');
   for(const v of values){ensure(['string','number','boolean'].includes(typeof v)&&String(v).length<=2048,'GMAIL_READ_PARAMS');url.searchParams.append(key,String(v));}
  }
  const token=await getAccessToken();ensure(typeof token==='string'&&token.length>0&&!/[\r\n]/.test(token),'GMAIL_TOKEN_REQUIRED');
  return fetch(url.toString(),{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 };
}
