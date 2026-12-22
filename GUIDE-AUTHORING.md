# Guide CTA authoring and publishing standard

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

## Bounded release checklist

1. Start from current main and record its commit; compare production again before eventual publication. Restrict the diff to approved CTA locations and this guidance.
2. Check guide intent, placement, primary action, supporting sentence and plain destination. Check that written forms and existing anchors remain reachable, with no duplicated close/review CTA.
3. Compare unchanged forms, privacy copy, metadata, schema, executable tracking/delivery code, approved pricing/examples and calculator functionality against the baseline.
4. Check each affected guide at desktop and mobile widths: readable wrapping, no page overflow, accessible CTA names and focus. Include verification-only pages in the inventory.
5. Follow one changed booking link in controlled preview/QA. Verify `/book-a-call` and Show available times load the existing calendar. Do not submit an enquiry or appointment without separate authority. Use local/mocked attribution checks; never infer end-to-end conversion success from a click or loaded iframe.
6. Hand back one page-by-page summary, preview, checks and limits. Leave merge/publication for approval. After authorised release, use one live check and one documentation update; avoid repetitive review loops. Specialist reviews and unrelated implementation holds remain open unless explicitly resolved.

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
