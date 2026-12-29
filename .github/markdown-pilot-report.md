# Markdown for Agents pilot (preview validation and approved production release)

29 December 2026. Original preview base: `fa1e03630b8dee36a67764456ccd95e2ac92495d`.
Branch: `pilot/markdown-for-agents-preview`. The sections below through the original release gate record the historical preview-only validation. Nick subsequently explicitly approved enabling the same two-guide pilot on represent.au; see the production release section. PR #64 remains held.

## Scope and implementation

Exactly two existing guide paths, no queries, GET/HEAD, explicit positive Markdown Accept preference. Production `represent.au`, its www and Pages aliases, all other hosts and all other paths deny conversion. The sole allowed public hostname is the exact branch alias confirmed by the existing Cloudflare Git integration (deployment `bacc3859-f5bd-4791-a796-4f6fcbdb5bc3`, preview environment, branch and base SHA verified): `pilot-markdown-for-agents-pr.represent-commercial.pages.dev`. Loopback is allowed for local checks. No Cloudflare configuration or additional subscription is required. The full raw upstream GET source SHA-256 is checked before conversion; source mismatch, non-200/non-HTML/authenticated/partial response or incompatible Content-Signal remains baseline. HEAD has no entity to hash and never includes a body.

Generate locally from the unchanged HTML using only the Python standard library:
```sh
python3 scripts/generate_markdown_pilot.py
python3 scripts/generate_markdown_pilot.py --check
python3 -m unittest discover -s scripts -p 'test_*.py' -v
node --test scripts/test-markdown-pilot.mjs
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

The initial branch deployment was verified as preview, returned 200 HTML and noindex before the pilot implementation. Commit `02c2199c3a69e55f777884270534a721bb558c64` was deployed successfully as Cloudflare preview `622109ce-c56e-49fd-8f02-71c3aef99f8f` and the exact branch alias was verified. Hosted measurements:

| Guide | Served HTML bytes | Served Markdown bytes | Reduction |
| --- | ---: | ---: | ---: |
| Equipment hire | 103174 | 42532 | 58.78% |
| Appointment timing | 85594 | 28369 | 66.86% |

All 31 initial public HTTP requests returned 200. Both Markdown GETs matched generated bytes exactly. HTML for both matched the pre-pilot preview baseline exactly; missing/wildcard/zero-q/HTML-preferred Accept kept HTML, higher Markdown preference returned Markdown. Five additional sequential alternating requests per guide reproduced exact variants; HTML and Markdown HEAD requests downloaded zero bytes. The non-pilot guides collection and deployment-hash alias also served unchanged HTML, demonstrating exact alias gate.

Observed headers on both guides: HTML `Content-Type: text/html; charset=utf-8`, `Vary: Accept`, baseline `Cache-Control: public, max-age=0, must-revalidate`, and `X-Robots-Tag: noindex`. Markdown GET/HEAD returned `Content-Type: text/markdown; charset=utf-8`, `Vary: Accept`, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Content-Signal: search=yes,ai-input=yes,ai-train=no,use=full`. The platform emitted fresh matching Content-Length on Markdown GET only (not the old HTML length). ETag, Content-Encoding, Content-Range and Last-Modified absent. Actual CORS *, nosniff and strict-origin-when-cross-origin referrer policy matched baseline. CSP, HSTS, X-Frame-Options and Permissions-Policy were absent on the tested live responses; mocked preservation passed, not evidence those policies are active. No zone/project security settings changed.

Production read-only HTML and explicit Markdown Accept returned only HTML on both paths. The served document matched the unchanged source exactly after narrowly decoding the existing random Cloudflare email protection wrapper and removing the existing platform email-decode script and conditional Cloudflare Insights beacon. Production's existing source tracking scripts unchanged. No pilot Content-Signal, Vary, or noindex headers leaked to production. Concurrent unrelated main update c0c625a9 only changed the owner-occupier service HTML and sitemap; pilot branch does not modify those paths or rebase unrelated work.

