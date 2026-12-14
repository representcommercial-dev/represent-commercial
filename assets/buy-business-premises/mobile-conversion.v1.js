/* Staging-only presentation. No transport, analytics payload values or conversion calls. */
(function (w, d) {
  'use strict';
  if (w.RCBbpMobileConversion) return;
  w.RCBbpMobileConversion = true;
  var bar = d.getElementById('mobile-assessment');
  var hero = d.querySelector('.hero-cta-row a');
  var enquiry = d.getElementById('enquiry');
  var accepted = d.getElementById('outcome-accepted');
  var narrow = w.matchMedia('(max-width: 767.98px)');
  if (!bar || !hero || !enquiry) return;
  var scheduled = false;
  function inView(el) {
    if (!el || el.hidden) return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < w.innerHeight;
  }
  function overlays() {
    var candidates = d.querySelectorAll('dialog[open], [aria-modal="true"], #cookie-banner, #cookie-consent, .cookie-consent, [data-consent-banner]');
    for (var i = 0; i < candidates.length; i++) {
      var x = candidates[i], style = w.getComputedStyle(x);
      if (style.display !== 'none' && style.visibility !== 'hidden' && inView(x)) return true;
    }
    var menu = d.getElementById('mobile-menu');
    return !!(menu && !menu.hidden);
  }
  function update() {
    scheduled = false;
    var focus = d.activeElement;
    var editing = !!(focus && /^(INPUT|SELECT|TEXTAREA)$/.test(focus.tagName));
    var keyboard = w.visualViewport && w.visualViewport.height < w.innerHeight * 0.75;
    var hide = !narrow.matches || hero.getBoundingClientRect().bottom > 0 ||
      inView(enquiry) || (accepted && !accepted.hidden) || editing || keyboard || overlays();
    if (bar.hidden !== !!hide) bar.hidden = !!hide;
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    (w.requestAnimationFrame || function (fn) { return w.setTimeout(fn, 16); })(update);
  }
  w.addEventListener('scroll', schedule, { passive: true });
  w.addEventListener('resize', schedule, { passive: true });
  d.addEventListener('focusin', schedule);
  d.addEventListener('focusout', schedule);
  if (narrow.addEventListener) narrow.addEventListener('change', schedule);
  else if (narrow.addListener) narrow.addListener(schedule);
  if (w.visualViewport) {
    w.visualViewport.addEventListener('resize', schedule, { passive: true });
    w.visualViewport.addEventListener('scroll', schedule, { passive: true });
  }
  if (typeof w.IntersectionObserver === 'function') {
    var intersection = new w.IntersectionObserver(schedule);
    intersection.observe(hero); intersection.observe(enquiry);
  }
  if (typeof w.MutationObserver === 'function') {
    var observer = new w.MutationObserver(schedule);
    observer.observe(d.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open', 'aria-modal'] });
  }
  // Supplemental fixed-name Clarity breakdown. Existing primary_cta_click remains
  // one per physical click via rc-events.v3.js; these location events are not Leads.
  var locationNames = {
    hero: 'bbp_cta_hero', inline: 'bbp_cta_inline', 'sticky-mobile': 'bbp_cta_sticky_mobile',
    closing: 'bbp_cta_closing', header: 'bbp_cta_header'
  };
  d.addEventListener('click', function (e) {
    try {
      if (!e.isTrusted || (e.button != null && e.button !== 0) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest && e.target.closest('a[data-cta][data-enquiry-link]');
      var name = a && locationNames[a.getAttribute('data-cta')];
      if (!name || !w.rcMeasurement || !w.rcMeasurement.allowed() || typeof w.clarity !== 'function') return;
      w.clarity('event', name);
    } catch (_) { /* Presentation measurement never affects form delivery. */ }
  });
  update();
})(window, document);
