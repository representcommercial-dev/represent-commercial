// First-party parent-page measurements only. No field values, storage or network.
// Foreground time is a proxy for attention, not proof of reading or a conversion.
(function (root) {
  'use strict';
  if (root.RCCampaignEngagement) return;
  var instances = new WeakMap();
  function create(options) {
    var w = options.window || root, d = options.document || w.document;
    if (instances.has(w)) return instances.get(w);
    var clock = options.now || function () { return w.performance.now(); };
    var SAMPLE = 1000, MAX_GAP = 5000, IDLE = 300000;
    var last = 0, activity = 0, pending = 0, sequence = 0, active = false;
    var running = false, stopped = false, timer = null, scrolled = false, handlers = [];
    function permitted() { try { return !stopped && options.allowed() === true; } catch (_) { return false; } }
    function visible() { try { return d.visibilityState === 'visible' && d.hasFocus(); } catch (_) { return false; } }
    function now() { var n = clock(); if (!Number.isFinite(n) || n < 0) throw new Error('Clock unavailable'); return n; }
    function sample() {
      if (!running) return;
      if (!permitted()) { stop(); return; }
      var n = now(), delta = n - last;
      if (delta < 0) { pending = 0; activity = n; last = n; active = visible(); return; }
      // Do not attribute sleep, stalled timers or clock discontinuities to attention.
      if (active && delta >= 0 && delta <= MAX_GAP) pending += Math.max(0, Math.min(n, activity + IDLE) - last);
      last = n; active = visible() && n - activity < IDLE;
    }
    function send(kind) {
      if (!permitted()) { stop(); return false; }
      var ms = Math.floor(pending);
      if (kind === 'active' && ms < 1) return false;
      var accepted = false;
      try { accepted = options.send({ kind: kind, ms: ms, seq: sequence + 1 }) === true; } catch (_) {}
      if (accepted) { sequence++; pending -= ms; }
      return accepted;
    }
    function flush() { try { sample(); return running && send('active'); } catch (_) { stop(); return false; } }
    function activityEvent() {
      try { sample(); if (running && permitted()) { activity = now(); active = visible(); } } catch (_) { stop(); }
    }
    function stateEvent() {
      try {
        sample(); if (!running) return;
        if (!visible()) send('active');
        else { activity = now(); last = activity; active = true; }
      } catch (_) { stop(); }
    }
    function scrollEvent() {
      activityEvent();
      if (!running || scrolled || !active) return;
      try {
        var el = d.scrollingElement || d.documentElement;
        var top = Number(el.scrollTop), height = Number(el.scrollHeight), view = Number(d.documentElement.clientHeight);
        if (Number.isFinite(top) && Number.isFinite(height) && Number.isFinite(view) && top > 0 && view > 0 && height > view && top + view >= height * 0.9) {
          if (send('scroll')) scrolled = true;
        }
      } catch (_) { /* Metrics never interrupt scrolling or form use. */ }
    }
    function leave() { flush(); running = false; active = false; pending = 0; if (timer !== null) { w.clearInterval(timer); timer = null; } }
    function resume(event) { if (event && event.persisted && !stopped) start(); }
    function listen(target, type, fn, passive) { target.addEventListener(type, fn, passive ? { passive: true } : false); handlers.push([target, type, fn]); }
    function tick() { try { sample(); } catch (_) { stop(); } }
    function start() {
      if (running || !permitted()) return false;
      try {
        last = now(); activity = last; pending = 0; active = visible(); running = true;
        if (!handlers.length) {
          listen(w, 'focus', stateEvent); listen(w, 'blur', stateEvent);
          listen(d, 'visibilitychange', stateEvent); listen(w, 'scroll', scrollEvent, true);
          listen(w, 'pointerdown', activityEvent, true); listen(w, 'keydown', activityEvent, true);
          listen(w, 'pagehide', leave); listen(w, 'pageshow', resume);
        }
        timer = w.setInterval(tick, SAMPLE); return true;
      } catch (_) { stop(); return false; }
    }
    function stop() {
      stopped = true; running = false; active = false; pending = 0;
      if (timer !== null) { w.clearInterval(timer); timer = null; }
      handlers.splice(0).forEach(function (h) { try { h[0].removeEventListener(h[1], h[2]); } catch (_) {} });
    }
    var api = Object.freeze({ start: start, flush: flush, stop: stop });
    instances.set(w, api); return api;
  }
  root.RCCampaignEngagement = Object.freeze({ create: create });
})(window);
