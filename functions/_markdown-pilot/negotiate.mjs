// Approved two-guide pilot; never derive a permission from a hostname suffix or a user agent.
import { PILOT_PAGES } from './generated.mjs';

// Cloudflare Pages deployment bacc3859-f5bd-4791-a796-4f6fcbdb5bc3 confirmed this alias.
export const VERIFIED_PREVIEW_HOST = 'pilot-markdown-for-agents-pr.represent-commercial.pages.dev';
// Nick approved production for the exact canonical host and the two manifest paths.
export const PRODUCTION_HOST = 'represent.au';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const SIGNAL = 'search=yes,ai-input=yes,ai-train=no,use=full';
const TOKEN = "[!#$%&'*+.^_`|~0-9a-z-]+";
const MEDIA = new RegExp('^(' + TOKEN + '|\\*)/(' + TOKEN + '|\\*)$', 'i');

export function acceptsMarkdown(header) {
  if (!header || header.length > 8192) return false;
  const qualities = new Map();
  for (const range of header.split(',')) {
    const parts = range.trim().split(';');
    const media = parts.shift().trim().toLowerCase();
    const match = MEDIA.exec(media);
    if (!match || (match[1] === '*' && match[2] !== '*') ||
        match.slice(1).some(part => part.includes('*') && part !== '*') || qualities.has(media)) return false;
    let q = 1;
    if (parts.length > 1) return false;
    if (parts.length) {
      const quality = /^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/i.exec(parts[0].trim());
      if (!quality) return false;
      q = Number(quality[1]);
    }
    qualities.set(media, q);
  }
  const markdown = qualities.get('text/markdown') ?? 0;
  const html = qualities.get('text/html') ?? qualities.get('text/*') ?? qualities.get('*/*') ?? 0;
  return markdown > 0 && markdown >= html;
}

function mergeVary(headers) {
  const vary = (headers.get('vary') || '').split(',').map(v => v.trim()).filter(Boolean);
  if (!vary.some(v => v === '*' || v.toLowerCase() === 'accept')) {
    headers.set('Vary', [...vary, 'Accept'].join(', '));
  }
}

function signalsCompatible(headers) {
  const existing = headers.get('content-signal');
  if (!existing) return true;
  const desired = new Set(SIGNAL.split(','));
  const seen = new Set();
  for (const directive of existing.toLowerCase().split(',')) {
    const value = directive.trim();
    if (!desired.has(value) || seen.has(value.split('=')[0])) return false;
    seen.add(value.split('=')[0]);
  }
  return true;
}

function pageFor(request, response) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  // All other hosts, including www, project/hash aliases and other previews, deny.
  if (!LOOPBACK.has(host) && host !== PRODUCTION_HOST && host !== VERIFIED_PREVIEW_HOST) return null;
  if (!LOOPBACK.has(host) && (url.protocol !== 'https:' || url.port)) return null;
  if (request.url.includes('?') || !['GET', 'HEAD'].includes(request.method) ||
      response.status !== 200 || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') || '') ||
      request.headers.has('authorization') || request.headers.has('proxy-authorization') ||
      request.headers.has('range') || response.headers.has('content-range') ||
      response.headers.has('www-authenticate') || response.headers.has('set-cookie') ||
      /(?:^|,)\s*private(?:\s*(?:=|,|$))/i.test(response.headers.get('cache-control') || '')) return null;
  if (!Object.hasOwn(PILOT_PAGES, url.pathname)) return null;
  const page = PILOT_PAGES[url.pathname];
  if (!page || page.source !== url.pathname.slice(1) + '.html' ||
      !/^[a-f0-9]{64}$/.test(page.sha256) || typeof page.markdown !== 'string' ||
      !page.markdown.startsWith('# ') || !page.markdown.includes('https://represent.au' + url.pathname)) {
    return null;
  }
  return page;
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

// Production supplies the original upstream response as its baseline; preview
// supplies the original text before its existing Clarity removal. Hash before
// serving Markdown, so a fallback or stale generated representation fails closed.
export async function negotiateMarkdown(request, response, source, baseline) {
  const page = pageFor(request, response);
  if (!page) return baseline;
  const headers = new Headers(baseline.headers);
  mergeVary(headers);
  if (!acceptsMarkdown(request.headers.get('accept')) || !signalsCompatible(headers)) {
    return new Response(request.method === 'HEAD' ? null : baseline.body, {
      status: baseline.status, statusText: baseline.statusText, headers
    });
  }
  if (request.method === 'GET') {
    try {
      // Read only selected Markdown GETs on production; leave ordinary browser
      // response bodies and all fallback bytes untouched, including Clarity.
      const original = source === undefined ? await response.clone().text() : source;
      if (await sha256(original) !== page.sha256) return baseline;
    } catch {
      return baseline;
    }
  }
  // Keep upstream security and robots rules, remove only entity-body metadata.
  for (const name of ['content-length', 'content-encoding', 'etag', 'content-range',
    'last-modified', 'content-md5', 'digest', 'content-digest', 'repr-digest']) {
    headers.delete(name);
  }
  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  const robots = headers.get('x-robots-tag');
  // Production shares the existing canonical and indexing policy; adding a
  // preview noindex to that representation could suppress the approved guide.
  // Never remove/relax a restrictive upstream robots directive.
  if (new URL(request.url).hostname.toLowerCase() !== PRODUCTION_HOST &&
      (!robots || robots.split(',')[0].trim().toLowerCase() !== 'noindex')) {
    headers.set('X-Robots-Tag', robots ? 'noindex, ' + robots : 'noindex');
  }
  headers.set('Content-Signal', SIGNAL);
  return new Response(request.method === 'HEAD' ? null : page.markdown, {
    status: baseline.status, statusText: baseline.statusText, headers
  });
}
