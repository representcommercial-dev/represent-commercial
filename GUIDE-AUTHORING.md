# Guide authoring and publishing standard

Applies to new guides and revisions. Use the existing RC design system and this intent-led pattern; do not copy a paid landing-page funnel into a guide.

## Reader intent and placement

| Guide intent | In the article | At the close |
| --- | --- | --- |
| Pricing, adviser selection or a live property decision | One direct booking CTA at the relevant decision point, reusing an existing callout where practical. Consolidate nearby duplicate prompts. | Booking is primary; retain the topic-specific written enquiry form. |
| Educational/reference material | Keep worked examples, tools and calculators prominent. Helpful internal links and an enquiry-section jump can remain. | One contextual direct booking CTA where a real decision follows from the material. |
| Property owners | Lead with the relevant property strategy, review, management or leasing enquiry. | Relevant owner service/enquiry is primary; booking is secondary where useful. Do not route every owner to buyer representation. |

Guide-content links to `/book-a-call` must say **Book a Discovery Call** and explain that this is a complimentary 20-minute phone call with Nick. Tailor supporting copy to the guide's decision, for example a lease offer, renewal date, identified purchase or landlord's scope of works. Nick calls the reader. Do not promise free specialist advice, an assessment deliverable or a response deadline without approval. Shared navigation retains its separate approved Book a Call label.

Where a written form follows a booking choice, introduce it with **Prefer to send your details?**. Preserve topic-specific submit labels, service routing, field IDs/names, validation, accessible labels, success/error handling and privacy/AI notices. Keep owner strategy distinct from legal/tax advice. Never alter approved fees, worked figures, article facts, metadata, schema or URLs as incidental CTA work.

## Reuse and attribution

- Reuse existing `.btn` variants, `.guide-enquiry-invite`, `.guide-booking-option` and scoped `guide-cta.v2.css`. Keep mobile wrapping/padding and visible keyboard focus. Avoid additional competing buttons or hero clutter.
- Use a plain internal `href="/book-a-call"` and `data-discovery-call="guide"`; reuse `discovery-booking.v1.js`. Do not add internal UTMs, campaign/click identifiers, personal information, new storage or a new tracking system.
- Preserve `rc-attribution.v1.js`, `rc-measurement.v1.js`, enquiry attribution fields and first-touch/session behaviour. A booking click is engagement, and a calendar open is a diagnostic; neither is a confirmed booking. Do not emit `discovery_call_booked`, Lead or another conversion on click, iframe load or untrusted messages. PR #64 owns verified confirmation logic and stays independently held.
- Do not change HighLevel calendars, workflows, production analytics, privacy wording or provider configuration as part of guide CTA editing.
- Retain existing guide/section anchors, tool and calculator links, examples and specialist caveats. Keep the example assessment prominent on commercial-buyer-advisory. Owner CTAs must preserve their correct owner-service destination.

## Search and AI discovery: mandatory for every guide release

Treat the page, Insights listing, crawler permissions, sitemap and AI content inventory as one release. A guide is not ready for approval until all five agree. This applies to new guides, URL changes and substantive revisions, not only CTA work.

