# Building materials supply guide: duplication review

Review date: 28 December 2026. Baseline/current main: `987bfa04025318b3d756712836be98752e657614`.

**Decision: CREATE**, following the mandatory source, live and open-PR check before article implementation.

## Reader, question and decision

Established timber, plumbing, hardware, landscape, roofing, steel, tile and other building product suppliers buying premises for their own operations. Which property supports trade-counter sales, product display, customer collection and bulk/long-stock logistics without overcommitting inventory and customer-credit working capital?

Searches covered the proposed title and clean slug, building materials/products/supply premises, hardware and trade supplies, timber merchant, plumbing/electrical merchant, showroom warehouse, outdoor storage/display, trade-counter acquisition and gross-margin/occupancy-cost question variants. Initial HTML headings, canonical titles, content, examples, service/FAQ/calculator pages, directory, sitemap, llms inventory and redirects were reviewed. Generic construction-material hazards in the due-diligence guide are not a competing merchant acquisition decision.

## Live evidence, not just source inventory

A read-only production check retrieved `/guides`, `/sitemap.xml`, `/llms.txt` and `/robots.txt`, then all 82 public sitemap URLs. All 82 returned HTTP 200 with matching clean production canonicals. Canonical titles and headings were recorded. All 14 proposed internal destinations were included and verified live. The proposed canonical returned 404, and no directory card, inventory entry, alias or competing merchant guide was found. The two approved visual references also returned HTTP 200. Source and live content checks agree on the distinct guide gap; web-search absence alone was not used as evidence.

## Closest audience/decision/evidence comparison

| Live canonical and repository file | Existing audience and decision | Evidence overlap and distinct contribution |
| --- | --- | --- |
| `/buy-warehouse-trade-business-brisbane` (`buy-warehouse-trade-business-brisbane.html`) | Contractors choosing whether to own an operating base for crews, vehicles, tools and jobs | Shared acquisition basics and loading; not a merchant sales/display/collection facility. Retain and link both ways. |
| `/buying-warehouse-wholesale-distribution-brisbane` (`buying-warehouse-wholesale-distribution-brisbane.html`) | Wholesalers/distributors choosing storage and freight throughput | Inventory, loading, working capital and location overlap. Existing examples concern pallet capacity, dispatch constraints and freight costs; the new guide concerns merchant formats, trade counters, customer displays and a gross-margin sales threshold. |
| `/buying-equipment-hire-premises-brisbane` (`buying-equipment-hire-premises-brisbane.html`) | Hire operators choosing a branch/depot for fleet storage, returns and servicing | Shared customer collection, hardstand and visibility. Its utilisation and per-hire contribution examples differ from selling materials at an incremental gross margin. Link where the business also hires equipment. |
| `/buying-logistics-transport-depot-brisbane` (`buying-logistics-transport-depot-brisbane.html`) | Fleet operators selecting hardstand, parking and depot access | Shared pavement/loading/access; no merchant selling/display/long-stock decision. |
| `/buyers-agency-owner-occupiers` (`buyers-agency-owner-occupiers.html`) | Established occupiers appointing buyer representation | Organic service/appointment page. The guide explains a specialist property decision and links to that service; it is not another service landing page. |

Closest URLs were fetched directly at `https://represent.au` plus each clean path above and compared against current main. Existing freehold/strata, SMSF, due-diligence, pricing, costs and lease-versus-buy resources remain canonical for general advice; use contextual links rather than duplicating their full instruction or calculators. No consolidation, redirect or removal is proposed.

## Every open PR, including drafts

All 11 open PRs were refreshed and their descriptions, changed filenames and added/proposed copy inspected. No competing merchant guide or target canonical was found. Three large non-editorial JSON/registry patches in #64 were absent from the patch response; their exact head files were also inspected locally. They contain no competing merchant copy. No PR was modified during this review.

| PR | Proposed work | Overlap/conflict assessment |
| [#150](https://github.com/representcommercial-dev/represent-commercial/pull/150) | Return Gone for the retired CGT calculator URL | Retired CGT response only. Held; do not merge as part of this guide. |
| [#110](https://github.com/representcommercial-dev/represent-commercial/pull/110) | Draft: Add negotiation-only section to Lease or Renew | Tenant negotiation-only service copy; different leasing decision. |
| [#94](https://github.com/representcommercial-dev/represent-commercial/pull/94) | Preview the Insights market research card | Insights research card. New guide does not alter curated Insights. |
| [#92](https://github.com/representcommercial-dev/represent-commercial/pull/92) | Add standalone Brisbane Industrial Strata Report landing page | Strata research/report access, not merchant premises selection; possible shared sitemap maintenance only. |
| [#87](https://github.com/representcommercial-dev/represent-commercial/pull/87) | Add Brisbane strata report request to Buy Business Premises | Research request on owner-occupier page; shared file, separate section and intent. Preserve held proposal. |
| [#64](https://github.com/representcommercial-dev/represent-commercial/pull/64) | Draft: held enquiry intake, coherent attribution and booking confirmation | Enquiry/attribution engineering and specialist holds. No editorial guide changes; keep head and hold untouched. |
| [#24](https://github.com/representcommercial-dev/represent-commercial/pull/24) | Add Premises Decision Diagnostic | Premises decision diagnostic, not a merchant guide; shared sitemap maintenance only. |
| [#20](https://github.com/representcommercial-dev/represent-commercial/pull/20) | Update Make-Good guide title and add a handover checklist | Tenant make-good checklist; different decision. |
| [#15](https://github.com/representcommercial-dev/represent-commercial/pull/15) | Exclude staging and authorised tests from production measurement | Broad analytics isolation edits; shared legacy HTML files, but no new merchant copy. Preserve current approved tracking, do not merge held code. |
| [#14](https://github.com/representcommercial-dev/represent-commercial/pull/14) | Improve management-switch article enquiry journey | Property-management switching enquiry journey; owner audience, unrelated. |
| [#4](https://github.com/representcommercial-dev/represent-commercial/pull/4) | Improve vacancy calculator for an owner enquiry pilot | Owner vacancy calculator/enquiry pilot; unrelated. |

## Contribution and implementation boundary

Canonical: `https://represent.au/buying-building-materials-supply-premises-brisbane`.

Specific contribution: compare six merchant formats; walk through counter/pick/collection/delivery journeys; assess long, heavy, fragile and moisture-sensitive stock; balance display space with stock; and test $36,000 additional annual occupancy cost at 30% incremental gross margin against $120,000 annual/$10,000 monthly incremental sales. The arithmetic and its exclusions are explicit. Do not turn the guide into a generic warehouse inventory or property-search service page.

Incoming links are proposed from the organic owner-occupier service and the trade-business/wholesale guides, in existing relevant sections. Other industry guides are related references, not replicated articles. No editorial link to the paid `/buy-business-premises` campaign.

## Recheck and holds

The initial gate passed before drafting on this branch. Refresh main, the complete open-PR list and the live directory/inventory/closest pages before PR handoff and again before any eventual authorised publication. If a competing merchant draft or live canonical appears, hold publication and reassess retain/expand/consolidate/create. PR #64 and all unrelated reviews remain held. PR #150 remains independently open; this guide does not resolve its CGT response issue. No merge or production deployment is authorised.
