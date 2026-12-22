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

## Current shared presentation rule

Every guide includes one contextual in-article Discovery Call section, including educational and owner guides. Reuse the existing booking callout where present; otherwise place it after a relevant decision section, keeping examples and calculators prominent. Use the gold Book a Discovery Call button and a visible 28-pixel gap above it. Use the same gold booking style at the close, while keeping owner-service actions first and retaining the written form. This extends the earlier educational-guide placement rule. Supporting copy must suit the topic and describe a complimentary 20-minute phone call with Nick. Do not duplicate nearby booking sections.

When changing a shared stylesheet served under a cached URL, publish a new versioned filename and update all guide references so returning visitors receive the new styling. Preserve old asset versions.
