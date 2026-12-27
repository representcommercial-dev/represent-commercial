# Calculator content, discovery and service pricing review

Branch: `draft/calculator-pricing-accessibility`. Base: `c2a96dc0d4f28cf3c63cabb1f788b03912056d74` (current main). Material changes made 27 December 2026. [Draft PR #128](https://github.com/representcommercial-dev/represent-commercial/pull/128). [Review preview](https://draft-calculator-pricing-acc.represent-commercial.pages.dev/renewal-vs-relocation). Draft for Nick’s approval only. No merge or production publication is authorised.

## Scope and files

* `llms.txt`: adds one Book a Discovery Call link under Pages and six newly inventoried calculator links under Tools. The existing SMSF entry and all previous content are retained.
* `renewal-vs-relocation.html`: engine-matched five-year renewal/relocation comparison.
* `acquisition-yield.html`: total acquisition cost, yield and equity example.
* `rental-reversion.html`: passing and reversionary income/value example.
* `yield-value.html`: gross income to net yield and capitalised value example.
* `vacancy-vs-rent-reduction.html`: five-year vacancy versus lower rent example.
* `wale-calculator.html`: adds a table to the retained WALE example and explains date rounding.
* `calculator.html`: rent-offset methodology, table and interpretation.
* `lease-vs-buy.html`: retains the existing linked example and adds a self-contained cash-purchase table.
* `smsf-commercial-property-calculator.html`: acquisition funding, reserve and annual cash-flow example.
* `cgt-calculator.html`: table illustrating the existing simplified model, with exclusions and ATO guidance.
* `tenant-representation.html`: visible concise pricing section before the lower enquiry.
* `buyers-agency-owner-occupiers.html`: equivalent pricing section with four illustrative 2% fees.
* `sitemap.xml`: genuine lastmod updates for five existing entries plus seven newly indexable calculator entries, bringing the total to 67 unique URLs.
* `GUIDE-AUTHORING.md`: permanent static-calculator and conversion-page discovery requirements.
* `releases/calculator-pricing-accessibility/REVIEW.md`: this audit and review handoff.

Nick subsequently approved adding all seven previously noindex calculators to indexing. Their robots metadata changes to `index, follow`; all other titles, descriptions, canonical URLs and identity metadata stay unchanged. This approves the PR scope, not merge or deployment.

No scripts, engines, defaults, controls, forms, paid landing pages, provider configuration, attribution or conversion definitions changed. No new dependencies, requests, pricing products or forms. New presentation reuses existing service/calculator layouts and scoped text-table styling. Adequate existing content is retained.

## Complete calculator audit

All 13 public-facing calculators discovered from source, sitemap, Tools and Insights were reviewed. Initial HTML coverage below refers to the baseline, not dynamic results that appear after JavaScript. All retain their explanation, specialist disclaimers, internal service links and existing conversion route.

| Calculator | URL | Existing worked example / static coverage | Change | Mathematical verification |
| --- | --- | --- | --- | --- |
| Lease vs Buy | [/lease-vs-buy](https://represent.au/lease-vs-buy) | Linked numerical guide example and methodology; no self-contained input/output example table | Retain existing example; add cash-purchase case | Five-year ownership position $1,000,000 versus leasing $788,025; difference $211,975, verified using existing model |
| Effective Rent & Incentive | [/effective-rent](https://represent.au/effective-rent) | Adequate static example, table, explanation, interpretation, exclusions | None | $500,000 face rent − $50,000 incentive = $450,000; $90,000 annual effective rent, engine verified |
| Renewal vs Relocation | [/renewal-vs-relocation](https://represent.au/renewal-vs-relocation) | Methodology and decision guidance; dynamic result table only | Add five-year table, input recipe and interpretation | $595,000 renew versus $607,500 relocate; $12,500 difference, engine verified |
| Rent Review | [/rent-review](https://represent.au/rent-review) | Adequate static five-year example and table | None | $100,000 × sum(1.03^0…1.03^4) = $530,913.58, displayed $530,914 |
| Occupancy Cost Comparison | [/occupancy-cost](https://represent.au/occupancy-cost) | Adequate static examples, tables, methodology and interpretation | None | $375,000 over five years / $75,000 annually, engine verified; year-one comparison $190,000 versus $207,000 |
| SMSF Commercial Property | [/smsf-commercial-property-calculator](https://represent.au/smsf-commercial-property-calculator) | Extensive method, assumptions and exclusions; initial results depend on JS | Add acquisition and cash-flow table | $478,025 cash needed, $21,975 left, $28,025 reserve shortfall; $55,821.52 annual debt service and $4,178.48 surplus, engine verified |
| Acquisition Cost & Yield | [/acquisition-yield](https://represent.au/acquisition-yield) | Methodology and dynamic tables; no populated static example | Add input/output table | $1,078,025 total cost; $478,025 equity; 6.96% yield on cost and 6.90% cash on cash, engine verified |
| WALE | [/wale-calculator](https://represent.au/wale-calculator) | Existing accurate prose example and method; dynamic tenancy table | Retain prose; add static table and date explanation | ($300,000 × 5 + $100,000 × 1) / $400,000 = 4.00 years; actual-date rounding explained |
| Rental Reversion & Value Uplift | [/rental-reversion](https://represent.au/rental-reversion) | Methodology and dynamic tables; no static numerical example | Add example and interpretation | $170,000 passing / $190,000 reversionary net income; $283,333.33 indicative uplift after $50,000 capture cost, engine verified |
| Vacancy vs Rent Reduction | [/vacancy-vs-rent-reduction](https://represent.au/vacancy-vs-rent-reduction) | Methodology and dynamic tables; no populated static example | Add five-year comparison | $518,000 wait versus $539,000 lease now; $21,000 difference, engine verified |
| Net Yield & Property Value | [/yield-value](https://represent.au/yield-value) | Methodology and dynamic sensitivity tables | Add static input/output example | $180,000 annual net income / $3m = 6%; 5.66% on $3.18m total cost, engine verified |
| Rent Offset Saving | [/calculator](https://represent.au/calculator) | Description and disclaimer; outputs initially $0, no static example/method | Add method, example, exclusions and interpretation | $12,000 × 15.2 / 30.4 = $6,000 balance; at 6%, $360 annual and $3,600 over ten years |
| CGT Treatment | [/cgt-calculator](https://represent.au/cgt-calculator) | Existing method and qualifications; results/charts require JS | Add table for existing simplified model | $1,628,894.63 sale, $1,343,916.38 indexed base; former comparison $147,790.24 / indexed $133,939.78; difference $13,850.46, engine verified |

The renewal example uses six rent-free months ($52,500) on $105,000 starting annual rent rather than the suggested $50,000 lump-sum incentive. The existing engine accepts months and values them at starting net rent. Renewal uses 1.5 months ($15,000). No review, outgoings or overlap are assumed. The engine has not been altered to fit the example. Fit-out contributions belong in net tenant fit-out cost, not in rent-free months as well.

All added examples are server-delivered semantic HTML, with captions, column and row headings, GST basis, units, assumptions, exclusions and practical interpretation. They distinguish annual amounts from term totals and nominal values from discounted comparisons. Rates, fees, rents and reserves are hypothetical unless explicitly attributed. The static tables require no JavaScript.

## Final tenant pricing copy

### How much does tenant representation cost?

At Represent Commercial, a full property search and commercial lease negotiation starts from **$7,500 plus GST**.

If you have already identified premises or are negotiating a lease renewal, a more limited engagement may be available. Fees depend on the scope of work, the complexity of the negotiation and the assistance required.

In some circumstances, the landlord may meet the tenant representation fee. Any such arrangement is disclosed before appointment. When appointed as your tenant representative, we act for you.

The initial Discovery Call is complimentary. Scope and fees are confirmed in writing before work begins.

[Read our guide to commercial tenant representation fees in Brisbane](https://represent.au/how-much-does-a-commercial-tenant-representative-cost-brisbane).

## Final buyer pricing copy

### How much does a commercial buyer’s agent cost?

Represent Commercial’s standard fee for a full property search and acquisition is **2% of the purchase price plus GST**, subject to the agreed scope and any applicable minimum fee.

For example, the indicative fee on a $1,000,000 commercial property purchase is $20,000 plus GST.

The scope of the engagement, any engagement payment, applicable minimum fee and payment arrangements are confirmed in writing before appointment.

The initial Discovery Call is complimentary.

| Purchase price | Fee excluding GST |
| --- | --- |
| $750,000 | $15,000 |
| $1,000,000 | $20,000 |
| $1,500,000 | $30,000 |
| $2,000,000 | $40,000 |

These figures illustrate the standard 2% calculation before any minimum fee adjustment or separate engagement payment. Confirm the fee basis and treatment of any engagement payment in your written appointment.

[Read our guide to commercial buyer’s agent fees in Brisbane](https://represent.au/how-much-does-a-commercial-buyers-agent-cost-brisbane).

Both sections match the current authoritative fee guides and conflict disclosures. No new minimum, fee-credit rule or payment trigger has been introduced. Existing FAQs remain intact.

## SEO, discovery and production baseline

* Production and repository llms.txt and sitemap.xml matched before editing. Booking was the only sitemap URL missing from llms.txt.
* All 60 canonical sitemap URLs returned HTTP 200 in the production baseline. Ten additional discovery/tool requests also returned 200. Booking has its self-canonical, indexable robots metadata, no restrictive X-Robots-Tag and existing clean, .html and trailing-slash allowances.
* Updated llms.txt covers all 67 sitemap URLs exactly as a unique URL set. It has 67 unique canonical links and 68 contextual entries because Lease vs Buy remains linked from Pages and Tools. No original entry was removed.
* All 67 proposed sitemap paths have existing access for the six approved search/user fetchers, exact variant rules and query exclusions. Served robots.txt includes Cloudflare-managed content followed by the origin rules. No robots.txt or Cloudflare changes are necessary.
* Seven tools were noindex in the production baseline: /calculator, /cgt-calculator, /smsf-commercial-property-calculator, /yield-value, /rental-reversion, /acquisition-yield and /vacancy-vs-rent-reduction. Nick’s follow-up instruction, “Add to indexing”, authorises making all seven indexable in this PR. Each now has `index, follow`, one self-canonical, one sitemap entry dated 27 December 2026 and one Tools inventory entry. Existing clean, HTML and slash crawler rules already allow them, so no robots.txt or Cloudflare permission expansion is needed. Production remains unchanged until separate release approval.
* Existing Google-Extended rules have approved exact-path exceptions and an origin ai-train=yes signal for those exceptions. Cloudflare also prepends a default Disallow. This existing configuration is preserved, not described as a blanket Google-Extended block or changed by this PR. Other training policies, private/API paths and query restrictions remain unchanged.
* Metadata is preserved except the seven explicitly approved robots directives. H1s, canonical URLs and structured data are byte-preserved. No pricing schema or new entities added. Sitemap now has 67 unique URLs: the original 60 plus seven newly indexable tools, with genuine modification dates.

## Existing discrepancies and limits

1. **SMSF inventory inconsistency reconciled in this PR:** the original noindex/inventory mismatch is addressed by Nick’s approval to index the calculator. Its existing llms entry is retained and aligned with indexable source metadata and a new sitemap entry. The production mismatch remains until authorised deployment. Other specialist reviews remain open; the indexing change does not assert tax, SMSF or investment advice suitability.
2. **Lease vs Buy duty rounding:** existing qldDuty uses a continuous percentage rather than rounding each part of $100 upwards as QRO specifies. At $1,000,001 it calculates $38,025.0575, versus $38,030.75 under the published general rates. No engine change made. New example uses exactly $1,000,000, where the methods agree. Separate approval is needed for a functional fix and relevant regression tests.
3. CGT and SMSF tools retain their existing simplified models and legal qualifications. New numerical tables illustrate those models and do not establish tax liability, compliance, lending eligibility or investment suitability. Existing specialist reviews remain open.
4. **Existing editorial claim:** the acquisition-yield methodology says acquisition costs “routinely” remove 30 to 40 basis points. This is not verified market evidence and the actual gap depends on costs and yield. The new hypothetical case produces about 54 basis points. The original sentence is retained; recommend separately replacing it with a transaction-dependent explanation.
5. Production transforms email markup and adds its existing Cloudflare scripts. Content and discovery comparisons account for those transformations; no account settings were changed.

Official sources checked 27 December 2026: [QRO general transfer duty rates](https://qro.qld.gov.au/duties/transfer-duty/calculate/rates/), [ATO CGT reform guidance](https://www.ato.gov.au/individuals-and-families/investments-and-assets/capital-gains-tax/capital-gains-tax-reform), [ATO LRBA provisions](https://www.ato.gov.au/about-ato/new-legislation/in-detail/superannuation/limited-recourse-borrowing-arrangement-provisions). New content does not add new statutory thresholds or SMSF rules. Source links and financial assumptions should still receive the appropriate specialist review before reliance.

## Validation status

Source validation after the approved indexing update: 932 assertions passed, including unchanged executable scripts, JSON-LD, form markup, controls, metadata except the seven approved robots directives, and H1s, static-table accessibility, sitemap canonicals and indexability, all six retrieval crawlers and existing policy preservation. Engine-extracted/offline arithmetic checks: 31 assertions passed. Both existing repository publishing scripts passed (28 indexable directory guides plus two existing noindex guide exclusions; sharing checker covers homepage and 82 image pages). No package.json or additional repository test suite is present on current main. Git diff whitespace check passed.

Hosted preview checks after the indexing addition: **140 passed**, covering all 15 reviewed calculator/service pages, booking and the three discovery files, exact static example tables in the initial response, canonical/robots/schema/form preservation and HTTP 200 reads of the production booking page using each of the six approved fetcher names. Preview hosting sends its intentional noindex response header; source indexability now reflects the seven explicitly approved changes; other noindex policies remain unchanged. This preview header must not be mistaken for a production-page restriction.

**Responsive and manual review:** 48 layout checks across the 12 changed HTML pages at 375px, 390px, 768px and 1440px found no page-level overflow or overflowing new tables. Visually reviewed renewal examples, SMSF tablet content and both service pricing sections at representative phone and desktop sizes against the existing design. All 13 calculators’ initial rendered outputs matched the baseline preview. A representative input on each changed its output and restored the original result when reset. The full renewal scenario was entered in controlled preview and produced exactly $595,000 renewal / $607,500 relocation. Native methodology disclosure worked with the keyboard. No console errors were captured on the 13 calculator pages.

**Booking:** the existing tenant service hero booking action reached the preview `/book-a-call`; Show available times loaded the unchanged HighLevel Premises Discovery Call calendar. No slot was selected, no contact details entered and no booking or enquiry submitted. Existing forms and attribution are byte-preserved; downstream submission/CRM processing was intentionally not tested.

**Performance:** no scripts, dependencies, stylesheets or network resource references added. Only inline scoped CSS and HTML content were added; no extra render-blocking request. This is a source/resource and visual check, not a lab performance score or a guarantee about real-user timings.

**CI:** Guide publishing checks passed on indexing implementation commit `f22052a501e4e1c18a0ccfe3db46ac96f4e9cf19`, run 52061529126. The hosted readback of that implementation passed all 140 checks. Subsequent review-note changes do not modify the site HTML or calculator logic.

**Screenshots supplied with the handoff:** renewal example at desktop, 390px and 375px; SMSF example at 768px; tenant pricing at desktop/mobile; buyer pricing at desktop/mobile. Local evidence folder: `outputs/small-office-guide-20261225/calculator-pricing-accessibility-evidence/`. The screenshot and audit evidence are review artefacts, not new website download assets.

**Sources:** QRO and ATO CGT guidance both returned HTTP 200. The ATO page required a curl retry after the system Python TLS client failed; its server-delivered guidance was then read successfully. Production has only been read for baseline verification. The new content is not live. After authorised publication, verify the served changed pages, canonical/indexability, llms.txt, sitemap.xml and effective Cloudflare-managed robots rules.

PR #64 remains held and untouched. No live enquiry, booking or test conversion has been submitted. No unrelated PR or review has been changed.

## Approved calculator indexing addition

The following canonical URLs are added to sitemap.xml exactly once and are indexable in the PR source:

* https://represent.au/smsf-commercial-property-calculator
* https://represent.au/acquisition-yield
* https://represent.au/yield-value
* https://represent.au/rental-reversion
* https://represent.au/vacancy-vs-rent-reduction
* https://represent.au/calculator
* https://represent.au/cgt-calculator

All seven already have exact clean, .html and trailing-slash allowances in the existing approved retrieval group. Robots.txt, training policies, Google-Extended permissions, Cloudflare settings, calculator logic, presentation, tracking and forms are unchanged by this indexing addition. No rankings or indexing outcomes are promised. The preview platform’s own noindex header remains appropriate for review deployments; after approved publication, verify the production headers and page-level robots directives and submit these canonical URLs through the existing Search Console process if appropriate. No production reindex request or deployment has been performed.
