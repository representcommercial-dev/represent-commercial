// Explicitly retire the clean URL; do not rely on an absent cached asset.
// This file route does not affect other calculators or enquiry handlers.
export async function onRequest(context) {
  const page = await context.env.ASSETS.fetch(new URL('/404', context.request.url));
  const headers = new Headers(page.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, follow');
  headers.delete('Location');
  headers.delete('Age');
  headers.delete('ETag');
  headers.delete('Last-Modified');
  return new Response(context.request.method === 'HEAD' ? null : page.body, {
    status: 410,
    statusText: 'Gone',
    headers
  });
}
