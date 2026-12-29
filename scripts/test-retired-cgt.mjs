import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../functions/cgt-calculator.js', import.meta.url), 'utf8');
const { onRequest } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const errorPage = await readFile(new URL('../404.html', import.meta.url), 'utf8');

for (const method of ['GET', 'HEAD', 'POST']) {
  test(`${method} returns Gone using the existing error page without submitting data`, async () => {
    const calls = [];
    const response = await onRequest({
      request: new Request('https://represent.au/cgt-calculator?test=retirement', { method }),
      env: { ASSETS: { async fetch(url) {
        calls.push(String(url));
        return new Response(errorPage, { headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, s-maxage=604800',
          'Location': '/old-asset', 'Age': '100',
          'ETag': 'old', 'Last-Modified': 'Mon, 28 Dec 2026 00:00:00 GMT'
        } });
      } } }
    });
    assert.equal(response.status, 410);
    assert.equal(response.statusText, 'Gone');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, follow');
    assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
    for (const key of ['Location', 'Age', 'ETag', 'Last-Modified']) assert.equal(response.headers.get(key), null);
    assert.deepEqual(calls, ['https://represent.au/404']);
    assert.equal(await response.text(), method === 'HEAD' ? '' : errorPage);
  });
}
