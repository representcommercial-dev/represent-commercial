(() => {
  // functions/_routing/attribution.js
  var TOUCH_KEYS = Object.freeze(["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_content", "utm_term", "utm_adgroup", "gclid", "gbraid", "wbraid", "msclkid", "fbclid"]);
  var FIRST_TTL = 90 * 864e5;
  var SESSION_TTL = 30 * 6e4;
  var aliases = { utm_ad_group: "utm_adgroup", adgroup: "utm_adgroup", keyword: "utm_term" };
  var norm = (v) => String(v || "").trim().toLowerCase().replace(/[ _-]+/g, "_");
  var text = (v) => typeof v === "string" && v.length <= 500 && !/[\x00-\x1f\x7f@<>]/.test(v);
  var clone = (v) => v == null ? null : JSON.parse(JSON.stringify(v));
  function safePath(path) {
    return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !/[?#\\\x00-\x20]/.test(path) && path.length <= 500 ? path : "/";
  }
  function isDiagnostic({ query = "", fields = {}, environment = "production", signedTest = false } = {}) {
    const q = new URLSearchParams(query), values = (k) => [...q.getAll(k), fields[k]];
    return environment !== "production" || signedTest === true || values("rc_test").some((v) => v === "1") || values("utm_source").some((v) => ["qa", "website_qa", "tracking_test"].includes(norm(v))) || values("utm_medium").some((v) => norm(v) === "tracking_test");
  }
  function classify(t) {
    const p = t.observed || {}, s = norm(p.utm_source), m = norm(p.utm_medium), host = t.referrer_host || "";
    const source = { ig: "instagram", fb: "facebook" }[s] || s;
    const warnings = [...t.conflicts || []];
    if ((host === "bing.com" || host.endsWith(".bing.com")) && s === "google" && norm(p.utm_campaign) === "gbp") warnings.push("possible_bing_gbp_sync");
    if (warnings.length) return { source: source || host || "unknown", channel: "conflicting_evidence", confidence: "limited", warnings };
    if (source) {
      const paid = ["cpc", "ppc", "paid", "paid_social", "paidsearch", "paid_search"].includes(m);
      return { source, channel: paid ? "paid" : m === "email" ? "email" : m === "pdf" ? "pdf" : m === "organic" ? "organic" : m === "video" ? "video" : m === "social" ? "social" : m === "referral" ? "referral" : "tagged", confidence: "observed_tags", warnings };
    }
    if (host) {
      const ai = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com"].find((x) => host === x || host.endsWith("." + x));
      const search = ["google.", "bing.com", "search.yahoo.", "duckduckgo.com"].some((x) => host.startsWith(x) || host.includes("." + x));
      return { source: host, channel: ai ? "ai_referral" : search ? "organic" : "referral", confidence: "observed_referrer", warnings };
    }
    return { source: "direct_unknown", channel: "direct_unknown", confidence: Object.keys(p).length ? "identifier_without_source" : "unknown", warnings };
  }
  function observe({ url, referrer = "", now = Date.now(), consent = false, qa = false, environment = "production" }) {
    if (consent !== true || qa || !Number.isSafeInteger(now)) return null;
    let u;
    try {
      u = new URL(url);
    } catch {
      return null;
    }
    if (!["https://represent.au", "https://www.represent.au"].includes(u.origin) || u.username || u.password || isDiagnostic({ query: u.search, environment })) return null;
    const observed = {}, conflicts = [];
    for (const key of TOUCH_KEYS) {
      const names = [key, ...Object.keys(aliases).filter((k) => aliases[k] === key)], v = names.flatMap((k) => u.searchParams.getAll(k));
      if (v.some((x) => !text(x))) {
        conflicts.push("invalid_" + key);
        continue;
      }
      if (v.length > 1) {
        conflicts.push(new Set(v).size > 1 ? "conflicting_" + key : "duplicate_" + key);
        continue;
      }
      if (v[0]) observed[key] = v[0];
    }
    let host = "";
    try {
      const r = new URL(referrer);
      if (["https:", "http:"].includes(r.protocol) && !r.username && !r.password && !["represent.au", "www.represent.au"].includes(r.hostname)) host = r.hostname.toLowerCase();
    } catch {
    }
    const touch = { at: now, landing_page: safePath(u.pathname.replace(/\.html$/, "")), referrer_host: host, observed, conflicts };
    return { ...touch, reporting: classify(touch) };
  }
  function valid(t, now, ttl) {
    return t && Number.isSafeInteger(t.at) && now >= t.at && now - t.at < ttl;
  }
  function advance(state, context) {
    const t = observe(context);
    if (!t) return null;
    const now = context.now;
    let first = valid(state?.first, now, FIRST_TTL) ? clone(state.first) : null;
    if (!first || first.reporting?.channel === "direct_unknown" && t.reporting.channel !== "direct_unknown") first = clone(t);
    const meaningful = Object.keys(t.observed).length > 0 || t.referrer_host || t.conflicts.length > 0;
    const continuous = context.continuity === true && Number.isSafeInteger(state?.lastActivity) && now >= state.lastActivity && now - state.lastActivity < SESSION_TTL;
    const current = continuous && !meaningful ? clone(state.current) : clone(t);
    return { version: 2, first, current, lastActivity: now, consent: "granted", qa: false };
  }
  function legacyFirst(value, now) {
    if (!value || !Number.isSafeInteger(value.ts) || now < value.ts || now - value.ts >= FIRST_TTL) return null;
    const observed = {};
    for (const k of TOUCH_KEYS) if (text(value[k]) && value[k]) observed[k] = value[k];
    let host = "";
    try {
      host = new URL(value.referrer).hostname;
    } catch {
    }
    const t = { at: value.ts, landing_page: safePath(value.landing_page), referrer_host: host, observed, conflicts: [], evidence: "legacy_unverified" };
    return { ...t, reporting: classify(t) };
  }
  function legacyFields(t) {
    const out = {};
    for (const k of TOUCH_KEYS) if (t?.observed?.[k]) out[k] = t.observed[k];
    if (t?.landing_page) out.landing_page = t.landing_page;
    out.referrer = t?.referrer_host ? "https://" + t.referrer_host : "";
    return out;
  }
  function freezeAttribution(state, { page, source, placement, now, consent = false, qa = false, selfReported = "" }) {
    if (!state || consent !== true || qa || !valid(state.first, now, FIRST_TTL) || !valid(state.current, now, SESSION_TTL) || now - state.lastActivity >= SESSION_TTL) return null;
    const allowed = ["home-hero", "home-close", "buy-hero", "lease-hero", "contact", "calculator", "guide", "calendar-load", "calendar-fallback"];
    return { version: 2, first: clone(state.first), current: clone(state.current), conversion: { at: now, page: safePath(page), source: typeof source === "string" ? source.slice(0, 200) : "", placement: allowed.includes(placement) ? placement : "unknown" }, selfReported: typeof selfReported === "string" && text(selfReported) ? selfReported : "", consent: "granted", qa: false };
  }

  // functions/_routing/attribution-browser.js
  function createAttributionClient({ local, session, context, consent, clock = Date.now }) {
    let state = null, blocked = false;
    const read = (s, k) => {
      try {
        return JSON.parse(s.getItem(k) || "null");
      } catch {
        return null;
      }
    };
    const write = (s, k, v) => {
      try {
        s.setItem(k, JSON.stringify(v));
      } catch {
      }
    };
    const clearSession = () => {
      state = null;
      for (const k of ["rc_attr", "rc_attr_v2"]) try {
        session.removeItem(k);
      } catch {
      }
    };
    const clear = () => {
      clearSession();
      try {
        local.removeItem("rc_ft");
      } catch {
      }
    };
    function permitted() {
      return !blocked && consent() === true;
    }
    function start({ continuity = false } = {}) {
      const c = context();
      if (isDiagnostic({ query: new URL(c.url).search, environment: c.environment || "production" })) blocked = true;
      if (!permitted()) {
        clear();
        return null;
      }
      const old = read(session, "rc_attr_v2");
      state = advance(old, { ...c, now: clock(), consent: true, continuity });
      if (!state) {
        clear();
        return null;
      }
      const first = legacyFirst(read(local, "rc_ft"), clock());
      if (first) state.first = first;
      write(local, "rc_ft", { ...legacyFields(state.first), ts: state.first.at, direct: state.first.reporting.channel === "direct_unknown" });
      write(session, "rc_attr", legacyFields(state.current));
      write(session, "rc_attr_v2", state);
      return structuredClone(state);
    }
    function active() {
      const now = clock();
      if (!permitted()) {
        clear();
        return null;
      }
      if (!state) {
        const first = read(local, "rc_ft");
        if (first && !legacyFirst(first, now)) clear();
        else clearSession();
        return null;
      }
      if (now < state.first.at || now - state.first.at >= FIRST_TTL) {
        clear();
        return null;
      }
      if (now < state.lastActivity || now - state.lastActivity >= SESSION_TTL) {
        clearSession();
        return null;
      }
      return state;
    }
    return Object.freeze({
      start,
      withdraw: clear,
      markQA() {
        blocked = true;
        clear();
      },
      firstTouch() {
        return active() ? { ...legacyFields(state.first), ts: state.first.at } : null;
      },
      lastTouch() {
        return active() ? legacyFields(state.current) : {};
      },
      fields() {
        return active() ? legacyFields(state.first) : {};
      },
      freeze(details) {
        return freezeAttribution(active(), { ...details, now: clock(), consent: permitted(), qa: blocked });
      }
    });
  }
  if (typeof window !== "undefined" && window.RC_ATTRIBUTION_V2_ENABLED === true && typeof window.rcPrivacy?.analyticsConsent === "function") {
    const safeStorage = (name) => {
      try {
        return window[name];
      } catch {
        return { getItem() {
          return null;
        }, setItem() {
        }, removeItem() {
        } };
      }
    };
    const client = createAttributionClient({ local: safeStorage("localStorage"), session: safeStorage("sessionStorage"), consent: () => window.rcPrivacy.analyticsConsent() === true, context: () => ({ url: location.href, referrer: document.referrer }) });
    client.start();
    window.rcAttribution = client;
  }
})();
