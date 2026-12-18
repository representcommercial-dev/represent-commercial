// Keep Microsoft Clarity recordings limited to the canonical production host.
// Preview HTML has an additional delivery/measurement sandbox; production is returned unchanged.
const CLARITY_BLOCK = /<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i;

export async function onRequest(context) {
  const hostname = new URL(context.request.url).hostname.toLowerCase();
  const response = await context.next();

  if (hostname === 'represent.au') return response;

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) return response;

  const headers = new Headers(response.headers);
  headers.delete('content-length');
  // Enforced even with JavaScript disabled: previews cannot post forms or contact third-party services.
  headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-src 'self'; form-action 'none'; object-src 'none'");
  headers.set('X-Robots-Tag', 'noindex, nofollow');

  return new Response((await response.text()).replace(CLARITY_BLOCK, ''), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
