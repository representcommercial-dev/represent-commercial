import {ensure} from '../candidate/functions/_routing/intake.js';
import {boundedJSON} from '../candidate/functions/_routing/contact-note/bounded-json.js';
export function googleAccessToken({fetch,env}){
 return async()=>{
  for(const k of ['RC_GOOGLE_CLIENT_ID','RC_GOOGLE_CLIENT_SECRET','RC_GMAIL_REFRESH_TOKEN'])ensure(typeof env[k]==='string'&&env[k].length>0,'GMAIL_SECRET_REQUIRED');
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:env.RC_GOOGLE_CLIENT_ID,client_secret:env.RC_GOOGLE_CLIENT_SECRET,refresh_token:env.RC_GMAIL_REFRESH_TOKEN}).toString(),signal:AbortSignal.timeout(15000)});
  ensure(r.ok,'GMAIL_REFRESH_UNCONFIRMED');const x=await boundedJSON(r,16384);
  ensure(x.token_type==='Bearer'&&typeof x.access_token==='string'&&x.access_token.length>0,'GMAIL_TOKEN_SCHEMA');
  if(x.scope)ensure(x.scope.split(' ').every(s=>s==='https://www.googleapis.com/auth/gmail.readonly'),'GMAIL_SCOPE_CHANGED');
  return x.access_token;
 };
}
export function googleTxt({fetch}){
 return async(name,type)=>{
  ensure(type==='TXT'&&/^[a-z0-9_-]{1,63}\._domainkey\.google\.com$/i.test(name),'DNS_SCOPE');
  const u=new URL('https://dns.google/resolve');u.search=new URLSearchParams({name,type:'TXT',cd:'false',edns_client_subnet:'0.0.0.0/0'}).toString();
  const r=await fetch(u.toString(),{method:'GET',redirect:'error',headers:{Accept:'application/dns-json'},signal:AbortSignal.timeout(5000)});ensure(r.ok,'DNS_UNCONFIRMED');const x=await boundedJSON(r,32768);
  ensure(x.Status===0&&x.TC!==true&&Array.isArray(x.Answer),'DNS_UNCONFIRMED');
  const records=x.Answer.filter(a=>a.type===16&&a.name.replace(/\.$/,'').toLowerCase()===name.toLowerCase()).map(a=>{
   ensure(typeof a.data==='string'&&a.data.length<=8192,'DNS_RECORD');const chunks=a.data.match(/"[^"\\]*"/g);ensure(chunks&&chunks.join(' ')===a.data.trim(),'DNS_TXT_FORMAT');return chunks.map(t=>JSON.parse(t));
  });ensure(records.length===1,'DNS_KEY_COUNT');return records;
 };
}
