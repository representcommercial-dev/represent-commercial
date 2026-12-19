// Non-marketing enquiry envelope. No new storage, fetches, CRM writers or events.
(function (w, d) {
  'use strict';
  if (w.rcEnquiryContext) return;
  var states = new WeakMap(), byId = {};
  function get(p,k) { return String((p && typeof p.get === 'function' ? p.get(k) : p && p[k]) || '').trim(); }
  function set(p,k,v) { if (!v) return; if (typeof p.set === 'function') p.set(k,v); else p[k]=v; }
  function origin(v) { try { var u=new URL(v); return /^https?:$/.test(u.protocol) ? u.origin : ''; } catch (_) { return ''; } }
  function source(v) {
    var h=''; try { h=new URL(v).hostname.toLowerCase(); } catch (_) { return ''; }
    var groups={ChatGPT:['chatgpt.com','chat.openai.com'],Claude:['claude.ai'],Perplexity:['perplexity.ai'],Gemini:['gemini.google.com'],Copilot:['copilot.microsoft.com']};
    for(var name in groups) if(groups[name].some(function(x){return h===x || h.endsWith('.'+x);})) return name;
    return '';
  }
  function prepare(p,form) {
    if (!p || typeof p!=='object') return p;
    var id=get(p,'website_submission_id'), state=(form && states.get(form)) || (id && byId[id]);
    if(!state) { state={id:id || (w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() : 'web-'+Date.now()+'-'+Math.random().toString(36).slice(2)),at:new Date().toISOString()}; if(form)states.set(form,state); byId[state.id]=state; }
    set(p,'website_submission_id',id || state.id);
    set(p,'submission_timestamp',get(p,'submission_timestamp') || state.at);
    var path=w.location.pathname.replace(/\.html$/,'') || '/';
    set(p,'submission_page',path);
    set(p,'source_form',path+'#'+(form && form.id || 'enquiry'));
    try { if(w.rcMeasurement && w.rcMeasurement.testMode())set(p,'rc_test','1'); } catch (_) {}
    var a={}; try { a=w.rcAttribution ? w.rcAttribution.fields() : {}; } catch (_) {}
    ['gclid','utm_source','utm_medium','utm_campaign','utm_adgroup','utm_term','utm_content','landing_page'].forEach(function(k){if(a[k])set(p,k,a[k]);});
    set(p,'landing_page',get(p,'landing_page') || path);
    var ref=origin(a.referrer || get(p,'referrer'));
    if(ref) {set(p,'referrer',ref);set(p,'original_referrer_host',new URL(ref).hostname);set(p,'original_source_classification',source(ref));}
    return p;
  }
  w.rcEnquiryContext=Object.freeze({prepare:prepare,aiSource:source});
  d.addEventListener('reset',function(e){if(e.target)states.delete(e.target);},true);
  // FormData(form), including the formdata event, receives the same fields while JS is running.
  d.addEventListener('formdata',function(e){if(e.target && e.target.tagName==='FORM')prepare(e.formData,e.target);},true);
  // JS-enabled preview defence. Without JS, the native Web3Forms fallback still exists.
  d.addEventListener('submit',function(e){
    if(w.location.hostname==='represent.au')return;
    e.preventDefault();e.stopImmediatePropagation();
    var form=e.target, message=form.querySelector('[role="alert"],.form-status,[id$="-err"]');
    if(!message){message=d.createElement('p');message.setAttribute('role','status');form.appendChild(message);}
    message.textContent='Preview only. Nothing was sent.';
  },true);
})(window,document);
