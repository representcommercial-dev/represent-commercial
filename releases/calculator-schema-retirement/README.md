# Calculator schema completion and CGT calculator retirement

Baseline: `66c8a9cdf32bece7030f00eee517b69165185dd8`.

Nick authorised a separate PR to complete the five calculator schema updates, preserve formulas/forms/tracking, delete the CGT calculator, and leave PR #64 held. Merge and production deployment require separate approval.

## Five existing calculators

`/lease-vs-buy`, `/rent-review`, `/occupancy-cost`, `/renewal-vs-relocation` and `/effective-rent` each receive one additional initial-HTML JSON-LD graph containing `WebPage`, `WebApplication` and `BreadcrumbList`. The graphs follow existing calculator conventions, use self-canonical page/application/breadcrumb identifiers and reference the existing publisher and website. Names and descriptions reflect the existing tools. No new organisation, person, ratings, prices, dates or outcome claims are introduced.

Removing only the added metadata block reproduces each complete baseline HTML file byte-for-byte. Formulas, default values, visible content, controls, forms, field identifiers, routing, validation, attribution, analytics, scripts, styles and accessibility markup remain unchanged. This is metadata completion, not financial/tax validation or a claim to search features.

## Explicit retirement

The [retirement record](retired-paths.json) authorises deletion of `/cgt-calculator`. Its HTML source, one sitemap entry, one llms entry and six exact robots Allow rules (three search/user-fetcher and three Google-Extended variants) are removed. No redirect or replacement calculator is introduced. Source deletion was intended to return the existing noindex 404 page for all variants. Preview confirmed that response; the production clean-URL retention and corrective 410 route are documented below. Controlled QA must verify actual served responses.

The separate `/2027-cgt-changes-commercial-property` guide, its metadata and enquiry routing remain unchanged. Existing historical release records retain the original inventory; no retired content is copied into public release documentation.

All other crawler rules, Content Signals, Cloudflare-managed settings and security controls remain unchanged. The historical Google-Extended approval remains intact; tests explicitly subtract the retired path from current coverage and reconstruct its three prior rules only in memory for the original historical digest check. Future pages remain excluded without new approval. Current public inventory and Google-Extended coverage become 80/80.

## Validation and safeguards

Run all commands in [PUBLISHING-QA.md](../../PUBLISHING-QA.md). The checker now reports all 12 remaining public calculators as targets; each must have supported page/application/breadcrumb markup. Remove only the five resolved schema exceptions and retired calculator orphan exception. Preserve the other 18 warnings (14 article dates and four intentional noindex links).

Check metadata, JSON-LD references and visible calculator behaviour in preview; verify default results and responsive presentation without submitting forms or selecting appointments. Confirm retired variants return 404 and active page/discovery responses remain valid. Source preservation checks protect all existing calculator code and forms. No production mutation, indexing request, booking, enquiry or PR #64 change is authorised in this PR preparation.


## Production retirement follow-up

PR #149 removed the calculator source and inventories. The five updated calculators passed live recalculation and restoration checks. The production .html and trailing-slash paths returned noindex 404, and the new deployment and an uncached public query returned 404 for the clean path, but the exact clean URL still served a retained legacy asset. URL, prefix and zone-cache purges plus a redeployment of the same approved commit did not resolve that response.

The follow-up adds only an exact Pages file route for `/cgt-calculator`, returning HTTP 410 Gone with the existing error-page design, `no-store` and `X-Robots-Tag: noindex, follow`. It uses the documented ASSETS binding to load the pretty `/404` asset internally; it never forwards submitted data. No wildcard route, redirect, calculator, form, tracking or security setting is changed. The source calculator remains deleted. The isolated Node tests exercise GET, HEAD and POST without network or provider calls; preview must verify the real compiled route. Deployment of this corrective PR requires approval.
