# Campaign parent-page engagement candidate

Review only. Baseline: `8ee54f6d46c04755ce24171d429b2fc4747aaeb3`.

The production Google SDK investigation found that the existing hidden, form-free child documents omit foreground engagement time and can emit a 90% scroll before the visitor scrolls the campaign page. This candidate addresses the two owner-occupier campaign pages only: `/buy-business-premises` and `/buy-business-premises-brisbane`. It does not change organic services, CRM delivery, attribution or the booking journey.

## Proposed behaviour

- Keep Google in a form-free, inaccessible child document. A CSS-hidden, inert 1px frame with noninteractive overflow prevents its empty document from satisfying the automatic 90% threshold. Browser QA must verify this with the actual SDK.
- Measure parent visibility, document focus, monotonic elapsed time and numeric scroll geometry with first-party code. Do not inspect event targets, keys, values or form contents. Sample once per second without sending periodic events. Exclude clock gaps over five seconds and stop accruing after five minutes without pointer, keyboard, scroll or foreground activity.
- Send accrued foreground milliseconds only on foreground loss, pagehide, a genuine parent 90% scroll or an already accepted enquiry. Returning from BFCache starts a fresh clock without crediting frozen time. Delivery on exit is best effort, not a guarantee.
- Add one **non-conversion GA4 event**, `passive_engagement`, with measured `engagement_time_msec`, following [Google's documented passive-event approach](https://developers.google.com/analytics/devguides/collection/ga4/sessions). No new key event, advertising conversion, account setting or tag is created. This can legitimately affect engaged-session metrics; it is not evidence of a qualified lead.
- Reuse GA4 `scroll` with `percent_scrolled: 90` once per actual campaign page. Drain the same elapsed-time buffer, so scroll and passive events do not duplicate that time. Do not write SDK-internal `_et` or manually emit reserved `user_engagement` events.
- Accept only exact numeric bridge messages from the authorised same-origin parent and exact campaign path, under both existing measurement gates. Enforce sequence, lifetime budget and one scroll. Reject accessor properties, additional fields, arbitrary event names and conversion messages.

The same-origin frame limits accidental automatic form observation; it is not a security sandbox against malicious third-party code. No additional security guarantee is claimed.

## Preserved

Existing pageview configuration, accepted-enquiry event names/payloads and de-duplication; Google Ads, GA4, Meta and OpenAI IDs; field identifiers, validation, CRM routing, booking logic and attribution; page content, metadata, form notices and visual design; robots, sitemap, llms inventory and pinned Google-Extended permissions. Previous versioned assets remain intact for comparison and rollback.

The standard preview hostname and `rc_test=1` keep production telemetry disabled. The actual-SDK browser test substitutes local fixture HTML at the guarded production origin without requesting production pages. Only static Google SDK JavaScript GETs are allowed outside the runner; collection is intercepted and answered in memory, all other requests are blocked, and DNS restricts outbound hosts to the static SDK host. It uses synthetic field values and never submits a form or appointment.

## Validation and approval

`scripts/test-campaign-engagement.mjs` tests accounting, idle/gap/focus rules, BFCache, failure handling and bridge validation. `scripts/qa/campaign-engagement-correction/run.mjs` exercises the real loaders and SDK, genuine browser focus transitions, scroll timing, QA suppression, canary exclusion and eight responsive layouts. Sanitised observations and screenshots are retained by the dedicated PR workflow. Publishing and existing regression suites must also pass. Preview noindex is intentional; campaign indexing policies remain unchanged.

Playwright's [default focused-page emulation](https://playwright.dev/docs/pages) masks tab switching even when a second CDP session asks to disable it. `native-focus.mjs` changes exactly one verified override in the temporary, pinned 1.66.1 test installation, failing if its signature changes. Headed Chrome then supplies actual document focus/visibility. No page API, Google SDK or production asset is patched for testing.

Actual test results, hosted preview URL and any limitations belong in the draft PR. No merge or production deployment is authorised. PRs #64, #176 and #177 remain untouched. No Search Console discrepancy, ranking, indexing or AI citation improvement follows from this measurement-only candidate.
