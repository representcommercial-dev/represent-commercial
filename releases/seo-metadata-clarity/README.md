# SEO metadata clarity preview

Baseline main: `d03d61843a8834eca68527909caa843ba882fe24`. Nick approved proceeding with the audit recommendations; this branch implements only the proposed three metadata edits. Draft preview only; production deployment requires separate approval. PR #64 remains held and untouched.

## Changes

- Tenant Representation: use “Commercial Tenant Representation Brisbane | Represent Commercial” for the SEO, Open Graph and Twitter title.
- Commercial-rent guide: use “How to Calculate Commercial Rent | Represent Commercial” for those same title fields. Preserve Australian coverage in the description and article.
- Premises-search guide: replace the description with “Finding Brisbane premises? Learn how a tenant representative compares locations, checks costs and negotiates terms, with an illustrative warehouse cost comparison.” Keep meta, Open Graph, Twitter and Article descriptions aligned. The worked example itself is unchanged.

Exactly three logical metadata edits across ten fields. Visible page HTML, headings, examples, pricing, forms, attribution, executable scripts, styles, images and canonical URLs remain byte-identical to baseline. The only JSON-LD change is the premises-search Article description; identities, headline and dates are unchanged. No date is invented or synthetically refreshed for this metadata-only revision. Sitemap, llms, robots, guide/Insights cards and all crawler/security policies remain unchanged and accurate. No calculator, campaign, client-evidence or tracking change.

## Duplication and collision review, 30 December 2026

Retain all three existing canonicals. Reader, question and decision remain unchanged: established tenants choosing representation; business occupiers learning how to calculate commercial rent; established businesses comparing premises and search/negotiation requirements. Search terms reviewed: commercial tenant representation/advisory Brisbane; calculate commercial rent/per square metre; find commercial premises Brisbane; illustrative warehouse cost comparison/$37,000 example. No new page, subject variant or competing guide is created.

Compared current main and production pages, Guides, Insights, llms and sitemap inventory. Closest URLs are `/commercial-lease-negotiation-brisbane`, `/who-can-negotiate-a-commercial-lease-on-my-behalf`, `/commercial-lease-negotiation-checklist-brisbane`, `/effective-rent`, `/occupancy-cost`, `/how-to-compare-commercial-lease-offers` and the existing warehouse industry guides. Their negotiation-only, professional-role, checklist, calculator, comparison and industry-specific decisions remain distinct. Nothing is redirected, consolidated or removed.

Reviewed changed filenames in all 13 open PRs (#153, #152, #150, #110, #94, #92, #87, #64, #24, #20, #15, #14, #4). Only #110 and #15 share an edited file, `tenant-representation.html`; their patches do not alter the metadata fields changed here. No open PR edits either target guide. The industry guide in #152 and make-good guide in #20 have different readers/decisions. All unrelated reviews, including #64, remain unchanged. Recheck latest main, open PR overlap and actual served pages before any authorised publication.

## Validation and limits

Follow PUBLISHING-QA.md, both clean-path guide checks, hosted preview publishing audit and exact source/served metadata comparison. Verify the entire page body, styles, links, forms and executable scripts are unchanged, not merely selected form fields. Keep the existing 15 date warnings visible; add no baseline exceptions. Preview noindex is intentional, while canonicals remain production URLs. Recent live browser evidence at this exact baseline is available from PR #171; a new full visual/performance run is not implied by a metadata-only source comparison. No live enquiry, appointment, CRM record or indexing request is authorised by this change.
