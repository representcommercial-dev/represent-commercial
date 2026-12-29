import { MEDIA_TYPE, VERSION, PATH, SOURCE, DISCOVERY_CALL, fields, basis, schema } from './contract.mjs';
import { model } from './model.generated.mjs';

// Exact preview alias verified by Cloudflare deployment cbc84fab-ccbd-4f4c-8de6-2b7d0395f4b7.
// Nick approved production activation on 29 December 2026. The exact preview alias and
// canonical production host alone are eligible; www, project/hash aliases and other previews remain disabled.
export const PREVIEW_HOST = 'pilot-renewal-agent.represent-commercial.pages.dev';
export const PRODUCTION_HOST = 'represent.au';
const MAX_BODY = 4096;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

function eligible(request) {
  const url = new URL(request.url);
  const local = LOOPBACK.has(url.hostname);
  return (local || ([PREVIEW_HOST, PRODUCTION_HOST].includes(url.hostname) && url.protocol === 'https:' && !url.port)) &&
    url.pathname === PATH && !request.url.includes('?');
}
function accepted(request) {
  return (request.headers.get('accept') || '').trim().toLowerCase() === MEDIA_TYPE;
}
function json(request, data, status = 200, extra = {}) {
  const headers = new Headers({
    'Content-Type': MEDIA_TYPE + '; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Accept',
    'X-Content-Type-Options': 'nosniff',
    // Never add preview noindex to an existing canonical production URL.
    ...(new URL(request.url).hostname === PRODUCTION_HOST ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }),
    'Content-Signal': 'search=yes,ai-input=yes,ai-train=no,use=full',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    ...extra,
  });
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(data), { status, headers });
}
function error(request, status, code, message, details, headers) {
  return json(request, { schema_version: VERSION, error: { code, message, ...(details ? { details } : {}) } }, status, headers);
}

// Apply representation separation to the exact clean calculator HTML on eligible hosts, leaving its
// body/status/security/cache metadata otherwise unchanged.
export function varyForRenewalAgent(request, response) {
  if (!eligible(request) || !['GET','HEAD'].includes(request.method) || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return response;
  const headers = new Headers(response.headers);
  const vary = (headers.get('vary') || '').split(',').map(v => v.trim()).filter(Boolean);
  if (vary.some(v => v === '*' || v.toLowerCase() === 'accept')) return response;
  headers.set('Vary', [...vary, 'Accept'].join(', '));
  return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, statusText: response.statusText, headers });
}

