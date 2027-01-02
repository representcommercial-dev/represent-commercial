// Execute the actual introduction handler with mocked DOM, storage and transport.
// No browser, network, provider, CRM or analytics delivery is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../refer-a-client.html', import.meta.url), 'utf8');
const start = html.indexOf('// Introduction form:');
assert.ok(start > 0);
const handler = html.slice(start, html.indexOf('</script>', start));
const eventSource = fs.readFileSync(new URL('../rc-events.v3.js', import.meta.url), 'utf8');
const attributionSource = fs.readFileSync(new URL('../rc-attribution.v1.js', import.meta.url), 'utf8');
const campaign = medium => ({utm_source: 'referral_partner', utm_medium: medium, utm_campaign: 'premises_guide'});
const original = {form_stream: 'referrals', email: 'adviser@example.invalid', client_email: 'client@example.invalid',
  referrer_name: 'QA Adviser', client_name: 'QA Client', service: 'buy', requirement: 'Offline fixture', consent: 'yes',
  redirect: 'https://represent.au/enquiry-received', subject: 'New client introduction | Represent Commercial'};

function setup(attribution, response = {}, valid = true) {
  const requests = [], events = [], listeners = {};
  const button = {disabled: false, textContent: 'Send introduction'};
  const status = {textContent: ''};
  const success = {style: {}, setAttribute(k, v) { this[k] = v; }};
  const form = {style: {}, reportValidity: () => valid, querySelector: () => button,
    addEventListener: (name, fn) => { listeners[name] = fn; }};
  const document = {getElementById: id => ({'intro-form': form, 'form-success': success, 'form-status': status}[id]),
    addEventListener() {}};
  const window = {rcAttribution: attribution, rcMeasurement: {allowed: () => true, enquiry() {}},
    clarity: (...a) => events.push(['clarity', ...a]), fbq: (...a) => events.push(['meta', ...a]),
    gtag: (...a) => events.push(['ga4', ...a])};
  class MockFormData extends Map { constructor() { super(Object.entries(original)); } }
  const context = vm.createContext({window, document, FormData: MockFormData,
    AbortController: class { signal = {}; abort() {} }, setTimeout: () => 1, clearTimeout() {},
    fetch(url, options) {
      requests.push({url, method: options.method, headers: options.headers, body: Object.fromEntries(options.body)});
      if (response.reject) return Promise.reject(response.reject);
      return Promise.resolve({ok: response.ok ?? true,
        headers: {get: () => response.contentType ?? 'application/json'},
        json: () => Promise.resolve(response.data ?? {success: true})});
    }});
  vm.runInContext(eventSource, context);
  vm.runInContext(handler, context);
  return {requests, events, form, button, status, success,
    dispatch: () => listeners.submit({preventDefault() {}}),
    async submit() { this.dispatch(); await new Promise(setImmediate); }};
}
const fields = body => Object.fromEntries(Object.entries(body).filter(([k]) => /^(first|last)_touch_/.test(k)));
const prefixed = (prefix, medium) => Object.fromEntries(Object.entries(campaign(medium)).map(([k, v]) => [prefix + '_' + k, v]));

