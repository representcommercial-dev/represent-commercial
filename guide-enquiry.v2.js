// Guide enquiry controller adapted from the existing working management-switch form.
// Exact production hostname required. Local staging never sends.
(function () {
  var PREVIEW_ONLY = location.hostname !== 'represent.au';
  var form = document.getElementById('guide-form');
  var done = document.getElementById('guide-done');
  var errEl = document.getElementById('guide-err');
  var pv = document.getElementById('guide-preview');
  if (!form || !done) return;
  var STREAM = form.querySelector('[name="form_stream"]').value;
  // First-touch attribution (rc-attribution.v1.js) is canonical; never overwritten by this page.
  try {
    var raw = window.rcAttribution ? window.rcAttribution.fields() : {};
    var attr = window.RCURLData ? window.RCURLData.fields(raw) : {};
    Object.keys(attr).forEach(function (k) { var f = form.querySelector('[name="' + k + '"]'); if (f && attr[k]) f.value = attr[k]; });
  } catch (e) {}
  // Entry point: checklist invitation, else a direct submission at the article end.
  var cta = form.querySelector('[name="cta_clicked"]');
  cta.value = STREAM + ':end';
  Array.prototype.forEach.call(document.querySelectorAll('a[href="#guide-enquiry"][data-cta]'), function (a) {
    a.addEventListener('click', function () {
      cta.value = a.getAttribute('data-cta');
      setTimeout(function () { var n = document.getElementById('guide-first'); if (n) { try { n.focus({ preventScroll: true }); } catch (e) {} } }, 500);
    });
  });
  var btn = form.querySelector('.form-submit');
  var LABEL = btn.textContent;
  var FAIL = 'We could not send your enquiry. Your details are still here. Please try again, or call Nick on <a href="tel:+61401825999">0401 825 999</a>.';
  var UNCERTAIN = 'We could not confirm that your enquiry was received. It may have been. Your details are still here. Please call Nick on <a href="tel:+61401825999">0401 825 999</a> before sending it again.';
  var sent = false;
  // Proposed reporting-only event. No Ads conversion label, import or key-event
  // setting is added here. Account-side rules still require a separate review.
  function reportAccepted(payload) {
    try {
      var gate = window.rcMeasurement;
      if (!gate) return;
      gate.enquiry(payload);
      if (!gate.allowed() || typeof window.gtag !== 'function' ||
          !/^[a-z0-9][a-z0-9-]{0,79}$/.test(STREAM) ||
          !/^[A-Za-z0-9._-]{8,128}$/.test(payload.website_submission_id) ||
          !gate.once('guide_ga4_accepted', payload.website_submission_id)) return;
      // Explicit GA4 routing; never reuse the existing imported buyer event.
      // Submission ID is used locally for deduplication, never sent to GA4.
      window.gtag('event', 'guide_enquiry_accepted', {
        send_to: 'G-D0RB6DF7H3', form_stream: STREAM
      });
    } catch (e) { /* Reporting must not interrupt confirmation or CRM delivery. */ }
  }
  function focusMessage(el) { el.setAttribute('tabindex', '-1'); try { el.focus({ preventScroll: true }); } catch (e) {} }
  function fail(m) { btn.disabled = false; btn.textContent = LABEL; if (pv) pv.style.display = 'none'; errEl.innerHTML = m; errEl.style.display = 'block'; focusMessage(errEl); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (btn.disabled || sent) return;
    errEl.style.display = 'none';
    Array.prototype.forEach.call(form.querySelectorAll('input[required], textarea[required]'), function (f) { if (typeof f.value === 'string' && f.value.trim() === '') f.value = ''; });
    if (!form.reportValidity()) return;
    if (PREVIEW_ONLY) { pv.textContent = 'Preview only. Your entries have not been sent or saved.'; pv.style.display = 'block'; return; }
    btn.disabled = true; btn.textContent = 'Sending…';
    if (pv) { pv.textContent = 'Sending your enquiry…'; pv.style.display = 'block'; focusMessage(pv); }
    var confirmed = false;
    var submission = form.querySelector('[name="website_submission_id"]');
    if (!submission.value) {
      submission.value = (window.crypto && typeof window.crypto.randomUUID === 'function')
        ? window.crypto.randomUUID()
        : 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12);
    }
    var payload = {};
    new FormData(form).forEach(function (v, k) { payload[k] = typeof v === 'string' ? v.trim() : v; });
    payload.name = [payload.first_name, payload.last_name].filter(Boolean).join(' ');
    payload.replyto = payload.email;
    var controller = ('AbortController' in window) ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
    (window.rcEnquiryDelivery ? window.rcEnquiryDelivery.send : fetch)('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(window.rcEnquiryContext ? window.rcEnquiryContext.prepare(payload, form) : payload),
      signal: controller ? controller.signal : undefined
    }).then(function (r) {
      var type = r.headers.get('content-type') || '';
      if (!r.ok || type.indexOf('application/json') === -1) throw new Error('unexpected response');
      return r.json();
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!(res && res.success === true)) { fail(FAIL); return; }
      confirmed = true; sent = true;
      if (window.rcEvents) { try { window.rcEvents.enquirySuccess(payload); } catch (e) {} }
      reportAccepted(payload);
      if (pv) pv.style.display = 'none';
      form.style.display = 'none';
      done.style.display = 'block';
      done.setAttribute('role', 'status');
      try { done.focus({ preventScroll: true }); } catch (e) {}
      // Existing HighLevel endpoint; service route comes from fixed page configuration. Never undoes email acceptance.
      var crmPayload = {};
      Object.keys(payload).forEach(function (k) {
        if (['access_key', 'subject', 'from_name', 'replyto', 'botcheck'].indexOf(k) === -1) crmPayload[k] = payload[k];
      });
      crmPayload.opportunity_type = form.getAttribute('data-opportunity-type');
      try {
        (window.rcEnquiryDelivery ? window.rcEnquiryDelivery.send : fetch)('/api/website-lead', {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(crmPayload),
          keepalive: true
        }).then(function (r) {
          if (!r.ok) throw new Error('CRM handoff failed');
          return r.json();
        }).then(function (crm) {
          if (!crm || crm.ok !== true) throw new Error('CRM handoff unconfirmed');
        }).catch(function (crmErr) {
          console.error('Represent CRM handoff:', crmErr);
        });
      } catch (crmErr) { console.error('Represent CRM handoff:', crmErr); }
      // The existing Meta/Clarity hook and proposed GA4 report run only after acceptance.
      // Google Ads/ChatGPT conversion routing remains unconfigured and undecided.
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      if (confirmed) { console.error('Post-submit step failed:', err); return; }
      fail(UNCERTAIN);
    });
  });
})();
