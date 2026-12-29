import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequest } from '../functions/_middleware.js';
import { PILOT_PAGES } from '../functions/_markdown-pilot/generated.mjs';
import { VERIFIED_PREVIEW_HOST, PRODUCTION_HOST, acceptsMarkdown } from '../functions/_markdown-pilot/negotiate.mjs';

const sources = Object.fromEntries(Object.entries(PILOT_PAGES).map(([path, p]) => [
  path, readFileSync(new URL('../' + p.source, import.meta.url), 'utf8')
]));
const paths = Object.keys(sources);
const clarity = /<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i;
const security = {
  'content-security-policy': "default-src 'self'",
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=()',
  'access-control-allow-origin': 'https://represent.au',
  'cross-origin-resource-policy': 'same-origin',
  'x-robots-tag': 'noindex, nofollow',
};
const headers = {
  ...security, 'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=0, must-revalidate',
  vary: 'Accept-Encoding, Origin', etag: '"fixture"',
  'last-modified': 'Mon, 28 Dec 2026 00:00:00 GMT', 'content-encoding': 'gzip',
  'content-length': '1234', 'content-digest': 'sha-256=:fixture:',
};
const origin = 'http://localhost:8788';
const production = 'https://' + PRODUCTION_HOST;
async function invoke(path, accept, options = {}) {
  const { method = 'GET', host = origin, status = 200,
    body = sources[path.split('?')[0]] ?? '<html>fallback</html>',
    responseHeaders = {}, reqHeaders = {} } = options;
  const request = new Request(host + path, { method, headers: {
    ...(accept === undefined ? {} : { Accept: accept }), ...reqHeaders
  } });
  const upstream = new Response(method === 'HEAD' ? null : body, {
    status, headers: { ...headers, ...responseHeaders }
  });
  let calls = 0;
  const response = await onRequest({ request, next: async () => { calls++; return upstream; } });
  assert.equal(calls, 1);
  return { response, upstream };
}
function checkSecurity(response) {
  for (const [name, value] of Object.entries(security)) assert.equal(response.headers.get(name), value, name);
}
const cases = [
  ['text/markdown', true], ['TEXT/MARKDOWN', true], ['text/html', false],
  [undefined, false], ['*/*', false], ['text/*', false],
  ['text/markdown;q=0', false], ['text/markdown;q=0.000,text/html;q=0', false],
  ['text/html;q=1,text/markdown;q=0.9', false],
  ['text/markdown;q=0.9,text/html;q=0.8', true],
  ['text/html;q=0.5,text/markdown;q=0.5', true],
  ['text/markdown;q=0.5,*/*;q=0.9', false],
  ['text/markdown;q=0.8,text/*;q=0.5', true],
  ['text/markdown;q=0.5,text/*;q=0.9,text/html;q=0.1', true],
  ['text/markdown;q=1.001', false], ['text/markdown;q=.9', false],
  ['text/markdown;q=2', false], ['text/markdown;q=-1', false],
  ['text/markdown;q=0.1234', false], ['text/markdown;q=1;q=0', false],
  ['text/markdown, text/markdown;q=0', false], ['text/markdown,', false],
  ['text/markdown; charset=utf-8', false], ['text/markdown,* / *', false],
  ['text/markdown, application/json', true],
  ['text/markdown, text/mark*down', false],
];
for (const [accept, expected] of cases) {
  test('Accept parser: ' + String(accept), () => assert.equal(acceptsMarkdown(accept), expected));
}
for (const path of paths) {
  for (const host of [origin, production]) {
    for (const method of ['GET', 'HEAD']) {
      for (const [accept, markdown] of cases) {
        test(host + ' ' + method + ' ' + path + ' Accept=' + String(accept), async () => {
          const { response } = await invoke(path, accept, { method, host });
        assert.equal(response.status, 200);
        checkSecurity(response);
        assert.equal(response.headers.get('vary'), 'Accept-Encoding, Origin, Accept');
        assert.equal(response.headers.get('content-type'), markdown ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8');
        assert.equal(response.headers.get('cache-control'), markdown ? 'no-store' : headers['cache-control']);
        if (markdown) {
          assert.equal(response.headers.get('content-signal'), 'search=yes,ai-input=yes,ai-train=no,use=full');
          for (const name of ['content-length','content-encoding','etag','content-range','last-modified','content-digest']) {
            assert.equal(response.headers.has(name), false, name);
          }
        } else {
          assert.equal(response.headers.get('etag'), headers.etag);
          assert.equal(response.headers.get('last-modified'), headers['last-modified']);
          assert.equal(response.headers.has('content-signal'), false);
        }
        assert.equal(await response.text(), method === 'HEAD' ? '' :
          markdown ? PILOT_PAGES[path].markdown :
            host === production ? sources[path] : sources[path].replace(clarity, ''));
        });
      }
    }
  }
  test(path + ' only exact approved hosts', async () => {
    const { response } = await invoke(path, 'text/markdown', { host: 'https://' + VERIFIED_PREVIEW_HOST });
    assert.equal(response.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(await response.text(), PILOT_PAGES[path].markdown);
    for (const host of ['https://www.represent.au',
      'https://represent-commercial.pages.dev', 'https://different.represent-commercial.pages.dev',
      'https://evil.pages.dev', 'https://unknown.example', 'https://' + VERIFIED_PREVIEW_HOST + '.evil.example',
      'http://' + VERIFIED_PREVIEW_HOST, 'https://' + VERIFIED_PREVIEW_HOST + ':8443',
      'http://' + PRODUCTION_HOST, 'https://' + PRODUCTION_HOST + ':8443',
      'https://' + PRODUCTION_HOST + '.evil.example']) {
      const { response, upstream } = await invoke(path, 'text/markdown', { host });
      assert.equal(response.headers.get('content-type'), headers['content-type']);
      assert.equal(response.headers.get('vary'), headers.vary);
      if (new URL(host).hostname === PRODUCTION_HOST) {
        assert.equal(response, upstream);
        assert.equal(await response.text(), sources[path]);
      } else {
        assert.equal(await response.text(), sources[path].replace(clarity, ''));
      }
    }
  });
  test(path + ' query, variants, methods, redirects, errors and non-HTML', async () => {
    for (const p of [path + '/', path + '.html', path + '?x=1', path + '?', path + '%2F']) {
      const { response } = await invoke(p, 'text/markdown', { body: sources[path] });
      assert.equal(response.headers.get('content-type'), headers['content-type']);
      assert.equal(response.headers.get('vary'), headers.vary);
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      const { response } = await invoke(path, 'text/markdown', { method });
      assert.equal(response.headers.get('content-type'), headers['content-type']);
      assert.equal(response.headers.get('vary'), headers.vary);
    }
    for (const status of [301, 302, 403, 404, 429, 500]) {
      const { response } = await invoke(path, 'text/markdown', { status,
        responseHeaders: { location: '/somewhere', 'retry-after': '10' } });
      assert.equal(response.status, status);
      assert.equal(response.headers.get('location'), '/somewhere');
      assert.equal(response.headers.get('retry-after'), '10');
      assert.equal(response.headers.get('content-type'), headers['content-type']);
    }
    const { response, upstream } = await invoke(path, 'text/markdown', {
      responseHeaders: { 'content-type': 'application/json' }, body: '{"ok":true}'
    });
    assert.equal(response, upstream);
  });
  test(path + ' fail-closed stale source, auth, partial and restrictive signals', async () => {
    for (const options of [{ body: 'changed source' }, { responseHeaders: { 'www-authenticate': 'Basic' } },
      { responseHeaders: { 'set-cookie': 'fixture=1; Secure' } },
      { responseHeaders: { 'content-range': 'bytes 1-4/30' } },
      { responseHeaders: { 'content-signal': 'search=no,ai-input=no,ai-train=no' } },
      { responseHeaders: { 'content-signal': 'use=none' } }]) {
      const { response } = await invoke(path, 'text/markdown', options);
      assert.equal(response.headers.get('content-type'), headers['content-type']);
      for (const name of Object.keys(options.responseHeaders || {})) {
        assert.equal(response.headers.get(name), options.responseHeaders[name]);
      }
    }
  });
  test(path + ' production exact HTML fallback, response metadata and gate boundaries', async () => {
    const bad = [
      ...[path+'/',path+'.html',path+'?x=1',path+'?',path+'%2F'].map(p=>({path:p})),
      ...['POST','PUT','PATCH','DELETE','OPTIONS'].map(method=>({method})),
      ...[206,301,302,304,403,404,429,500].map(status=>({status})),
      {body:'changed source'}, {reqHeaders:{authorization:'Bearer fixture'}},
      {reqHeaders:{'proxy-authorization':'Basic fixture'}},
      {reqHeaders:{range:'bytes=0-50'}}, {responseHeaders:{'cache-control':'private'}},
      {responseHeaders:{'www-authenticate':'Basic'}}, {responseHeaders:{'set-cookie':'fixture=1; Secure'}},
      {responseHeaders:{'content-range':'bytes 1-4/30'}},
      {responseHeaders:{'content-type':'application/json'},body:'{"ok":true}'},
    ];
    for (const {path:p=path,...opts} of bad) {
      const {response,upstream}=await invoke(p,'text/markdown',{host:production,
        ...(opts.status===304?{method:'HEAD'}:{}),...opts});
      assert.equal(response,upstream,JSON.stringify(opts));
    }
    for (const signal of ['search=no,ai-input=no,ai-train=no','use=none','ai-train=yes']) {
      const {response}=await invoke(path,'text/markdown',{host:production,responseHeaders:{'content-signal':signal}});
      assert.equal(response.headers.get('content-type'),headers['content-type']);
      assert.equal(response.headers.get('content-signal'),signal);
      assert.equal(await response.text(),sources[path]);
    }
    for (const method of ['GET','HEAD']) {
      for (const robots of ['', 'nofollow, nosnippet','noindex, nofollow']) {
        const {response}=await invoke(path,'text/markdown',{host:production,method,
          responseHeaders:{'x-robots-tag':robots,'content-signal':'search=yes,ai-train=no'}});
        assert.equal(response.headers.get('content-type'),'text/markdown; charset=utf-8');
        assert.equal(response.headers.get('x-robots-tag'),robots);
        assert.equal(response.headers.get('content-signal'),'search=yes,ai-input=yes,ai-train=no,use=full');
        assert.equal(await response.text(),method==='HEAD'?'':PILOT_PAGES[path].markdown);
      }
    }
    // Actually absent upstream X-Robots-Tag remains absent in production.
    const request=new Request(production+path,{headers:{accept:'text/markdown'}});
    const original=new Headers(headers); original.delete('x-robots-tag');
    const result=await onRequest({request,next:async()=>new Response(sources[path],{headers:original})});
    assert.equal(result.headers.has('x-robots-tag'),false);
    assert.equal(result.headers.get('content-type'),'text/markdown; charset=utf-8');
    for (const accept of ['text/html','text/markdown','*/*','text/markdown','text/html']) {
      const {response}=await invoke(path,accept,{host:production});
      const md=accept==='text/markdown';
      assert.equal(await response.text(),md?PILOT_PAGES[path].markdown:sources[path]);
      assert.equal(response.headers.get('vary'),'Accept-Encoding, Origin, Accept');
      assert.equal(response.headers.get('cache-control'),md?'no-store':headers['cache-control']);
      if (!md) assert.equal(response.headers.get('content-length'),headers['content-length']);
    }
  });
  test(path + ' cache alternation, existing Vary, robots and signal merge', async () => {
    for (const accept of ['text/html', 'text/markdown', '*/*', 'text/markdown', 'text/html']) {
      const { response } = await invoke(path, accept);
      const md = accept === 'text/markdown';
      assert.equal(await response.text(), md ? PILOT_PAGES[path].markdown : sources[path].replace(clarity, ''));
      assert.equal(response.headers.get('vary'), 'Accept-Encoding, Origin, Accept');
      if (md) assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    for (const vary of ['Accept-Encoding, accept', '*']) {
      const { response } = await invoke(path, 'text/markdown', { responseHeaders: { vary,
        'x-robots-tag': 'nofollow, nosnippet', 'content-signal': 'search=yes,ai-train=no' } });
      assert.equal(response.headers.get('vary'), vary);
      assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow, nosnippet');
      assert.equal(response.headers.get('content-type'), 'text/markdown; charset=utf-8');
    }
  });
}
test('Nonpilot, private/module/mock form paths never negotiate', async () => {
  for (const path of ['/', '/guides', '/book-a-call', '/api/website-lead', '/api/enquiry-context',
    '/_markdown-pilot/generated', '/functions/_markdown-pilot/generated.mjs',
    '/functions/_markdown-pilot/negotiate.mjs', '/admin', '/404', '/unknown',
    '/buying-equipment-hire-premises-brisbane.md']) {
    const { response } = await invoke(path, 'text/markdown', { status: path.startsWith('/functions') || path.endsWith('.md') ? 404 : 200 });
    assert.equal(response.headers.get('content-type'), headers['content-type']);
    assert.equal(response.headers.get('vary'), headers.vary);
    const prod = await invoke(path,'text/markdown',{host:production});
    assert.equal(prod.response,prod.upstream);
  }
  const { response, upstream } = await invoke('/api/website-lead', 'text/markdown', {
    method: 'POST', body: '{"ok":true}', responseHeaders: { 'content-type': 'application/json' }
  });
  assert.equal(response, upstream);
});
