import {Buffer} from 'node:buffer';
import {ensure} from '../candidate/functions/_routing/intake.js';
import {HOLD_POLICY,receiptConfig} from '../candidate/functions/_routing/contact-note/cutover.js';
import {inventory} from '../candidate/functions/_routing/contact-note/cutover-runner.js';
import {Ownership} from '../candidate/functions/_routing/contact-note/ownership.js';
import {ReceiptContexts} from '../candidate/functions/_routing/contact-note/receipt-bridge.js';
import {createGoogleArcAuthenticator,createGoogleArcReceiptBridge} from '../candidate/functions/_routing/contact-note/google-arc.mjs';
import {createContextEndpoint} from '../candidate/functions/_routing/contact-note/context-endpoint.mjs';
import {createGmailTransport} from '../candidate/functions/_routing/contact-note/gmail-transport.js';
import {createGmailSource} from '../candidate/functions/_routing/contact-note/gmail.js';
import {ContactNoteHighLevel} from '../candidate/functions/_routing/contact-note/highlevel.js';
import {createReceiptService} from '../candidate/functions/_routing/contact-note/service.js';
import {googleAccessToken,googleTxt} from './providers.mjs';
export const LOCATION='s6NVpre4Oyvxkz8UXecn';
export async function readPolicy(env){if(!env.RC_ROUTING_D1)return {...HOLD_POLICY,contextEnabled:false};const row=await env.RC_ROUTING_D1.prepare('SELECT body FROM cn_runtime_policy WHERE id=1').first();ensure(row&&typeof row.body==='string'&&row.body.length<=65536,'POLICY_NOT_INITIALISED');const p=JSON.parse(row.body);ensure(p.attributionEnabled===false&&p.locationId===LOCATION,'POLICY_SCOPE');return p;}
export function ownership(env,p,clock=Date.now){return new Ownership(env.RC_ROUTING_D1,{location:p.locationId,epoch:p.epoch,revision:p.legacyFenceRevision,clock});}
function key(env,name){const s=env[name];ensure(typeof s==='string'&&/^[A-Za-z0-9_-]{43,}$/.test(s),'ROUTING_KEY_REQUIRED');const b=Buffer.from(s,'base64url');ensure(b.length>=32&&b.toString('base64url')===s,'ROUTING_KEY_REQUIRED');return b;}
export function createProductionRuntime(env,{fetch=globalThis.fetch,clock=Date.now}={}){
 const armed=()=>env.RC_ROUTING_ARMED==='reviewed';
 const policy=async()=>armed()?readPolicy(env):{...HOLD_POLICY,contextEnabled:false};
 return Object.freeze({
  async health(){const p=await policy();return {state:armed()?'prepared':'on_hold',phase:p.phase,contextEnabled:p.contextEnabled===true,attributionEnabled:false};},
  async context(request){
   if(!armed())return new Response('Context issuance held',{status:503,headers:{'cache-control':'no-store'}});
   const p=await policy();ensure(p.contextEnabled===true&&['hold','receipt'].includes(p.phase),'CONTEXT_ON_HOLD');
   ensure(p.contextApprovalReference?.length>=8&&p.epoch?.length>=8&&Number.isInteger(p.contextValidityMs)&&p.contextValidityMs>0&&p.contextValidityMs<=86400000,'CONTEXT_POLICY');
   const contexts=new ReceiptContexts({db:env.RC_ROUTING_D1,key:key(env,'RC_CONTEXT_KEY'),epoch:p.epoch,validityMs:p.contextValidityMs,clock});
   const admit=async({request})=>{
    const current=await policy();ensure(JSON.stringify(current)===JSON.stringify(p),'CONTEXT_POLICY_CHANGED');
    const {limit,windowMs}=p.contextRate||{};ensure(Number.isInteger(limit)&&limit>0&&limit<=100&&Number.isInteger(windowMs)&&windowMs>=60000&&windowMs<=3600000,'ADMISSION_POLICY');
    const ip=request.headers.get('cf-connecting-ip');ensure(ip&&ip.length<=64,'ADMISSION_IDENTITY');
    const secret=await crypto.subtle.importKey('raw',key(env,'RC_ADMISSION_KEY'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const identity=Buffer.from(await crypto.subtle.sign('HMAC',secret,new TextEncoder().encode(p.epoch+':'+ip))).toString('hex'),window=Math.floor(clock()/windowMs);
    const row=await env.RC_ROUTING_D1.prepare('INSERT INTO cn_admission(identity,window,count) VALUES(?,?,1) ON CONFLICT(identity,window) DO UPDATE SET count=count+1 RETURNING count').bind(identity,window).first();return row.count<=limit;
   };
   return createContextEndpoint({contexts,origin:'https://represent.au',enabled:true,admit})(request);
  },
  async tick(){
   const p=await policy();if(p.phase!=='receipt')return {state:'on_hold',accepted:0,processed:0};
   receiptConfig(p,inventory,clock());ensure(p.approvalReferences.fieldMapping?.length>=8&&env.RC_GHL_SUBMISSION_FIELD_ID&&env.RC_GHL_TOKEN,'FIELD_MAPPING_UNCONFIRMED');
   ensure(env.RC_GMAIL_ACCOUNT==='nick@represent.au','MAILBOX_SCOPE');
   const owner=ownership(env,p,clock),contexts=new ReceiptContexts({db:env.RC_ROUTING_D1,key:key(env,'RC_CONTEXT_KEY'),epoch:p.epoch,validityMs:p.contextValidityMs,clock});
   const authenticator=createGoogleArcAuthenticator({mailbox:env.RC_GMAIL_ACCOUNT,resolveTxt:googleTxt({fetch}),clock});
   const bridge=createGoogleArcReceiptBridge({authenticator,contexts,mailbox:env.RC_GMAIL_ACCOUNT,recipients:p.recipients,clock});
   let token;const refresh=googleAccessToken({fetch,env});
   const request=createGmailTransport({fetch,getAccessToken:async()=>token||(token=await refresh())});
   const source=createGmailSource({request,account:env.RC_GMAIL_ACCOUNT,since:p.since,decode:bridge.decode,candidateQuery:'from:notify@web3forms.com (to:enquiries@represent.au OR to:referrals@represent.au)',isCandidate:async m=>m.payload?.headers?.some(h=>h.name.toLowerCase()==='from'&&/notify@web3forms\.com/i.test(h.value))===true});
   const adapter=new ContactNoteHighLevel({fetch:(...args)=>fetch(...args),locationId:p.locationId,token:env.RC_GHL_TOKEN,submissionFieldId:env.RC_GHL_SUBMISSION_FIELD_ID,writesEnabled:true});
   return createReceiptService({db:env.RC_ROUTING_D1,getPolicy:policy,inspectLegacyFence:()=>owner.inspect(),verifyReceipt:bridge.verifyReceipt,adapter,ownership:owner,receiptSource:source,clock}).tick();
  }
 });
}