The hosted publishing audit returned 82/82 sitemap URLs HTTP 200, zero errors and the same 18 legacy warnings. Desktop browser at 1363px rendered both guides and representative homepage, service, guides, Lease vs Buy calculator and contact pages without document overflow; the guide FAQ Enter key opened/closed, form and booking links remained present; real 20-minute HighLevel calendar loaded and no time was chosen. Default calculator result rendered. Browser extension errors were separate from the site. Responsive QA: the local Chromium download was unavailable, so the existing GitHub Actions Ubuntu 24.04 runner used its installed Chrome 158.0.8127.88 and ChromeDriver to render a loopback mirror of the exact PR source at 375×812, 390×844, 768×1024 and 1440×900 CSS pixels. All eight public page responses and 37 referenced local assets were verified byte-identical to the isolated hosted preview (using the existing preview Clarity removal). The initial [runner matrix](https://github.com/representcommercial-dev/represent-commercial/actions/runs/52441483956) passed 32/32 page/viewport checks, with font loads, no horizontal document overflow, contained tables, both guides’ five tables/ten FAQs/two booking links/one form each, keyboard mobile menu and FAQ interaction, default calculator output and calendar load control, zero unexpected write requests and zero local uncaught JS exceptions. The 22 screenshots were reviewed: guide heroes and representative tables, and six representative mobile page heroes. The initial contact screenshot captured the existing reveal animation in progress; the test was tightened to wait for the heading to become fully opaque before capture and fail if it does not. See the final PR check and screenshot evidence for the rerun. This is real responsive Chrome rendering of matching preview content, not remote live mobile-device testing. Network limited to loopback and public Google Fonts; analytics/submission endpoints isolated. No site runtime or markup changed for the responsive checks. Private-path and hidden module exposure checks are local synthetic and source/build-structure checks only, not live private requests. No live booking or form submitted.

Existing guide publishing workflow passed on GitHub. First Markdown CI run rejected the runner's obsolete `--experimental-default-type=module` flag after generation/parity passed; workflow command corrected to standard `node --test`, also passing locally on Node 24. Confirm updated commit checks in PR #156.

Keep the PR draft; never merge or publish without separate explicit approval. Do not change PR #64, crawler permissions, security, analytics, discovery or production. Any unverified runtime results are not a pass.

Rollback: remove the pilot changes or disable the verified hostname allowlist and close the draft PR; no account, zone or billing changes needed. Each converted GET uses one SHA-256 over existing HTML plus a stored string response, with no external inference costs. Actual future free-tier capacity, traffic and crawler usage remain unmeasured.


## Separately approved production release (29 December 2026)

Nick explicitly approved the next stage after reviewing PR #156 and the completed 32/32 responsive matrix. Release authorisation is strictly limited to serving Markdown at the two manifest canonical paths on exact HTTPS `represent.au`; the verified existing branch preview and loopback remain eligible. No other hostname, aliases, path variants, queries, private routes, or methods are authorised. No account/zone/project configuration, subscription, crawler policy, discovery file, Google-Extended approval, guide HTML, CRM, form, booking, consent or analytics file changes. PR #64 is held. No expansion by this release.

The main head at approval was `c0c625a9d946d82fad438a83639ab063f49a4df6`, already deployed in production, with only the unrelated approved buyer service-page and sitemap date changes since the original preview base. Both exact updated main blobs were incorporated intact, with main recorded as a parent. The release diff contains the original nine pilot paths only. Both guide source hashes and generated Markdown remain unchanged.

Production ordinary HTML retains the original response stream, headers and all instrumentation including Clarity; only eligible HTML responses acquire merged Vary: Accept. SHA-256 validation reads an upstream clone only when Markdown GET is selected. Production HEAD uses the same manifest eligibility and negotiation headers with no entity (the existing HEAD limitation: no source body to hash). Auth, range, private upstream responses and non-eligible requests retain the original response. Markdown removes only changed-entity metadata, is no-store, and sends the approved no-training Content-Signal. Preview preserves noindex; production preserves the actual upstream X-Robots-Tag without adding preview-only noindex to the shared canonical article URL or relaxing any existing restrictive policy. Robots preferences do not authenticate access; existing approved/blocked crawler inventories and Cloudflare enforcement are unchanged.

Local exact-current-main publishing checks: 43 indexable guides, 97 sharing-image pages, 82 sitemap pages and 80 Google-Extended approved pages, 38 Python tests, zero publishing errors, 18 existing warnings. Expanded actual-middleware fixture matrix: 245 Node tests, all passing, including full GET/HEAD Accept preferences on both preview/loopback and production, original HTML and metadata, alternate requests, invalid host/paths/queries/methods, auth, private/partial/error/stale responses, restrictive signals, and preservation of upstream robots and security headers. The release must pass both existing GitHub workflows, responsive checks and the isolated hosted preview before merge. Verify actual production after the Git-integrated deployment succeeds, including normal HTML parity (only the previously documented Cloudflare platform transforms are allowed), exact Markdown, header/cache behaviour, public discovery files and hosted publishing audit. Record deployed commit and measured responses in the PR verification record. No real booking or form submission; no private live probes.

Rollback for a failed smoke check: revert this isolated release, preserving unrelated main changes; an existing previous successful production deployment can be restored if there is no concurrent deployment and the rollback scope is verified. No account settings or paid feature required. Actual future crawler uptake, ranking and production resource usage have not been established by this pilot.
