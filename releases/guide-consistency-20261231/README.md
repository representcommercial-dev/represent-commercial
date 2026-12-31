# Guide consistency remediation | 31 December 2026

Preview only. Base production main 08d51e10b75c392936382cb60b95440351f782ac. The 62-guide audit retained all existing canonical URLs, directory categories, approved facts/examples, service positioning and SEO/social titles. No new guide, redirect, crawler permission, tracking, confirmed booking events, CRM workflow or provider settings; PR #64 remains held. Reviewed all 16 open PRs, especially #14 (management switch form/analytics) and #20 (make-good content/checklist). This PR only affects existing presentation/CTA and breadcrumb metadata in those guides; do not merge either older branch or transfer its implementation. PR #152 covers a separate building-materials guide and is out of scope. Reconcile overlaps before those independent PRs are considered.

## Date provenance

The missing historical dates below are recorded by the original first-publication PR/commit and matching successful Cloudflare production deployment (UTC timestamps in production-date-evidence.json, converted to Australia/Brisbane dates). Original content dates remain unchanged if present. The trade and food guides' missing modification dates correspond to the published material wording changes #106/#104 on the same local date. Date-specific substantive advice remains subject to existing specialist-review caveats.

| Article | First release evidence | Publication date |
|---|---|---|
| Trade premises | #105, #106 follow-up | 2026-12-24 |
| Restaurant/food expansion | #103, #104 follow-up | 2026-12-24 |
| Buyer agent cost | #58 | 2026-12-18 |
| Lease negotiator | #68 | 2026-12-19 |
| Tenant representation cost | #53 | 2026-12-17 |
| Calculate commercial rent | #33 | 2026-12-10 |
| Choose tenant representative | #38 | 2026-12-11 |
| What buyer agent does | #39 | 2026-12-11 |
| Buy building business rents | #40 | 2026-12-11 |
| Management fee guide | #21 | 2026-11-28 |
| Make-good guide | new file in #17 design-content production release | 2026-11-17 |
| CGT guide | f676fc3704e4e9e52b42b6f359cba6d06819b6e3 direct publish commit | 2026-11-28 |

Make-good's previous dateModified 2026-11-16 records the existing pre-publication editorial revision; retain it as source evidence, not an invented subsequent revision date. CGT's existing tax research/source date and content are unchanged. Do not interpret publication dates as current specialist verification.

Three legacy pages (lease versus buy, avoiding the wrong property, owner leasing costs) entered the repository in the initial 24 September website release #1, but that release is not proof of original publication of pre-existing content. These remain documented historical date warnings pending evidence; no synthetic dates were added. All other publication warnings resolved.

## Bounded QA

Full-directory H1/Article/card/ItemList/llms alignment, breadcrumbs, booking labels, owner-side classifications and management placement checked in the new automated editorial test. All textual comparison content is retained in normal labelled flow; use responsive QA workflow for expanded FAQ and full text/cell bounds. Financial tables retain native semantics; the four affected captionless pages now have visible labels (two converted to labelled prose). Existing forms, tracking scripts, parameters and destination URLs remain unchanged except owner leasing's intentional classification (including opportunity type) and written links. No live form submission or calendar booking performed. The two-guide Markdown pilot is regenerated from canonical source; no new AI/crawler policy.

First browser pass exposed the 320px enlarged-text annual-rent cell, a short print control and the existing horizontally scrollable ten-year chart; corrected with mobile-safe financial table widths, minimum touch height and an independently focusable labelled chart scroll area. The clipping test distinguishes an intentionally visually hidden accessible 1px table header from a clipped visible cell, and takes segmented screenshots when a full article exceeds browser image limits.

The first screenshot review identified an anonymous table-caption sizing defect in the restaurant guide, even though prior geometry checks passed. A shared stacked-table caption rule applies across guide pages (with a local rule for the legacy management fees guide). The full responsive audit now independently measures every native table caption as well as labelled comparison captions.

Enhanced native-caption checks identified one remaining scroll-caption case in the off-market guide. Converted the hypothetical three-property comparison to the same labelled flow, preserving every feature, property label and value without requiring horizontal scrolling.