1. Decide whether the guide is approved for public indexing. For an indexable guide, use its clean HTTPS canonical URL (`https://represent.au/<slug>`), one self-canonical tag, indexable robots metadata and one contextual card in the Guides directory; Insights shows six selected guides. Keep intentionally non-indexable guides out of the sitemap and AI content inventory; never remove a noindex directive to make the check pass. A retiring or renamed guide must have its old inventory entries reconciled and its redirects verified.
2. Update `robots.txt` in the **Search and user-requested fetchers** group for OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot and Perplexity-User. Use the three existing exact-match exceptions: `Allow: /<slug>$`, `Allow: /<slug>.html$`, `Allow: /<slug>/$`. Allow only approved, necessary public rendering assets by exact path. Preserve the group's default disallow, query exclusions, content signals, blocked training crawlers and all private/API/application restrictions. Google-Extended is a separate model-training and non-Search grounding policy; expand it only with explicit approval. Do not change Cloudflare Bot Preference Sync, security or authentication.
3. Add the clean canonical URL exactly once to `sitemap.xml`. Do not include redirect variants, noindex pages, private pages or campaign-only URLs. If using lastmod, record the genuine material content modification date, not a synthetic refresh.
4. Add one canonical Markdown link with a concise, factual description under `## Guides` in `llms.txt`. On revisions check that title, description and URL remain accurate. Do not add private content, lead details, campaign-only pages or non-indexable guides. The inventory is a voluntary discovery aid, not a guarantee of search indexing, AI citations or rankings.
5. From the repository root, run `python3 scripts/check-guide-publishing.py` for the complete Guides directory inventory. For a new or changed guide also pass each clean path (for example `python3 scripts/check-guide-publishing.py /new-guide`); this catches a missing Guides directory card even if the page exists. The Guide publishing checks pull-request workflow also checks the entire Guides directory inventory and changed standard guide templates; it performs no deployment. Any failure blocks the guide handoff until corrected. Include the guide URL, Guides directory link, crawler group/variants and assets, sitemap entry, llms.txt entry and check result in the existing release summary. Avoid a separate review loop.
6. In the controlled preview and, after authorised publication, on production, inspect the actual served guide, `/robots.txt` (including Cloudflare-managed rules), `/sitemap.xml` and `/llms.txt`. Confirm HTTP 200 for the canonical guide and public inventory files, appropriate canonical/redirect behaviour, correct content, no unintended noindex or X-Robots-Tag, correct group and exact rules for each approved search/user fetcher, and continued exclusions for private/query paths. Confirm the Guides directory card and any featured Insights card link to the canonical guide. Document any mismatch and stop rather than assuming source changes reached production.

This is a release requirement in addition to the existing editorial, accessibility, conversion and privacy checks. Production publication still requires Nick's approval. PR #64 remains separate and held.

## Bounded release checklist

1. Start from current main and record its commit; compare production again before eventual publication. Restrict the diff to approved guide changes, their required discovery files and this guidance.
2. Check guide intent, placement, primary action, supporting sentence and plain destination. Check that written forms and existing anchors remain reachable, with no duplicated close/review CTA.
3. Compare unchanged forms, privacy copy, metadata, schema, executable tracking/delivery code, approved pricing/examples and calculator functionality against the baseline.
4. Check each affected guide at desktop and mobile widths: readable wrapping, no page overflow, accessible CTA names and focus. Include verification-only pages in the inventory.
5. Follow one changed booking link in controlled preview/QA. Verify `/book-a-call` and Show available times load the existing calendar. Do not submit an enquiry or appointment without separate authority. Use local/mocked attribution checks; never infer end-to-end conversion success from a click or loaded iframe.
6. Complete the Search and AI discovery release checks above. Hand back one page-by-page summary, preview, checks and limits. Leave merge/publication for approval. After authorised release, use one live check and one documentation update; avoid repetitive review loops. Specialist reviews and unrelated implementation holds remain open unless explicitly resolved.

## Shared presentation and reader-led placement

Do not require an in-article booking block on every guide. Pricing, adviser selection and active property decisions can use one contextual in-article booking button plus a closing booking invitation. Educational/reference guides should keep examples, calculators and existing service/enquiry links prominent and use one closing invitation where useful. Owner guides should lead with the relevant strategy, review, management or leasing enquiry and offer secondary closing booking where appropriate. Preserve the changing-managers closing booking option and handover enquiry.

Keep existing gold buttons, dark-green text and scoped spacing, including the 28-pixel gap above contextual booking buttons. Say Book a Discovery Call, link to plain /book-a-call, and explain a complimentary 20-minute phone call with Nick. Reuse the existing engagement attributes and scripts; clicks/calendar opens never confirm bookings. PR #64 and confirmed-booking tracking stay independently held. Preserve written forms, routing, privacy copy, anchors, pricing, examples, metadata, schema and attribution. Do not duplicate nearby prompts.

When changing a shared stylesheet served under a cached URL, publish a new versioned filename and update all guide references so returning visitors receive the new styling. Preserve old asset versions.

## Consistent editorial design for every guide

Nick's direction: all guides must keep the same approved look and feel. Use the current premises-search guide (`/how-do-i-find-commercial-premises-for-my-business-in-brisbane`) and commercial lease renewal guide (`/renew-or-relocate-commercial-premises-brisbane`) as visual references, checked against current production before building. Reuse their current components rather than an older template or a new landing-page design.

