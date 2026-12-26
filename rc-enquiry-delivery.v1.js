// Review candidate: no migrated sources until cutover/provider approval.
// An enabled source sends one durable intake request; its old CRM POST is retired.
(function(w,d){
 'use strict';if(w.rcEnquiryDelivery)return;
 var ENABLED=[]; // Build-time route allowlist; server requires its own independent allowlist.
 var receipts={},pending={};
 function source(p){return p.source_form||'';}
 function parse(body){if(typeof body==='string')return JSON.parse(body);var p={};if(body&&typeof body.forEach==='function')body.forEach(function(v,k){p[k]=String(v);});return p;}
 function json(p,status){return new Response(JSON.stringify(p),{status:status||200,headers:{'Content-Type':'application/json'}});}
 function send(url,options){
  var u=new URL(url,w.location.href),p;try{p=parse(options&&options.body);}catch(e){return Promise.reject(e);}
  var isEmail=u.origin==='https://api.web3forms.com'&&u.pathname==='/submit',isCRM=u.origin===w.location.origin&&u.pathname==='/api/website-lead';
  if(!isEmail&&!isCRM)return w.fetch(url,options);
  if(w.location.hostname!=='represent.au')return Promise.reject(new Error('Preview delivery disabled'));
  var form=null;try{form=d.querySelector('form:has([name="website_submission_id"][value="'+p.website_submission_id+'"] )');}catch(_){}
  if(!form&&d.forms&&d.forms.length===1)form=d.forms[0];
  if(w.rcEnquiryContext)p=w.rcEnquiryContext.prepare(p,form);
  if(w.rcMeasurement)w.rcMeasurement.enquiry(p);
  // QA held before every provider call, including email. It never creates a live test record.
  if((w.rcMeasurement&&w.rcMeasurement.testMode())||p.rc_test==='1')return Promise.resolve(json({success:true,ok:true,ignored:true,qa_excluded:true}));
  var key=p.website_submission_id,s=source(p);
  if(ENABLED.indexOf(s)<0)return w.fetch(url,Object.assign({},options,{body:JSON.stringify(p),headers:Object.assign({},options&&options.headers,{'Content-Type':'application/json'})}));
  if(isCRM)return Promise.resolve(json({ok:true,receipt:receipts[key]||'',state:'accepted',crm_complete:false,opportunity_created:false}));
  if(pending[key])return pending[key].then(function(r){return r.clone();});
  var fields={};Object.keys(p).forEach(function(k){if(['access_key','subject','from_name','redirect','replyto'].indexOf(k)<0)fields[k]=p[k];});
  var ft={};try{ft=w.rcAttribution?w.rcAttribution.fields():{};}catch(_){}
  pending[key]=w.fetch('/api/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:key,source:s,fields:fields,firstTouch:ft}),signal:options&&options.signal}).then(function(r){
   return r.clone().json().then(function(result){if(!r.ok||result.state!=='accepted')throw new Error('Receipt unconfirmed');receipts[key]=result.receipt;return r;});
  }).catch(function(e){delete pending[key];throw e;});
  return pending[key].then(function(r){return r.clone();});
 }
 w.rcEnquiryDelivery=Object.freeze({send:send});
})(window,document);