export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return [{ issue: 'Expected a JSON object of numeric inputs.' }];
  const errors = [];
  if (Object.keys(input).some(k => !Object.hasOwn(fields, k))) errors.push({ issue: 'Unexpected field(s); only the 15 numeric schema fields are accepted.' });
  for (const [key, spec] of Object.entries(fields)) {
    if (!Object.hasOwn(input, key)) { errors.push({ field: key, issue: 'Required.' }); continue; }
    const value = input[key];
    if (typeof value !== 'number' || !Number.isFinite(value) ||
        (spec.type === 'integer' && !Number.isInteger(value)) || value < spec.minimum || value > spec.maximum) {
      errors.push({ field: key, issue: 'Expected ' + spec.type + ' between ' + spec.minimum + ' and ' + spec.maximum + '.' });
    }
  }
  return errors;
}
const cents = n => Math.round(n * 100) / 100;
export function calculate(input) {
  const m = model(input);
  const diff = m.nTotal - m.rTotal;
  const denominator = m.nArea * (m.S - m.nInc / 12);
  const warnings = [];
  if (denominator <= 0) warnings.push('No unique break-even net rent: the model has no sensitivity to alternative net rent at these assumptions.');
  else if (m.beRent < 0) warnings.push('Negative break-even net rent: no non-negative alternative rent achieves equal cost with other assumptions unchanged.');
  if (Math.abs(diff) < 1) warnings.push('The options are effectively level within AUD 1; this is not a recommendation.');
  return {
    schema_version: VERSION, source_url: SOURCE, decision_basis: 'nominal_cost_only', currency: 'AUD', gst_included: false,
    inputs: Object.fromEntries(Object.keys(fields).map(k => [k, input[k]])),
    results: {
      renewal_total_aud: cents(m.rTotal), relocation_total_aud: cents(m.nTotal),
      relocation_minus_renewal_aud: cents(diff), absolute_cost_difference_aud: cents(Math.abs(diff)),
      lower_cost: Math.abs(diff) < 1 ? 'level' : diff > 0 ? 'renewal' : 'relocation',
      relocation_upfront_capital_aud: cents(m.nCap),
      break_even_relocation_net_rent_aud_m2_pa: denominator > 0 ? cents(m.beRent) : null,
      renewal_effective_occupancy_aud_m2_pa: cents(m.rTotal / m.N / m.curArea),
      relocation_effective_occupancy_aud_m2_pa: cents(m.nTotal / m.N / m.nArea),
      renewal_breakdown: {
        gross_occupancy_aud: cents(m.rGross), incentive_deduction_aud: cents(m.rIncVal),
        upgrade_aud: cents(m.rCap), total_aud: cents(m.rTotal),
      },
      relocation_breakdown: {
        gross_occupancy_aud: cents(m.nGross), incentive_deduction_aud: cents(m.nIncVal),
        fitout_aud: cents(m.nFit), moving_aud: cents(m.nMove), make_good_aud: cents(m.nMg),
        overlap_aud: cents(m.overlap), total_aud: cents(m.nTotal),
      },
      yearly_costs: m.years.map(y => ({
        year: y.y, renewal_aud: cents(y.r), relocation_aud: cents(y.n),
        relocation_minus_renewal_aud: cents(y.d), cumulative_difference_aud: cents(y.cum),
      })),
    },
    assumptions_and_limitations: basis, warnings, discovery_call_url: DISCOVERY_CALL,
  };
}

async function readBody(request) {
  const length = request.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BODY)) {
    return { tooLarge: true };
  }
  if (!request.body) return { malformed: true };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '', bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY) { await reader.cancel(); return { tooLarge: true }; }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { value: JSON.parse(text) };
  } catch {
    return { malformed: true };
  } finally {
    reader.releaseLock();
  }
}

// No external calls, storage, CRM, lead processing, booking, authentication,
// event injection, secrets or request-body logging. Other requests fall through.
export async function maybeRenewalAgent(request) {
  if (!eligible(request) || !accepted(request)) return null;
  if (request.headers.has('authorization') || request.headers.has('proxy-authorization') || request.headers.has('range')) {
    return error(request, 400, 'unsupported_request', 'Credentials and partial requests are not supported.');
  }
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
    return error(request, 403, 'cross_origin', 'Cross-origin browser requests are not supported.');
  }
  if (request.method === 'GET' || request.method === 'HEAD') return json(request, schema);
  if (request.method !== 'POST') return error(request, 405, 'method_not_allowed', 'Use GET for schema, HEAD for metadata or POST for calculation.', undefined, { Allow: 'GET, HEAD, POST' });
  const contentType = (request.headers.get('content-type') || '').trim();
  const encoding = (request.headers.get('content-encoding') || 'identity').trim().toLowerCase();
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/i.test(contentType) || encoding !== 'identity') {
    return error(request, 415, 'unsupported_media', 'Send uncompressed application/json (UTF-8).');
  }
  const parsed = await readBody(request);
  if (parsed.tooLarge) return error(request, 413, 'payload_too_large', 'Maximum body size is 4096 bytes.');
  if (parsed.malformed) return error(request, 400, 'invalid_json', 'Send a valid UTF-8 JSON object.');
  const errors = validate(parsed.value);
  if (errors.length) return error(request, 422, 'invalid_inputs', 'Supply all required numeric values within the published ranges.', errors);
  return json(request, calculate(parsed.value));
}
