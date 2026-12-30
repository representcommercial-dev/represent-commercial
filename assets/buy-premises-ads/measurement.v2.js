/* Visitor measurement on normal sessions; conversions only after accepted non-QA enquiries.
   Google runs in a form-free same-origin document. Form/delivery code is unchanged. */
(function (w, d) {
  'use strict';
  var started = false, measured = Object.create(null);
  var frame = null, frameReady = false, pending = [], engagement = null;
  var pixelId = '1090298970505526';
  var origin = 'https://represent.au';
  var localQA = false;
  function normalise(value) { return String(value || '').trim().toLowerCase().replace(/[ _-]+/g, ' '); }
  function qaLabel(payload) {
    var name = payload && (payload.first_name || payload.name) || '';
    return normalise(name) === 'rc tracking check' || /\b(?:website[ _-]*qa|live[ _-]*test|test[ _-]*enquiry)\b/i.test(name);
  }
  function qaEmail(payload) {
    // Match explicit QA/test markers in the mailbox only, not the domain or substrings such as "contest".
    var email = String(payload && payload.email || '').trim().toLowerCase();
    var at = email.lastIndexOf('@');
    if (at <= 0 || at === email.length - 1) return false;
    var mailbox = email.slice(0, at);
    return /(?:^|[._+\-])(?:qa|test|testing)\d*(?:$|[._+\-])/.test(mailbox) ||
      /(?:^|[._+\-])(?:websiteqa|website[ _-]*test|measurementtest|trackingtest|formtest|qatest|testenquiry|testsubmission)\d*(?:$|[._+\-])/.test(mailbox);
  }
  function qaPayload(payload) { return qaLabel(payload) || qaEmail(payload); }
  function markQA() {
    localQA = true;
    try { w.sessionStorage.setItem('rc_measurement_test', '1'); } catch (_) {}
  }
  try {
    var query = new URLSearchParams(w.location.search);
    if (query.getAll('utm_source').some(function (v) { return normalise(v) === 'qa'; }) ||
        query.getAll('utm_medium').some(function (v) { return normalise(v) === 'tracking test'; })) markQA();
  } catch (_) {}
  function allowed() { return !localQA && !!(w.rcMeasurement && w.rcMeasurement.allowed()); }
  function script(id, src) {
    if (d.getElementById(id)) return;
    var el = d.createElement('script'); el.id = id; el.async = true; el.src = src; d.head.appendChild(el);
  }
  function pageDetails() {
    var url = new URL('/buy-business-premises-brisbane', origin), query = new URLSearchParams(w.location.search);
    ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_adgroup', 'utm_term', 'utm_content'].forEach(function (k) {
      if (query.get(k)) url.searchParams.set(k, query.get(k).slice(0, 500));
    });
    var referrer = '';
    try { var ref = new URL(d.referrer); if (/^https?:$/.test(ref.protocol)) referrer = ref.origin + ref.pathname; } catch (_) {}
    return { page_location: url.href, page_referrer: referrer, page_title: d.title };
  }
  function google(message) {
    if (!allowed()) return;
    if (frameReady && frame && frame.contentWindow) frame.contentWindow.postMessage(message, origin);
    else pending.push(message);
  }
  function start() {
    if (started || !allowed()) return;
    started = true;
    var details = pageDetails(), url = new URL('/assets/buy-premises-ads/google-visitor-frame.v2.html', origin);
    url.search = new URL(details.page_location).search;
    frame = d.createElement('iframe'); frame.id = 'bpa-google-visitor-frame';
    frame.title = 'Site measurement'; frame.tabIndex = -1; frame.setAttribute('inert', '');
    frame.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;border:0;visibility:hidden;pointer-events:none';
    frame.setAttribute('aria-hidden', 'true'); frame.src = url.href;
    frame.onload = function () {
      if (!allowed() || !frame || !frame.contentWindow) return;
      frameReady = true;
      frame.contentWindow.postMessage({ type: 'rc-bpa-init', details: details }, origin);
      pending.splice(0).forEach(function (m) { google(m); });
      try { if (!engagement && w.RCCampaignEngagement) {
        engagement = w.RCCampaignEngagement.create({ window: w, document: d, allowed: allowed,
          send: function (metrics) {
            if (!allowed() || !frameReady || !frame || !frame.contentWindow) return false;
            try {
              var receiver = frame.contentWindow.rcCampaignFrameMetrics;
              return !!receiver && receiver.accept(w, { type: 'rc-bpa-metrics', kind: metrics.kind, ms: metrics.ms, seq: metrics.seq }) === true;
            } catch (_) { return false; }
          } });
        engagement.start();
      } } catch (_) { /* Metrics must never affect enquiry delivery. */ }
    };
    d.body.appendChild(frame);
    if (!w.fbq) {
      var fb = function () { fb.callMethod ? fb.callMethod.apply(fb, arguments) : fb.queue.push(arguments); };
      fb.push = fb; fb.loaded = true; fb.version = '2.0'; fb.queue = [];
      w.fbq = fb; if (!w._fbq) w._fbq = fb;
    }
    w.fbq('set', 'autoConfig', false, pixelId); // Before init: no automatic submit/button events.
    w.fbq('init', pixelId); w.fbq('track', 'PageView');
    script('bpa-meta', 'https://connect.facebook.net/en_US/fbevents.js');
  }
  function stopGoogleForQA() {
    markQA();
    if (engagement) engagement.stop();
    pending = [];
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: 'rc-bpa-qa-stop' }, origin);
    if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
    frame = null; frameReady = false;
    try { if (w.fbq) w.fbq('consent', 'revoke'); } catch (_) {}
  }
  w.RCPremisesAdsMeasurement = Object.freeze({
    snapshot: function (snap) {
      try {
        if (qaPayload(snap && snap.payload)) stopGoogleForQA();
        var attr = w.rcAttribution ? w.rcAttribution.fields() : {}, p = Object.assign({}, snap.payload);
        ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_adgroup', 'utm_term', 'utm_content', 'landing_page', 'referrer'].forEach(function (k) {
          if (typeof attr[k] === 'string' && attr[k]) p[k] = attr[k].slice(0, k === 'referrer' ? 1000 : 500);
        });
        return Object.freeze({ id: snap.id, payload: Object.freeze(p) });
      } catch (_) { return snap; }
    },
    accepted: function (snap) {
      try {
        var gate = w.rcMeasurement, outcome = d.querySelector('#quiz[data-state=success]');
        if (!snap || !snap.payload || !gate || !outcome || measured[snap.id]) return;
        if (!/^bp-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(snap.id) || snap.payload.website_submission_id !== snap.id) return;
        gate.enquiry(snap.payload);
        if (!allowed() || qaPayload(snap.payload)) { stopGoogleForQA(); return; }
        measured[snap.id] = true;
        if (!gate.once('bpa_accepted', snap.id)) return;
        start();
        if (engagement) engagement.flush();
        try { google({ type: 'rc-bpa-conversion', id: snap.id }); } catch (_) {}
        try { if (w.rcEvents) w.rcEvents.enquirySuccess(snap.payload); } catch (_) {}
      } catch (_) { /* Measurement failure never changes enquiry delivery. */ }
    }
  });
  try { start(); } catch (_) { /* Visitor tracking must never prevent form initialization. */ }
})(window, document);
