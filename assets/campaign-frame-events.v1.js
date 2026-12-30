// Numeric-only engagement bridge. The Google SDK remains in this form-free frame.
(function (w) {
  'use strict';
  if (w.RCCampaignFrameEvents) return;
  function create(options) {
    var started = w.performance.now(), total = 0, sequence = 0, scrollSeen = false;
    var type = options.family + '-metrics', origin = 'https://represent.au';
    function accept(sender, message) {
      try {
        if (sender !== w.parent || w.parent === w || w.location.origin !== origin || w.parent.location.origin !== origin ||
            w.parent.location.pathname !== options.path || options.allowed() !== true || !w.parent.rcMeasurement || w.parent.rcMeasurement.allowed() !== true) return false;
        if (!message || typeof message !== 'object' || Array.isArray(message)) return false;
        var keys = Object.keys(message).sort();
        if (keys.join(',') !== 'kind,ms,seq,type') return false;
        var safe = {};
        keys.forEach(function (key) { var p = Object.getOwnPropertyDescriptor(message, key); if (!p || !Object.prototype.hasOwnProperty.call(p, 'value')) throw new Error('Accessor'); safe[key] = p.value; });
        if (safe.type !== type || (safe.kind !== 'active' && safe.kind !== 'scroll') || !Number.isSafeInteger(safe.ms) || safe.ms < 0 ||
            !Number.isSafeInteger(safe.seq) || safe.seq !== sequence + 1 || safe.seq > 1000000 || (safe.kind === 'active' && safe.ms === 0) || (safe.kind === 'scroll' && scrollSeen)) return false;
        // A parent cannot attribute more time than this frame has existed.
        var lifetime = w.performance.now() - started;
        if (!Number.isFinite(lifetime) || lifetime < 0 || total + safe.ms > lifetime) return false;
        var details = { send_to: options.ga4 };
        if (safe.ms > 0) details.engagement_time_msec = safe.ms;
        if (safe.kind === 'scroll') details.percent_scrolled = 90;
        options.emit(safe.kind === 'scroll' ? 'scroll' : 'passive_engagement', details);
        sequence = safe.seq; total += safe.ms; if (safe.kind === 'scroll') scrollSeen = true;
        return true;
      } catch (_) { return false; }
    }
    w.addEventListener('message', function (event) { if (event.origin === origin && event.source === w.parent) accept(event.source, event.data); });
    return Object.freeze({ accept: accept });
  }
  w.RCCampaignFrameEvents = Object.freeze({ create: create });
})(window);
