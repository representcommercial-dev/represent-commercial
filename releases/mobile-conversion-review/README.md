# Focused mobile performance and conversion-path preview

Baseline main: `598dcc05cfe10ffc1b6e1a00853b1175f37131bd`. Nick authorised proceeding with the focused mobile-performance and conversion-path review after the Gemini audit. Prepare a draft PR and hosted preview; do not merge or deploy without separate approval. PR #173 remains its separate completed title-branding draft. PR #64 and unrelated proposals remain held and untouched.

## Findings and targeted change

All 46 Guides directory articles already contain initial-HTML links to relevant organic services and at least one Discovery Call route. Existing owner-occupier, tenant and owner-service classifications are appropriate. Keep these pathways, written forms where present and the intentional reference-guide CTA differences. Do not add duplicate links, forms or booking prompts, fabricate new evidence, rewrite descriptions without search-query evidence, or change any date.

Seven service heroes use fixed-size picture sources. These override the responsive candidates on the image fallback where present. Reuse existing approved 480/800px meeting-photo assets for mobile and existing 800/1200/original candidates for desktop. Retain the mobile maximum of 800px, the existing photograph, crop, image fallback, alt text, dimensions, priority and decoding. Change only the two source elements on tenant representation, lease negotiation, buyer advisory, buyer agency, property management, property leasing and asset management. No new asset, CSS, JavaScript, dependency or crawler exception is added to the website.

Owner-occupier and investor acquisition pages already use their approved mobile-specific images; retain them. Text-only service hubs need no photo change. All descriptions, title fields, schema, dates, visible copy, styles, form markup, tracking, booking code, attribution, fees, calculators, privacy wording, navigation and discovery/policy files remain unchanged. Source comparison permits only the two existing hero source elements in each changed HTML file.

## Verification

The local Chrome session could not start reliably in this workspace. Do not claim local browser measurements. A branch-scoped GitHub Actions job uses isolated runner Chrome for before/after measurement against the PR base and exact candidate. Its loopback mirror serves only public HTML/assets, denies private/API paths and all non-GET/HEAD requests, and blocks external integrations. The calendar loader and iframe are local CDP fixtures, so no live vendor call, enquiry, booking or CRM write occurs. Measurement scripts remain unchanged. The QA scripts/workflow are not public rendering assets and do not require crawler enrolment.

Audit 11 service pages, homepage, booking and two representative guides at 375, 390, 768 and 1440px: 60 layouts per phase. Check selected services at DPR 2/3, native keyboard menu/disclosure controls, guide-to-service-to-booking navigation and the mocked calendar mount. Compare forms, booking identifiers and geometry, page overflow, hero geometry, actual currentSrc file sizes, broken images and JavaScript exceptions. Record three cold-cache mobile samples per selected page with 4x CPU slowdown, 150ms latency and 1.6Mbps download; preserve traces and screenshots. These loopback diagnostics exclude real CDN/server latency and third parties. Do not claim field Core Web Vitals, INP, Lighthouse scores or conversion uplift. Timing variation is reported, not forced into a pass by changing assumptions.

Local guide checks (46 guides), sharing checks (97 pages), full publishing inventory (89 public URLs, zero errors, same 15 legacy date warnings), all 49 baseline Python fixtures, 399 JavaScript tests, four generators, script syntax and whitespace pass. No legacy exception is added. Exact-head CI and hosted preview must pass before handoff; results belong in this PR and its public-page evidence artifact. Production remains unchanged.

## Collision and intent review

Reviewed all 14 current open PRs including drafts. #110 adds a body section in tenant representation; #15 changes measurement scripts in five shared HTML files. Their validated patches do not change hero source elements. Neither proposal is incorporated or modified. #173 changes guide titles and authoring standards, with no file overlap here. No new page, guide, duplicate audience, service, case study or transactional claim is created. Recheck latest main and open proposals before eventual authorised release.

The guide authoring title standard remains in separate PR #173. No production deployment, live enquiry, appointment, indexing request, account/campaign setting, crawler policy, Cloudflare control or Google-Extended approval change is authorised here.
