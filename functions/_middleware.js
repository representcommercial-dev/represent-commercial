import { negotiateMarkdown } from './_markdown-pilot/negotiate.mjs';

// Keep Microsoft Clarity recordings limited to the canonical production host.
// Preview and staging responses retain all other scripts and functionality.
const CLARITY_BLOCK = /<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i;

export async function onRequest(context) {
  const hostname = new URL(context.request.url).hostname.toLowerCase();
  const response = await context.next();

  // Production's HTML remains the original, unfiltered stream; only the two
  // approved clean paths can negotiate, and ordinary HTML keeps its metadata.
  if (hostname === 'represent.au') {
    return negotiateMarkdown(context.request, response, undefined, response);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) return response;

  const headers = new Headers(response.headers);
  headers.delete('content-length');

  const source = await response.text();
  const baseline = new Response(source.replace(CLARITY_BLOCK, ''), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
  return negotiateMarkdown(context.request, response, source, baseline);
}
