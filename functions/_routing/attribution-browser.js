import {advance,legacyFirst,legacyFields,freezeAttribution,isDiagnostic,FIRST_TTL,SESSION_TTL} from './attribution.js';
// Candidate entry only. Not loaded by any HTML and never enabled by a URL flag.
export function createAttributionClient({local,session,context,consent,clock=Date.now}){
 let state=null,blocked=false;const read=(s,k)=>{try{return JSON.parse(s.getItem(k)||'null');}catch{return null;}};
 const write=(s,k,v)=>{try{s.setItem(k,JSON.stringify(v));}catch{}};
 const clearSession=()=>{state=null;for(const k of ['rc_attr','rc_attr_v2'])try{session.removeItem(k);}catch{}};
 const clear=()=>{clearSession();try{local.removeItem('rc_ft');}catch{}};
 function permitted(){return !blocked&&consent()===true;}
 function start({continuity=false}={}){
  const c=context();if(isDiagnostic({query:new URL(c.url).search,environment:c.environment||'production'}))blocked=true;
  if(!permitted()){clear();return null;}
  const old=read(session,'rc_attr_v2');state=advance(old,{...c,now:clock(),consent:true,continuity});
  if(!state){clear();return null;}
  const first=legacyFirst(read(local,'rc_ft'),clock());if(first)state.first=first;
  write(local,'rc_ft',{...legacyFields(state.first),ts:state.first.at,direct:state.first.reporting.channel==='direct_unknown'});
  write(session,'rc_attr',legacyFields(state.current));write(session,'rc_attr_v2',state);return structuredClone(state);
 }
 function active(){
  const now=clock();
  if(!permitted()){clear();return null;}
  // Session expiry must not erase a still-valid 90-day first touch. Repeated
  // reads after expiry also leave it intact; explicit withdrawal/QA clears both.
  if(!state){const first=read(local,'rc_ft');if(first&&!legacyFirst(first,now))clear();else clearSession();return null;}
  if(now<state.first.at||now-state.first.at>=FIRST_TTL){clear();return null;}
  if(now<state.lastActivity||now-state.lastActivity>=SESSION_TTL){clearSession();return null;}
  return state;
 }
 return Object.freeze({start,withdraw:clear,markQA(){blocked=true;clear();},
  firstTouch(){return active()?{...legacyFields(state.first),ts:state.first.at}:null;},
  lastTouch(){return active()?legacyFields(state.current):{};},
  fields(){return active()?legacyFields(state.first):{};},
  freeze(details){return freezeAttribution(active(),{...details,now:clock(),consent:permitted(),qa:blocked});}
 });
}
if(typeof window!=='undefined'&&window.RC_ATTRIBUTION_V2_ENABLED===true&&typeof window.rcPrivacy?.analyticsConsent==='function'){
 const safeStorage=name=>{try{return window[name];}catch{return {getItem(){return null;},setItem(){},removeItem(){}};}};
 const client=createAttributionClient({local:safeStorage('localStorage'),session:safeStorage('sessionStorage'),consent:()=>window.rcPrivacy.analyticsConsent()===true,context:()=>({url:location.href,referrer:document.referrer})});
 client.start();window.rcAttribution=client;
}