- Keep the shared header/footer, green article hero, breadcrumb, category eyebrow, established condensed headline and gold italic emphasis. Use the standard headline sizing, line height and 1040px maximum width; do not add a page-specific headline scale or narrow measure.
- Use one concise introduction in the existing `.ar-stand` treatment, then the existing Nick byline and credential wording. Do not add a second oversized or gold promotional introduction. Put further explanation in the article or direct-answer section.
- Preserve the direct-answer panel, article/sidebar widths, body typography, section spacing, rules, link treatment and native FAQ expanders. Keep the established financial tables and gold Discovery Call components, including current padding, focus and spacing.
- A new timeline, example or visual must fit the editorial layout. Prefer the established white/pale-grey surfaces, green headings and restrained gold rules. Do not introduce large decorative panels, a separate font system, oversized marketing copy or another visual theme without flagging the departure to Nick before implementation.
- Compare each new or substantially revised guide beside an existing approved guide at desktop and mobile sizes before handing it back. Check headline scale and wrapping, introduction/byline, section rhythm, table legibility, FAQ and both applicable enquiry/booking placements. Report the comparison once with the normal bounded review; do not start a separate review loop.

This is the default for future guides and revisions. Topic-specific content may vary; the editorial design should remain recognisably consistent. Preserve form, privacy, accessibility, routing and measurement safeguards.

## Guides directory and Insights subjects

Give every Guides directory and featured Insights guide card a concise subject label rather than a generic “Guide” label. Retain “Read guide” as the action and preserve the article title, description and canonical destination.

Use the subject selector on `/guides`: Tenant representation (adviser selection, scope and fees), Commercial leasing (premises search, lease terms, costs and incentives), Lease renewals (renewal decisions and expiry timing), Buying business premises (owner-occupier acquisition) and Lease versus buy. Assign one primary subject through the card's matching `data-guide-subject` value. Use Property ownership for owner-only guides in the directory, while retaining related owner resources in their separate Insights section.

Reuse the FAQ-style buttons, selected state, keyboard focus and result count. Filters are a convenience: deliver every card and canonical link in HTML, show all by default and keep the full list usable without JavaScript. Do not add filter tracking, storage, internal UTMs or duplicate cards. Confirm category results and reset-to-all on desktop and mobile after adding a guide.

Apply the same subject-label and progressive-filter pattern to the Tools directory, with matching labels on featured Insights calculator cards. Keep “Open tool” as the action. The Tools business-premises calculator selector uses Commercial leasing, Lease renewals, Buying business premises and Lease versus buy, with a matching `data-calculator-subject` value. Keep owner/investor calculators in their existing section with Investment returns, Lease income or Property management labels. Directory selectors operate independently; preserve all calculator files, assumptions, results, forms, attribution and indexing settings.

The dedicated Guides and Tools directories support title/description search combined with the existing subject choices. Keep the searches independent, transient and available without sending queries to analytics, storage or a server. Retain accessible labels, polite result counts, clear/reset and empty-state messaging. The Tools directory uses the same calculator subjects, while retaining its existing explanatory groups, related links and specialist caveats. Keep all cards crawlable and usable without JavaScript; verify combined search/subject results and reset after adding content.

The complete guide-card inventory lives on `/guides`, not on Insights. Add each guide there exactly once and keep its canonical URL unchanged. Insights retains six selected guides and a clear “View all guides” link; do not automatically append every new guide to the hub. The publishing checker validates the full directory and requires any featured Insights card to match it. The directory itself uses indexable CollectionPage metadata, one sitemap entry and one Pages entry in llms.txt, with exact crawler exceptions. Preserve intentional noindex status on individual resources. Shared Guides navigation uses nav.v26.js on canonical indexable public pages; paid and non-indexable pages retain their existing assets.

Insights is a curated hub: show three selected business-premises calculators (renewal versus relocation, occupancy cost and lease versus buy) with a clear “View all calculators” route to `/tools`. Search and full subject controls belong on the dedicated Guides and Tools directories. Keep the owner/investor section compact with selected resources and preserve remaining owner-calculator access as text links. Use descriptive advisory labels: Tenant representation, Buyer representation and Purchase assessment. Preserve calculator files and all service/enquiry behaviour.
