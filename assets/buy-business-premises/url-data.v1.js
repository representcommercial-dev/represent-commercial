/* Draft first-party URL-data boundary. No network, consent or identity decisions.
   Reject recognisable email/phone data; referrers retain origin only. This is
   bounded validation, not a detector for every name/address or arbitrary PII. */
(function (w) {
  'use strict';
  var KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_adgroup', 'utm_term', 'utm_content'];
  function decoded(value) {
    if (typeof value !== 'string' || value.length > 2000) return '';
    var s = value, last;
    for (var i = 0; i < 5; i++) {
      last = s;
      s = s.replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, function (_, hex, dec) {
        var n = parseInt(hex || dec, hex ? 16 : 10);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\u0000';
      }).replace(/&commat;/gi, '@');
      try { s = decodeURIComponent(s); } catch (_) { return ''; }
      if (s === last) return s.trim();
    }
    return ''; // Fail closed on excessive nesting.
  }
  function personal(s) {
    if (/@|[\u0000-\u001f\u007f-\u009f]/.test(s)) return true;
    if (/(?:https?:\/\/|mailto:|tel:|(?:^|[?&/;\s])(?:e?mail|phone|mobile|password|token|first_?name|last_?name|address)\s*[:=])/i.test(s)) return true;
    var hits = s.match(/(?:^|[^a-z0-9])\+?\d[\d ().-]{6,}\d(?=$|[^a-z0-9])/gi) || [];
    return hits.some(function (x) {
      var digits = x.replace(/\D/g, '');
      // Campaign date labels are not phone numbers.
      if (/^20\d{6}$/.test(digits)) {
        var y = +digits.slice(0, 4), m = +digits.slice(4, 6), d = +digits.slice(6), date = new Date(Date.UTC(y, m - 1, d));
        if (date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d) return false;
      }
      return digits.length >= 8 && digits.length <= 15;
    });
  }
  function campaign(key, value) {
    if (KEYS.indexOf(key) < 0) return '';
    var s = decoded(value);
    if (!s || s.length > 500 || personal(s)) return '';
    if (key === 'gclid' && !/^[a-z0-9._~-]+$/i.test(s)) return '';
    return s;
  }
  function referrer(value) {
    if (typeof value !== 'string' || value.length > 8000) return '';
    try {
      var u = new URL(value);
      // No path, query, fragment, credentials or arbitrary URL scheme retained.
      return /^https?:$/.test(u.protocol) && !personal(decoded(u.hostname)) ? u.origin : '';
    } catch (_) { return ''; }
  }
  function path(value) {
    var s = decoded(value);
    if (!s || s[0] !== '/' || s.slice(0, 2) === '//') return '';
    s = s.split(/[?#]/)[0];
    return s.length <= 500 && !personal(s) ? s : '';
  }
  function fields(record) {
    var out = {};
    if (!record || typeof record !== 'object' || Array.isArray(record)) return out;
    KEYS.forEach(function (key) { var v = campaign(key, record[key]); if (v) out[key] = v; });
    var landing = path(record.landing_page), ref = referrer(record.referrer);
    if (landing) out.landing_page = landing;
    if (ref) out.referrer = ref;
    return out;
  }
  w.RCURLData = Object.freeze({ campaign: campaign, referrer: referrer, path: path, fields: fields });
})(window);
