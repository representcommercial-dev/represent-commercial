# Markdown for Agents pilot (preview only)

29 December 2026. Base: `fa1e03630b8dee36a67764456ccd95e2ac92495d`.
Branch: `pilot/markdown-for-agents-preview`. This is a draft and is **not production approval**. PR #64 remains held.

## Scope and implementation

Exactly two existing guide paths, no queries, GET/HEAD, explicit positive Markdown Accept preference. Production `represent.au`, its www and Pages aliases, all other hosts and all other paths deny conversion. The sole allowed public hostname is the exact branch alias confirmed by the existing Cloudflare Git integration (deployment `bacc3859-f5bd-4791-a796-4f6fcbdb5bc3`, preview environment, branch and base SHA verified): `pilot-markdown-for-agents-pr.represent-commercial.pages.dev`. Loopback is allowed for local checks. No Cloudflare configuration or additional subscription is required. The full raw upstream GET source SHA-256 is checked before conversion; source mismatch, non-200/non-HTML/authenticated/partial response or incompatible Content-Signal remains baseline. HEAD has no entity to hash and never includes a body.

Generate locally from the unchanged HTML using only the Python standard library:
```sh
python3 scripts/generate_markdown_pilot.py
python3 scripts/generate_markdown_pilot.py --check
python3 -m unittest discover -s scripts -p 'test_*.py' -v
node --experimental-default-type=module --test scripts/test-markdown-pilot.mjs
```
CI rejects stale generation, content or matcher regressions; the pre-existing publishing workflow is untouched. No standalone .md guide assets or new Functions handlers are created. Generated data is an internal imported module under functions, which Pages' static uploader excludes. The preview's existing Clarity filtering remains. Markdown excludes executable markup, tracking/hidden/form fields and site navigation; the public form privacy/engagement qualification and discovery-call links remain. No rewrite, new claims or changed page content.

## Measured local validation

| Guide | Source bytes | Markdown bytes | Reduction | Headings | Tables | FAQ | Substantive links |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| buying-equipment-hire-premises-brisbane | 103598 | 42532 | 58.95% | 52 | 5 | 10 | 37 |
| when-to-appoint-commercial-buyers-agent-brisbane | 86018 | 28369 | 67.02% | 34 | 5 | 10 | 22 |

Uncompressed UTF-8 bytes, not measured token counts or a performance claim. The independent text projection compares the complete substantive text sequence (including table cells, FAQ answers, qualifications), title, canonical, author and dates, and ordered link destinations against the HTML. No AI rewrite. Manually reviewed headings, table values and captions, direct answer, sample worked calculations, CTA and disclaimers. Dates are 2026-12-28 for both published/modified.

Both source blobs verified against the exact GitHub base along with all 263 other blobs; only middleware and new pilot files differ. SHA-256 unchanged:
- equipment hire HTML: `85b91717ad902e75f812080b78832bbf70b30c5a98b055dd4b0d8c2fd4384853`
- appointment timing HTML: `06a6fcb2823bbfaef57d70c45dabbf6962e22da278451ad8582895e1e4896ce6`
- robots.txt: `57d6c22d2caad28d6021cb846a956f6346bd56047c542ed3cac86b71934d5b9b`
- sitemap.xml: `42d1c7e0dfc50826738882bc576f78a32aa1b35d10f80c7707b52cddd408aa6d`
- llms.txt: `d5a0b921efb244060799a0f18472c78c48b3c0ec0cb8f58c11f127f74df12db3`
- publication-baseline.json: `8edff5132c693b16578b2be76b7b22d1bafdb9eeb48a6c41715db392dd267aab`
- releases/google-extended-approval/approval.json: `edb15d00022b6fcfa6f0c8653689ff019bcc3e1e9deab263236d655da5e68398`
- _headers: `411cf541bbcc79fb1933a4f17c408e7379126744c8afed95b8ddabf7cdf52365`
- _redirects: `f599cc7315b6927d4019423961f80a32e8b959e39d2398126a57217b8796afed`

Exact clean/.html/slash variants permitted for all six approved fetchers; query variants denied; Google-Extended, GPTBot, ClaudeBot denied on both pilot pages and tested private/API paths. Existing Google-Extended inventory 80 of current 82 sitemap URLs; no change. These are robots preferences, not authentication or proof of crawler delivery.

Local repository checks: all documented source commands passed, 43 indexable guides, 2 guide exclusions, 97 sharing-image pages, 82 sitemap pages, zero publishing errors, 18 documented legacy warnings, 38 Python tests, 139 Node tests. Node uses the actual middleware with Web API request/response fixtures and synthetic security/CRM responses; no real forms or private URLs requested. Covers all Accept conditions, both GET/HEAD, representation separation (alternating requests), host/variant/query/method gates, stale content, auth, errors and redirects, preserving CSP, HSTS, CORS, frame and other upstream security headers, no-training Content-Signal, X-Robots-Tag, Vary merge, no-store and removal of old body metadata. Wrangler not installed locally, so this is not a local Wrangler deployment.

Example Markdown:
```
# Buying industrial premises for an equipment hire business in Brisbane

Canonical source: [https://represent.au/buying-equipment-hire-premises-brisbane](https://represent.au/buying-equipment-hire-premises-brisbane)

Author: [Nick O’Toole](https://represent.au/about), Founder & Director, Represent Commercial

Published: 2026-12-28
```
Source HTML is byte-for-byte unchanged. Hosted HTML must be compared against the existing preview baseline before approval.

## Preview and release gate

The initial branch deployment was verified as preview, returned 200 HTML and noindex before the pilot implementation. The final commit must be verified separately with GET/HEAD and alternating Accept variants, real served security headers, production HTML read-only checks, existing hosted publishing checks and visual QA. See the draft PR verification results. Keep the PR draft; never merge or publish without separate explicit approval. No actual booking or form submitted. Do not change PR #64, crawler permissions, security, analytics, discovery or production. Any unverified runtime results are not a pass. If preview is inaccessible, keep the branch local-only/deny public activation.

Rollback: remove the pilot changes or disable the verified hostname allowlist and close the draft PR; no account, zone or billing changes needed. Each converted GET uses one SHA-256 over existing HTML plus a stored string response, with no external inference costs. Actual future free-tier capacity, traffic and crawler usage remain unmeasured.
