import { negotiateMarkdown } from './_markdown-pilot/negotiate.mjs';
import { maybeRenewalAgent, varyForRenewalAgent } from './_renewal-agent/handler.mjs';
import { negotiateServiceSelection } from './_service-selection/negotiate.mjs';

// Keep Microsoft Clarity recordings limited to the canonical production host.
// Preview and staging responses retain all other scripts and functionality.
const CLARITY_BLOCK = /<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?<\/script>/i;

export async function onRequest(context) {
  const agent = await maybeRenewalAgent(context.request);
  if (agent) return agent;
  const hostname = new URL(context.request.url).hostname.toLowerCase();
  const response = await context.next();

  // Production's HTML remains the original, unfiltered stream. Only the two
  // approved guides, the approved calculator and the service-selection page can
  // negotiate; ordinary HTML keeps its metadata except Vary on those exact paths.
  if (hostname === 'represent.au') {
    const negotiated = await negotiateMarkdown(context.request, response, undefined, response);
    return negotiateServiceSelection(context.request, response, undefined, varyForRenewalAgent(context.request, negotiated));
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
  const negotiated = await negotiateMarkdown(context.request, response, source, baseline);
  return negotiateServiceSelection(context.request, response, source, varyForRenewalAgent(context.request, negotiated));
}
