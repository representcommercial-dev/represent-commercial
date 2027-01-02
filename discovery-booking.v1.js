// Booking engagement only. Only forward the fixed referral campaign. Never infer booking success.
(function(w,d){
 'use strict';
 var permanent='https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr';
 // Draft preview only: never test against the live calendar.
 if(w.location.hostname.endsWith('.represent-commercial.pages.dev')){
  permanent='https://api.leadconnectorhq.com/widget/booking/6AEvBZVnHnvnGF5QhYqR';
 }
 function calendarUrl(){
  try{
   var t=w.rcAttribution.lastTouch();
   if(t.utm_source==='referral_partner' && t.utm_campaign==='premises_guide' &&
      (t.utm_medium==='qr'||t.utm_medium==='pdf')){
    return permanent+'?utm_source=referral_partner&utm_medium='+t.utm_medium+'&utm_campaign=premises_guide';
   }
  }catch(err){/* Storage unavailable: keep the ordinary calendar. */}
  return permanent;
 }
 var destination=calendarUrl();
 var fallback=d.querySelector('a[data-discovery-call="calendar-fallback"]');
 if(fallback)fallback.href=destination;
 var placements=['home-hero','home-close','buy-hero','lease-hero','contact','calculator','guide','calendar-load','calendar-fallback'];
 var sent={};
 function measure(name,placement){
  var m=w.rcMeasurement;
  if(!m||!m.allowed()||typeof w.gtag!=='function'||placements.indexOf(placement)<0)return;
  if(name!=='discovery_call_click'&&name!=='discovery_call_start')return;
  var key=name+':'+placement;
  if(sent[key])return;sent[key]=true;
  // Never read inputs, storage, referrers, query parameters or campaign identifiers.
  // Override automatic URL metadata to avoid carrying incoming URL data in these events.
  w.gtag('event',name,{send_to:'G-D0RB6DF7H3',booking_calendar:'premises-discovery',booking_placement:placement,page_location:w.location.origin+w.location.pathname,page_referrer:''});
 }
 d.addEventListener('click',function(e){
  if(!e.isTrusted||!e.target||!e.target.closest)return;
  var a=e.target.closest('a[data-discovery-call]');if(!a)return;
  var u;try{u=new URL(a.href,w.location.href);}catch(err){return;}
  if(!((u.origin===w.location.origin&&u.pathname==='/book-a-call'&&!u.search&&!u.hash)||u.href===destination))return;
  measure('discovery_call_click',a.getAttribute('data-discovery-call'));
 });
 var button=d.getElementById('discovery-load'),slot=d.getElementById('discovery-calendar'),status=d.getElementById('discovery-status');
 if(!button||!slot)return;
 button.addEventListener('click',function(e){
  if(!e.isTrusted||slot.querySelector('iframe'))return;
  // HighLevel reads the parent page URL when the embed starts.
  // Expose only the approved tags, after first-party attribution has run.
  if(destination!==permanent){
   try{
    var parentUrl=new URL(w.location.href);
    parentUrl.search=new URL(destination).search;
    w.history.replaceState(w.history.state,'',parentUrl.href);
   }catch(err){/* Keep direct booking available. */}
  }
  measure('discovery_call_start','calendar-load');
  button.disabled=true;status.textContent='Loading available times…';
  function mount(){
   if(slot.querySelector('iframe'))return;
   var frame=d.createElement('iframe');frame.src=destination;
   frame.title='Book a Premises Discovery Call';frame.id=permanent.split('/').pop()+'_1797601050016';
   frame.style.cssText='width:100%;border:none;';frame.referrerPolicy='no-referrer';
   // Register the vendor message/resizer handlers BEFORE the calendar can load from cache.
   slot.appendChild(frame);
   try{if(typeof w.iFrameResize==='function')w.iFrameResize({checkOrigin:true,scrolling:true,autoResize:true,heightCalculationMethod:'offset'},frame);}catch(err){/* Native iframe scrolling and fallback remain available. */}
   button.hidden=true;status.textContent='Choose a time in the calendar below. Nick will call the number you provide.';status.focus();
  }
  var existing=d.getElementById('discovery-embed-script');
  if(existing){if(existing.dataset.ready==='true')mount();return;}
  var script=d.createElement('script');script.id='discovery-embed-script';script.src='https://link.msgsndr.com/js/form_embed.js';script.defer=true;
  script.onload=function(){script.dataset.ready='true';mount();};
  script.onerror=function(){button.disabled=false;status.textContent='The calendar could not load here. Please use the direct booking link below.';script.remove();status.focus();};
  d.body.appendChild(script);
 });
 // No postMessage handler: iframe loads, resize messages and clicks cannot confirm a booking.
 // discovery_call_booked is intentionally NOT emitted until an authenticated server-side
 // confirmation + idempotency + downstream QA exclusion path is separately approved and verified.
})(window,document);
