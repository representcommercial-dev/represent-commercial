# Buy Premises case studies and thumbnail refinement

Baseline main: `2b8cae3058c229fd813be9d95f86da3048c635cf`, the separately approved and deployed PR #168. Nick requested deployment, case studies with thumbnails on Buy Premises, and removal of the exact process-closing paragraph. He subsequently requested the management leasing sentence below the changing-managers link and matching rounded property thumbnails.

## Public changes

- `buyers-agency-owner-occupiers.html`: add three compact project cards within the existing adviser section. Stafford is labelled as an owner-side project personally led by Nick; West End and Spring Hill retain prior owner-side role labels. An explicit introduction distinguishes the examples from Represent Commercial buyer's-agency client outcomes. Short purchaser lessons reference the existing public case studies. No transaction metrics, testimonials, client acquisitions or new current-client evidence are introduced.
- Remove only “The appointment starts from your current stage. Legal, financial, tax, valuation and technical advice remains with your separately appointed specialists.” Other adviser/FAQ qualifications remain unchanged.
- `commercial-property-management.html`: place the existing separate-leasing sentence in its own paragraph below the changing-managers resource link. Preserve the approved $250 plus GST monthly minimum per property, FAQs, report example and all other text.
- Both pages: uniform 160 × 100px thumbnail displays with 8px rounded corners. Reuse the existing WebP sources and responsive variants, descriptive alternative text, correct intrinsic dimensions and lazy loading. Bottom-right framing retains the visible existing source mark; original image files are unchanged.
- `sitemap.xml`: update only the buyer page's genuine material modification date to 30 December 2026. Canonical inventory remains unchanged. No robots, llms, Google-Extended or other policy change.

The case references are `/case-studies#stafford`, `/case-studies#west-end` and `/case-studies#spring-hill`. Project facts and images come from those existing published case studies; there is no new external image procurement or licensing claim. The separate case-studies page is unchanged.

## Preservation and verification

The source checker verifies the exact permitted additions/removals and image-style/link-layout changes against baseline. Forms, routing, executable scripts, structured data, metadata, heroes, header/footer, existing anchors and shared styles remain identical. Existing service-selection and calculator/agent implementations are unchanged. No pricing change is made to buyer representation.

Run PUBLISHING-QA.md, all four existing generator checks, Python and JavaScript regressions, and the bounded source checker. The branch-scoped read-only browser workflow checks the buyer page at 320/375/390/430/768/1024/1440px, protected pages at representative widths, actual production management at 375/1440px, thumbnails, navigation/FAQ/form states, enquiry/booking routes and calendar load without choosing an appointment. Analytics and website writes are guarded. No live enquiry, CRM record or booking is created.

The same workflow performs production browser/publication checks after the authorised merge. Preview noindex is intentional; production must be indexable. A hosted audit does not prove indexing, verified-bot access or AI citation. Keep PR #64 and unrelated PRs untouched.

## Project leadership label clarification, 30 December 2026

Nick requested that Stafford, West End and Spring Hill all carry the exact label “Owner-side project personally led by Nick” on Property Management and Buy Premises. This is Nick’s confirmation of his personal role in these already-published historical projects. Preserve the historical owner-side context and the distinction from current Represent Commercial client outcomes. Change only the four former “Prior owner-side role” labels; project descriptions, links, thumbnail styles, forms, tracking, metadata and crawler policies remain unchanged. Source and preview checks assert the same label for all three cards on both pages. Baseline for this correction: `4bf8750fcade5d235f8222074bfc8d8cb9d0e48c`. Production publication requires approval; PR #64 remains held and untouched.
