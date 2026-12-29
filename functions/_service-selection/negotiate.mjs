// Read-only service selection: scoped to one already-approved clean public page.
// Nick approved production activation; only the exact canonical host and verified preview alias.
import { SOURCE_SHA256, PAYLOAD } from './generated.mjs';
export const MEDIA_TYPE = 'application/vnd.represent.service-selection.v1+json';
export const PREVIEW_HOST = 'pilot-service-selection.represent-commercial.pages.dev';
export const PRODUCTION_HOST = 'represent.au';
const PATH = '/business-premises';
const LOCAL = new Set(['localhost','127.0.0.1','[::1]']);
const SIGNAL = 'search=yes,ai-input=yes,ai-train=no,use=full';

function eligible(request, upstream) {
  const url = new URL(request.url);
  const local = LOCAL.has(url.hostname);
  return (local || ([PREVIEW_HOST, PRODUCTION_HOST].includes(url.hostname) && url.protocol === 'https:' && !url.port)) &&
    url.pathname === PATH && !request.url.includes('?') && ['GET','HEAD'].includes(request.method) &&
    upstream.status === 200 && /^text\/html(?:\s*;|$)/i.test(upstream.headers.get('content-type') || '') &&
    !['authorization','proxy-authorization','range'].some(h=>request.headers.has(h)) &&
    !['set-cookie','content-range','www-authenticate'].some(h=>upstream.headers.has(h)) &&
    !/(?:^|,)\s*private(?:\s*(?:=|,|$))/i.test(upstream.headers.get('cache-control') || '');
}
function signalCompatible(existing) {
  if (!existing) return true;
  const desired = new Set(SIGNAL.split(','));
  const directives = existing.toLowerCase().split(',').map(x=>x.trim());
  return new Set(directives).size === directives.length && directives.every(x=>desired.has(x));
}
function vary(headers) {
  const values = (headers.get('vary') || '').split(',').map(v=>v.trim()).filter(Boolean);
  if (!values.some(v=>v === '*' || v.toLowerCase() === 'accept'))
    headers.set('Vary',[...values,'Accept'].join(', '));
}
async function hash(source) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),
    x=>x.toString(16).padStart(2,'0')).join('');
}

export async function negotiateServiceSelection(request, upstream, source, baseline=upstream) {
  if (!eligible(request,upstream)) return baseline;
  const headers = new Headers(baseline.headers);
  vary(headers);
  const ordinary = () => new Response(request.method === 'HEAD' ? null : baseline.body,
    {status:baseline.status,statusText:baseline.statusText,headers});
  if ((request.headers.get('accept') || '').trim().toLowerCase() !== MEDIA_TYPE ||
    !signalCompatible(headers.get('content-signal'))) return ordinary();
  // GET verifies exact source bytes, failing closed on fallback or stale representation.
  // HEAD uses the same generated representation metadata but carries no body.
  if (request.method === 'GET') {
    try {
      const original=source === undefined ? await upstream.clone().text() : source;
      if (await hash(original) !== SOURCE_SHA256) return ordinary();
    } catch { return ordinary(); }
  }
  for(const name of ['content-length','content-encoding','etag','content-range','last-modified',
    'content-md5','digest','content-digest','repr-digest']) headers.delete(name);
  headers.set('Content-Type', MEDIA_TYPE+'; charset=utf-8');
  headers.set('Cache-Control','no-store');
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('Content-Signal',SIGNAL);
  const robots=headers.get('x-robots-tag');
  // A production noindex would risk suppressing the existing canonical HTML page.
  // Never remove an upstream restrictive directive; add noindex only on preview/localhost.
  if (new URL(request.url).hostname !== PRODUCTION_HOST &&
    (!robots || !robots.toLowerCase().split(',').some(v=>v.trim()==='noindex')))
    headers.set('X-Robots-Tag',robots?'noindex, '+robots:'noindex');
  return new Response(request.method==='HEAD'?null:PAYLOAD,{status:200,headers});
}
