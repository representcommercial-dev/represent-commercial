/* Referral resource engagement only. No lead, booking or CRM writes. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else factory(root, root.document);
})(typeof window === 'undefined' ? null : window, function (w, d) {
  'use strict';
  var canonical = 'https://represent.au/referral-partners';
  var scenarios = [
    ['expiry', 'lease-expiry', '/how-far-before-my-commercial-lease-expires-should-i-start-looking'],
    ['renew', 'lease-expiry', '/renew-or-relocate-commercial-premises-brisbane'],
    ['move', 'lease-expiry', '/tenant-representation'],
    ['make-good', 'lease-expiry', '/commercial-lease-make-good-negotiation-brisbane'],
    ['rent-rise', 'lease-terms', '/rent-review'],
    ['offers', 'lease-terms', '/how-to-compare-commercial-lease-offers'],
    ['before-signing', 'lease-terms', '/commercial-lease-negotiation-checklist-brisbane'],
    ['outgrown', 'growth', '/how-do-i-find-commercial-premises-for-my-business-in-brisbane'],
    ['new-site', 'growth', '/tenant-representation'],
    ['move-cost', 'growth', '/renewal-vs-relocation'],
    ['lease-buy', 'buying', '/lease-vs-buy'],
    ['landlord-sale', 'buying', '/can-i-buy-the-building-my-business-rents'],
    ['buy-search', 'buying', '/buyers-agency-owner-occupiers'],
    ['purchase', 'buying', '/how-to-negotiate-commercial-property-purchase-brisbane']
  ];
  var lookup = Object.create(null);
  scenarios.forEach(function (s) { lookup[s[0]] = s; });

  // Entry medium describes this page entry, never stale session attribution.
  function entryMedium(search) {
    try {
      var q = new URLSearchParams(search);
      if (['utm_source', 'utm_medium', 'utm_campaign'].some(function (key) { return q.getAll(key).length !== 1; })) return 'other';
      if (q.get('utm_source') !== 'referral_partner' || q.get('utm_campaign') !== 'premises_guide') return 'other';
      return ['qr', 'pdf'].indexOf(q.get('utm_medium')) >= 0 ? q.get('utm_medium') : 'other';
    } catch (e) { return 'other'; }
  }
  function payload(name, values, medium) {
    values = values || {};
    var p = {send_to: 'G-D0RB6DF7H3', entry_medium: ['qr', 'pdf'].indexOf(medium) >= 0 ? medium : 'other', page_location: canonical, page_referrer: ''};
    if (name === 'referral_scenario_open' || name === 'referral_resource_click') {
      var s = lookup[values.scenario_id];
      if (!s) return null;
      p.scenario_id = s[0]; p.section_id = s[1]; p.placement = 'scenario';
      if (name === 'referral_resource_click') p.resource_path = s[2];
    } else if (name === 'referral_contact_click') {
      if (['introduction', 'email', 'telephone', 'booking'].indexOf(values.contact_method) < 0 ||
          ['hero', 'close', 'contact-details', 'header', 'footer'].indexOf(values.placement) < 0) return null;
      p.contact_method = values.contact_method; p.placement = values.placement;
    } else return null;
    return p;
  }
  var api = {entryMedium: entryMedium, payload: payload, scenarios: scenarios};
  if (!w || !d) return api;
  if (w.__rcReferralPartnersV1 || !d.getElementById('referral-partners')) return api;
  w.__rcReferralPartnersV1 = true;
  var medium = entryMedium(w.location.search);
  function emit(name, values) {
    try {
      var m = w.rcMeasurement, p = payload(name, values, medium);
      if (!p || !m || !m.allowed() || typeof w.gtag !== 'function') return;
      // Pass through the established gtag/consent controls. No direct transport.
      w.gtag('event', name, p);
    } catch (e) { /* Measurement cannot interrupt native disclosures or links. */ }
  }
  scenarios.forEach(function (s) {
    var details = d.getElementById(s[0]);
    if (!details) return;
    var summary = details.querySelector('summary');
    if (!summary) return;
    // A native toggle event alone cannot establish deliberate user intent.
    // Trusted summary clicks include native Enter/Space activation, once only.
    summary.addEventListener('click', function (e) {
      if (!e.isTrusted || (e.button != null && e.button !== 0)) return;
      var wasOpen = details.open;
      w.setTimeout(function () {
        if (!e.defaultPrevented && !wasOpen && details.open) emit('referral_scenario_open', {scenario_id: s[0]});
      }, 0);
    });
  });
  d.addEventListener('click', function (e) {
    if (!e.isTrusted || (e.button != null && e.button !== 0) || !e.target || !e.target.closest) return;
    var a = e.target.closest('a'); if (!a) return;
    var id = a.getAttribute('data-referral-resource'), s = lookup[id];
    if (s && a.getAttribute('href') === s[2]) {
      emit('referral_resource_click', {scenario_id: s[0]}); return;
    }
    var method = a.getAttribute('data-referral-contact'), place = a.getAttribute('data-referral-placement');
    if (!method && a.closest('.site-header') && a.getAttribute('href') === '/book-a-call') { method = 'booking'; place = 'header'; }
    if (!method && a.closest('.site-footer')) {
      var href = a.getAttribute('href') || '';
      if (/^tel:/i.test(href)) { method = 'telephone'; place = 'footer'; }
      if (/^mailto:/i.test(href)) { method = 'email'; place = 'footer'; }
    }
    if (method) emit('referral_contact_click', {contact_method: method, placement: place});
  });
  function revealFragment() {
    var id;
    try { id = decodeURIComponent(w.location.hash.slice(1)); } catch (e) { return; }
    if (lookup[id]) {
      var details = d.getElementById(id); if (!details) return;
      details.open = true;
      details.scrollIntoView({block: 'start', behavior: 'instant'});
      details.querySelector('summary').focus({preventScroll: true});
    }
    // Opening a deep link is navigation, never a deliberate expansion event.
  }
  w.addEventListener('hashchange', revealFragment);
  if (w.location.hash) w.setTimeout(revealFragment, 0);
  return api;
});
