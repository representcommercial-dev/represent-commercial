// HELD BUILD. Change only in a separately authorised activation release.
(function(w,d){
 'use strict';var ENABLED=false;
 if(!ENABLED)return;
 var nativeFetch=w.fetch.bind(w),delivery;
 w.fetch=function(input,options){
  var u=new URL(typeof input==='string'?input:input.url,w.location.href);
  var scoped=(u.origin==='https://api.web3forms.com'&&u.pathname==='/submit')||(u.origin===w.location.origin&&u.pathname==='/api/website-lead');
  if(!scoped)return nativeFetch(input,options);
  if(w.location.origin!=='https://represent.au')return Promise.reject(Error('PREVIEW_DELIVERY_HELD'));
  if(!delivery)delivery=Promise.all([import('./client.mjs'),import('./sources.mjs')]).then(function(modules){return modules[0].install({window:w,document:d,inventory:modules[1].sources,nativeFetch:nativeFetch});});
  return delivery.then(function(send){return send(input,options);});
 };
})(window,document);