test('QR and PDF attribution reach only the mocked existing form endpoint', async () => {
  for (const medium of ['qr', 'pdf']) {
    const s = setup({firstTouch: () => campaign(medium), lastTouch: () => campaign(medium)});
    await s.submit();
    assert.equal(s.requests.length, 1);
    const r = s.requests[0];
    assert.equal(r.url, 'https://api.web3forms.com/submit'); assert.equal(r.method, 'POST');
    assert.deepEqual(fields(r.body), {...prefixed('first_touch', medium), ...prefixed('last_touch', medium)});
    assert.deepEqual(Object.fromEntries(Object.entries(r.body).filter(([k]) => !/^(first|last)_touch_/.test(k))),
      {...original, replyto: original.email});
  }
});
test('first and last referral media remain separate and source objects are unchanged', async () => {
  const first = campaign('qr'), last = campaign('pdf'), before = JSON.stringify([first, last]);
  const s = setup({firstTouch: () => first, lastTouch: () => last}); await s.submit();
  assert.deepEqual(fields(s.requests[0].body), {...prefixed('first_touch', 'qr'), ...prefixed('last_touch', 'pdf')});
  assert.equal(JSON.stringify([first, last]), before);
});
test('a prior paid first touch is not replaced or relabelled by a session referral', async () => {
  const first = {utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'existing'};
  const s = setup({firstTouch: () => first, lastTouch: () => campaign('pdf')}); await s.submit();
  assert.deepEqual(fields(s.requests[0].body), prefixed('last_touch', 'pdf'));
  assert.deepEqual(first, {utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'existing'});
});
test('only exact approved campaign tuples are forwarded', async () => {
  for (const change of [{utm_source: 'other'}, {utm_campaign: 'other'}, {utm_medium: 'email'},
    {utm_medium: 'person@example.invalid'}, {utm_source: 'Referral_Partner'}, {utm_campaign: null}]) {
    const invalid = {...campaign('qr'), ...change};
    const s = setup({firstTouch: () => invalid, lastTouch: () => invalid}); await s.submit();
    assert.deepEqual(fields(s.requests[0].body), {});
  }
});
test('URLs, referrers, click IDs and unrelated stored values are never copied', async () => {
  const data = {...campaign('qr'), referrer: 'https://private.invalid/?email=person', landing_page: '/secret',
    gclid: 'click-secret', utm_content: 'person@example.invalid', unexpected: 'private'};
  const s = setup({firstTouch: () => data, lastTouch: () => data}); await s.submit();
  const extra = Object.fromEntries(Object.entries(s.requests[0].body).filter(([k]) => !(k in original) && k !== 'replyto'));
  assert.deepEqual(extra, {...prefixed('first_touch', 'qr'), ...prefixed('last_touch', 'qr')});
});
test('absent, blocked or expired attribution never prevents the introduction', async () => {
  for (const reader of [undefined, {firstTouch: () => null, lastTouch: () => ({})},
    {firstTouch() { throw Error('blocked'); }, lastTouch() { throw Error('blocked'); }}]) {
    const s = setup(reader); await s.submit(); assert.equal(s.requests.length, 1);
    assert.deepEqual(fields(s.requests[0].body), {}); assert.equal(s.form.style.display, 'none');
  }
});
test('failure of one touch reader does not hide a valid other touch', async () => {
  const s = setup({firstTouch() { throw Error('blocked'); }, lastTouch: () => campaign('pdf')});
  await s.submit(); assert.deepEqual(fields(s.requests[0].body), prefixed('last_touch', 'pdf'));
});
test('actual shared attribution survives QR entry to clean form navigation without storage rewrites', async () => {
  const data = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), dump: () => [...m]}; };
  const local = data(), session = data();
  const visit = (search, pathname) => {
    const location = {search, pathname, host: 'represent.au'};
    const w = {location, localStorage: local, sessionStorage: session};
    vm.runInNewContext(attributionSource, {window: w, document: {referrer: ''}, location, URL, URLSearchParams, Date});
    return w.rcAttribution;
  };
  visit('?utm_source=referral_partner&utm_medium=qr&utm_campaign=premises_guide', '/referral-partners');
  const reader = visit('', '/refer-a-client'), before = JSON.stringify([local.dump(), session.dump()]);
  const s = setup(reader); await s.submit();
  assert.deepEqual(fields(s.requests[0].body), {...prefixed('first_touch', 'qr'), ...prefixed('last_touch', 'qr')});
  assert.equal(JSON.stringify([local.dump(), session.dump()]), before);
});
test('native invalid state sends nothing and remains editable', async () => {
  const s = setup(undefined, {}, false); await s.submit();
  assert.equal(s.requests.length, 0); assert.equal(s.button.disabled, false); assert.deepEqual(s.events, []);
});
test('in-flight guard prevents a second simultaneous provider request', async () => {
  const s = setup(); s.dispatch(); s.dispatch(); await new Promise(setImmediate); assert.equal(s.requests.length, 1);
});
test('provider-confirmed introduction shows receipt but sends no Meta lead or GA4 booking event', async () => {
  const s = setup(); await s.submit();
  assert.equal(s.form.style.display, 'none'); assert.equal(s.success.style.display, 'block'); assert.equal(s.success.role, 'status');
  assert.deepEqual(s.events, [['clarity', 'event', 'enquiry_submitted']]);
});
test('provider failure, non-JSON and non-boolean success never show a false receipt', async () => {
  for (const r of [{ok: false}, {contentType: 'text/html'}, {data: {success: false}}, {data: {success: 1}}, {reject: Error('offline')}]) {
    const s = setup(undefined, r); await s.submit(); assert.equal(s.button.disabled, false);
    assert.notEqual(s.form.style.display, 'none'); assert.notEqual(s.success.style.display, 'block');
    assert.ok(s.status.textContent); assert.deepEqual(s.events, []);
  }
});
test('timeout explains uncertain receipt and retains the form', async () => {
  const s = setup(undefined, {reject: {name: 'AbortError'}}); await s.submit();
  assert.match(s.status.textContent, /may have been received/); assert.notEqual(s.form.style.display, 'none');
  assert.equal(s.button.disabled, false); assert.deepEqual(s.events, []);
});
