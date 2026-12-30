# Property Management V3: search intent and internal authority

**Draft preview candidate only. Nick's separate approval is required before marking ready, merging or deploying.** Baseline: 4cd7aec9dcca0e5bab7660599fa82209d3178ec2 (30 December 2026). PR #64 remains independently held and untouched.

## What changes

- **commercial-property-management.html:** replace the redundant fit summary with a direct role answer; make the existing appointment section answer the Brisbane fee question and briefly explain selection criteria. Retain the hero/title/description, property classes, fictional owner report, historical role labels, standalone appointment FAQ and existing conversion routes. Shorten two FAQ answers and remove nearby repeated fees links. Following Nick’s screenshot reviews, place the owner-help heading above the two-column introduction and use equal-height, lightly shaded scenario cards with existing component styles. Move the switching-guide link below the cards to balance their contents. Retain the responsive three-column property-type cards and clearer group spacing. Following the colour review, lead the stacked introduction with Nick and keep it to a readable line length. Give property types their own cream section; alternate the seven white/cream content sections through the page after Nick approved removing the operating-rhythm section. All words are preserved; paragraph/resource-link order and heading-ending punctuation change. No global CSS or font changes. The report example retains its original white wrapper and contents. Historical text and role labels remain unchanged, with the requested existing-image thumbnails added. Give the existing Service a stable ID/URL and connect one WebPage and the existing FAQPage coherently to the existing business/website identities.
- **commercial-property-management-fees-reddit.html:** move the existing annual-cost formula, checklist and comparison before forum anecdotes; put its contents link first. Retain the illustration's inputs, assumptions and $6,600/$7,590 totals. Label the table programmatically from its existing comparison heading, associate its assumptions and add a concise interpretation. Preserve the legacy canonical, author/dates, legal caveats, forum limitations, references, owner enquiry and booking components.
- **why-commercial-property-not-leasing.html:** one management link in the existing campaign-reset section, after its leasing-service paragraph.
- **about.html:** one management service link within the existing Property ownership and management resource subsection only.
- **Validation/documentation only:** this release note, duplication review, branch-scoped preview workflow and browser/preservation checker.

No case-studies edit: its current main narrative serves occupiers and does not need another owner promotion. Existing contextual links in the owner hub, general FAQ, asset management, leasing, switching and performance review are retained.

## Approved removal of the operating rhythm

Nick approved removing the complete “Grade · Manage · Improve · Report” section because it repeated the role overview and reporting example. Its separate commercial-leasing link and qualification move into the owner-help resource paragraph. Rebalance the remaining seven light sections: white owner help, cream property types, white report example, cream fees, white adviser/history, cream FAQs and white owner resources. The green hero and final CTA remain unchanged.

## Approved minimum management fee

Nick approved a minimum of **$250 plus GST per property per month**, for preview in PR #168 only. The existing fees section now states: “Commercial property management fees start from $250 plus GST per property per month. Your scope and fee are confirmed after reviewing the property, its tenancies and the services required.” The cost FAQ and its matching JSON-LD carry the same minimum, scope qualification and existing estimator caveat. No new pricing entity, fee package, additional charge, form, tracking or production deployment is introduced.

## Historical case-study thumbnails

At Nick's request, add small 160 × 100px image frames to the Stafford, West End and Spring Hill historical cards on the management page. Reuse the existing WebP photos already published with the matching case studies, including their existing 500px variants. Use contain sizing to retain each complete image and any source mark, descriptive alt text, verified intrinsic dimensions, responsive sources and lazy loading. Role labels, historical disclaimers and project text/links remain unchanged. No new photograph, stock asset or current-client evidence is introduced, and existing search-fetcher asset permissions already cover the images.

## Structured data and examples

Management Service: /commercial-property-management#service, with canonical URL and provider /#organisation. WebPage: #webpage, isPartOf /#website, mainEntity #service and hasPart #faq. FAQPage: #faq, isPartOf #webpage, retaining its six visible question/answer pairs. Existing Organisation/RealEstateAgent, Person and WebSite definitions remain unchanged.

Fee illustration: 150,000 × 4.4% = 6,600; 150,000 × 3.3% + 1,100 + 880 + 55 × 12 = 7,590. Difference 990. All fees including GST; hypothetical, not RC pricing or market data. Existing fictional owner ledger remains 1,000 + 12,000 + 2,000 − 14,300 = 700; separate expenditure is not deducted again.

## Retained policies and evidence boundary

No new guide, domain, service, URL, directory card or indexation change. Sitemap, llms, robots and pinned Google-Extended permissions remain unchanged; existing descriptions and genuine modification dates remain accurate. The selection-guide assessment is **retain/expand existing coverage**, documented in DUPLICATION-REVIEW.md.

**New current-client evidence is omitted entirely.** Exact approved public wording and required permission have not been supplied. No placeholder, candidate client text, private source, identifying fact, testimonial or unverified outcome is committed or hosted. This omission does not block the other V3 preview work.

No homepage, core occupier, navigation/footer, shared CSS/JS, calculator/agent feature, service-selection data, form, booking, CRM, attribution, analytics, campaign or global crawler change. No GBP/profile action, outreach, paid scan, new monitoring task, test enquiry or appointment.

## Verification and preview review

Required local checks include full/changed/two-guide publishing checks, sharing, full inventory, 49 Python tests, 399 JavaScript tests, four deterministic generator checks, whitespace and the V3 source-preservation/graph/FAQ/arithmetic checks. The branch-scoped workflow runs public-only hosted browser QA and a hosted publication audit; its artifacts contain reports and screenshots.

Browser scope: all four changed pages against production at 375/1440px and preview at 320/375/390/430/768/1024/1440px; representative protected occupier/homepage/tool/contact/booking/review pages at 375/390/768/1440px. Check navigation/focus, FAQ keyboard behaviour, table layout, images/fonts, source/served parity, form states without submission, existing review/booking routes and calendar load without selecting an appointment. Existing fictional/historical evidence is checked at all seven widths.

The final draft PR supplies the actual immutable preview, exact candidate head, completed CI/browser results, screenshots and any remaining limitations. A successful preview is not production publication, Google recrawl/indexing, ranking or AI citation evidence.

Existing baseline: 89 public sitemap URLs, zero publishing errors and 15 documented legacy warnings. Do not add warning exceptions to hide regressions. Source and served robots rules are evaluated locally for protected/query paths; no protected production resource is probed.
