# Actual Google SDK investigation, QA only

Do not merge or deploy this investigation to production. Keep PRs #64 and #176 unmerged and unchanged. Baseline main: `8ee54f6d46c04755ce24171d429b2fc4747aaeb3`.

The dedicated branch job loads the public Google tag SDK in disposable browser contexts using synthetic `.invalid` documents, a fixed synthetic client identifier and no forms. It compares top-level, hidden and focused frame behaviour, then repeats key cases using the existing campaign's Ads-then-GA4 configuration/loading order at desktop and narrow viewport widths. A narrow viewport is not a physical mobile-device test.

Transport overrides are installed before any SDK code: beacon/fetch calls are recorded locally; XHR, WebSocket, EventSource and popups are disabled. Independently, browser routing aborts all external requests except GET script reads at the two exact Google tag script paths for the two existing public tag IDs. CSP blocks connections and images; service workers are blocked. Navigations are fulfilled in memory at the synthetic origin. No production page, enquiry endpoint, CRM, calendar or private resource is loaded.

The local-only `sdk_isolation_checkpoint` call allows the real SDK to attach its own elapsed time to a captured payload. It is never transmitted to Google and is not a new website event, conversion definition or account setting. The runner does not supply an engagement-time value. Focused positive controls must capture SDK-computed time; missing transport or SDK loading fails rather than being interpreted as zero engagement.

Only sanitised synthetic observations are uploaded. No cookies, raw payload URLs, customer information, private reporting exports, credentials or SDK source are published. Dependencies are pinned and installed into runner temporary storage, not the website. All source measurement/form code, metadata and discovery policies remain unchanged. The investigation does not provide an exact correction factor for historical data or authorise a production implementation.

References: [Google engagement](https://support.google.com/analytics/answer/11109416?hl=en), [Playwright context routing](https://playwright.dev/docs/api/class-browsercontext#browser-context-route). The local guard test extracts and exercises the actual runner's policy and override functions without external network access.
