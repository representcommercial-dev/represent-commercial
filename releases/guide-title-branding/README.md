# Guide title branding and authoring standard preview

Baseline main: `598dcc05cfe10ffc1b6e1a00853b1175f37131bd` (deployed PR #172). Nick approved extending the existing five-guide preview to the full Guides directory and adding the rule to the standard guide procedure. This remains draft PR #173. Separate production approval is required. PR #64 and unrelated reviews remain held and untouched.

## Scope and retention

Review all 46 directory guides. Update SEO titles on 19 guides to end ` | Represent Commercial`; align Open Graph and Twitter titles. Align only the two social titles on the already-branded Lease vs Buy guide. Leave the other 26 guides byte-identical. There are 59 title-field changes across 20 existing HTML files. Retain clear topic-specific wording and useful geography without an arbitrary character limit or keyword list.

Review descriptions individually: no additional description changes are justified. The premises-search illustrative example description was already clarified in deployed PR #172. Do not relabel verified evidence or fees as hypothetical. The existing CGT article receives only a title suffix; the retired CGT calculator stays deleted and is not promoted.

Add the standard to GUIDE-AUTHORING.md and enforce one full-brand SEO title and matching, entity-decoded Open Graph/Twitter titles in the existing guide checker. Six local negative/positive fixtures cover missing or duplicate titles, shortened branding, missing or mismatched social titles, equivalent entities, distinct editorial headings and longer specific titles. Existing PR CI discovers these tests automatically; no workflow change is needed. The check applies after intentional noindex exclusions and does not register services or calculators as guides.

Preserve every description, Article headline, body, image, style, executable script, form, fee, worked example, canonical, author identity, publication/modification date and tracking attribute. JSON-LD remains byte-identical. No guide card, redirect, rendering asset, sitemap/llms change, crawler permission, training approval, policy baseline or Cloudflare setting changes. No date refresh for metadata-only edits; retain the existing 15 legacy date warnings.

## Duplication and collision review, 30 December 2026

Decision: retain all existing canonicals and reader decisions. Readers include established occupiers comparing premises, tenants negotiating or selecting advisers, owner-occupiers acquiring property and existing property owners reviewing management or ownership questions. The revision changes identity labels, not topics, evidence or audience. Search the actual directory titles and topic/slug variants against current main, live directory/sitemap/llms and the matching live canonical pages; retain established educational versus service intent. Closest service counterparts remain tenant representation, negotiation-only representation and owner-occupier buyer representation. No competing page, redirect, consolidation or new URL is created.

Review all thirteen other open PRs (#153, #152, #150, #110, #94, #92, #87, #64, #24, #20, #15, #14, #4), including changed filenames. Two overlap the final HTML file set: #152 adds a contextual link in the trade warehouse guide body, and #15 changes measurement scripts in the Lease vs Buy guide. Their validated patches do not change these title fields. Do not incorporate, modify or deploy those proposals. #20 changes the make-good guide, which already complies and remains byte-identical here. #14 changes the management-switch guide, also unchanged here. #152's unpublished new guide is not added to this inventory. Recheck main, live delivery and open PRs before eventual publication; no unresolved same-field collision is identified.

## Verification and safeguards

Run the complete PUBLISHING-QA.md checks, each of the 20 explicit clean paths, sharing/publication checks, Python/JavaScript regressions and deterministic generator checks. Compare every directory guide against baseline and permit only title-field differences. Verify actual controlled-preview title sets, canonical/indexability, initial HTML and JSON-LD, alternate URL behaviour and served discovery files. Preview platform noindex is intentional; production canonicals remain unchanged.

This metadata-only revision makes no visual/layout change: all 46 guide bodies, styles, scripts, images and forms are byte-identical. Source and served-content parity support preservation of approved responsive layouts; do not claim a fresh browser-device or performance test. Six local fixtures exercise only QA logic. Do not submit enquiries, create bookings/CRM records, change campaigns, request indexing or infer verified-bot delivery, ranking or AI citations from a successful fetch.

Source and hosted-preview evidence are reported separately in the PR. All applicable checks must pass before handoff. Production remains unchanged pending approval.

Local results: all 46 directory guides and 20 explicit changed paths pass; 97 sharing-image pages pass; public inventory has 89/89 self-canonical, indexable, uniquely titled, schema-covered and reachable sitemap pages, zero errors, zero broken links/fragments/orphans and the same 15 legacy Article-date warnings. All 55 Python fixtures, 399 JavaScript tests, four deterministic generator checks and whitespace checks pass. Byte-level comparison permits only title fields across the 20 changed HTML files and proves the other 26 guides and all discovery/policy files unchanged. Hosted-preview and GitHub CI results must be verified on this exact head and recorded in the draft PR before approval.
