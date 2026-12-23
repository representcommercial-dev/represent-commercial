# PR #64 engineering checkpoint, 23 December 2026

**NOT RELEASE READY. DO NOT DEPLOY OR ACTIVATE.** Basic contact-and-note intake is the bounded next release. Booking attribution and live testing remain held. All specialist and outstanding reviews remain open; costs and retention are provisional.

## What this source contains

This directory publishes the completed basic intake engineering that previously existed only in the offline workspace. `candidate/functions/_routing/` contains the standalone intake contracts, receipt parsing/authentication adapters, durable journal, contact-and-note processor, recovery and ownership controls. `runtime/` composes the private Worker. No public Pages handler imports this composition. No binding, route, secret, schedule or feature flag is activated by adding these files.

The website remains browser-side Web3Forms delivery followed by its existing held/fenced handoff. All 221 files from current main `71a42b942e5a26502746c07bfc5038598afdc609` are preserved exactly except the additional lease-expiry entry in `assets/routing/sources.mjs`. There are 47 registered enquiry sources: 45 static forms and two dynamic journeys, including 17 guide forms. Both referral-party journeys remain manual. The basic backend also corrects the obsolete required-size rule for the paid Buy Premises brief.

The local held policy template now names all 47 sources and pins the current legacy handler source. It is not an instruction to overwrite installed policy, ownership or epoch. The previously installed Worker has not been replaced or freshly read back in this checkpoint. Future execution must reconcile its actual artifact, source set, fence and durable state under the reviewed drain procedure.

Current main is merged into the existing PR branch, with 22 initial HTML conflicts resolved using approved production HTML. All 74 current HTML pages and all existing tracking files are byte-preserved. This preserves PRs #93, #95, #96, #97, #98, #99 and #100. The older PR commits remain in history, and its deferred source-only modules remain present; their older modifications to current production files are withdrawn from this bounded checkpoint. No historical work or unrelated local branch was force-reset.

## Independent reproduction and results

Use Node **24.24.0** and the existing exact dependency locks: `candidate/package-lock.json` supplies mailauth 8.2.1; `tools/package-lock.json` supplies Miniflare 5.20261216.0, workerd 1.20261216.1 and esbuild 0.28.2. Reviewers may install those normal registry dependencies in a separate trusted local environment. This checkpoint did not install packages or purchase an upgrade.

Point `RC_REVIEW_TOOL_ROOT` at that pinned tools directory and `RC_REVIEW_MAIL_MODULES` at the mailauth node_modules directory. Run `node functions/_routing/basic-offline/review/prepare-review.mjs --workers` from the repository. It materialises a temporary private workspace from the pinned Git source, overlays the candidate browser source list, and runs the basic checks there. It performs no installation, deployment or live operation. Output paths are printed locally; raw logs are not committed. Without `--workers`, it runs the Node group only.

The latest exported-source run passed **475/475 Node checks** and **54/54 synthetic local Workers checks**, zero failures, skips or cancellations. The Workers breakdown is 27 core/local-D1, seven private bindings, seven context and 13 composed runtime cases. An earlier same-source local pass also completed the separate 25-check receipt-profile group, for **79/79 total**. That group includes private archived email evidence and was not rerun by the public-source review command. Archived emails, their API responses, cached account evidence and detailed private logs are deliberately not included. `PRIOR-LOCAL-RESULTS.json` is the earlier bounded result, not a claim that every broad PR component passes.

Local compilation and smoke checks of the reconciled PR's Pages tree passed **11/11**, including exact route surface, held context, private RPC ownership fences, default asset fallback and zero outbound provider traffic. The compiler initially exposed two archived handler fixtures and an unused old draft handler as routes. They are now retained as `.js.fixture` files, and the corrected compiled bundle contains none of the review/archive handlers. The test materialiser restores fixture filenames only in its temporary workspace. Pages excludes the `functions` directory from static asset uploads; fixtures are not placed among public website assets. Do not bypass the normal Functions-aware build or upload this directory as static content.

All syntax, merge-preservation and sanitized checkpoint totals are in `review/CHECKPOINT-RESULTS.json`. These tests use explicit synthetic provider responses and local databases, not genuine Web3Forms/HighLevel/GA4 acceptance. Opening a calendar, rendering an iframe, checking code or receiving a mocked response never proves a booking conversion.

## Four unresolved deferred defects

`node --test functions/_routing/basic-offline/review/known-defects.test.mjs` reproduces **four failures**, with zero skips. These assert the required corrected behaviour against the retained deferred modules. They are deliberately not relabelled as passing tests:

1. A pending appointment gets a terminal `suppressed` delivery; subsequent confirmation cannot reclaim it.
2. A temporary HighLevel read failure is also made terminal before any analytics send, preventing later recovery.
3. Context issued before confirmation lacks `confirmedAt`, while dispatch requires it to equal the authoritative confirmation time.
4. Session expiry calls the shared clear routine and deletes the unexpired 90-day first-touch record.

These affect the held booking/attribution candidate, not the unchanged production v1 tracking. Corrections and lifecycle/persistence regression coverage are still required before that broader scope is release-ready. Do not enable or attach those modules to basic intake. There is no claim that the four defects are fixed by this checkpoint.

## Readiness and remaining gates

| Requirement | Status | Remaining action / release effect |
| --- | --- | --- |
| Current-main reconciliation and existing production source | PASS | Preserved, with no remaining local merge conflict. |
| Basic source inventory, optional-size contract, contact/note-only effects | PASS offline | Provider acceptance remains a separate gate. |
| Basic duplicate/crash/recovery behaviour | PASS offline | Real provider uncertain-outcome reconciliation still needs isolated proof. |
| Existing tracking and form source | PASS preservation | Not end-to-end delivery certification. |
| Full shared/targeted broad-PR suites | PARTIAL | Earlier totals are historical; not rerun against this checkpoint. Required before release of the full branch. |
| Four deferred booking/attribution defects | FAIL | Fix and rerun before any booking/attribution release. They do not justify expanding basic intake. |
| Real receipt/context carriage and HighLevel contact/note acceptance | BLOCKED | Approve an eligible isolated target and exact controlled live procedure; do not write to production to fill this evidence gap. |
| HighLevel workflow isolation and API/test-location eligibility | BLOCKED | Current provider-supported eligibility and workflow-side-effect evidence needed. Ticket #6882148 not rechecked here. |
| Installed Worker/policy/fence/source compatibility | PARTIAL | Fresh readback and reviewed coordinated held update needed before activation; no remote migration/reset now. |
| Operator monitoring/manual follow-up | PARTIAL | Confirm cutover-time ownership and exception handling; no replacement opportunity/task automation is implied. |
| GA4/Ads booking conversion and live attribution | BLOCKED / held | No live event sent or end-to-end conversion verified. |
| Privacy/specialist review, cost and retention decisions | OPEN / provisional | Existing conditions remain; this checkpoint clears none of them. |

Full shared-suite counts, historical browser observations and previous fault injections must not be added to this checkpoint's totals. All source journeys have offline contract coverage; that is not 47 real submissions or bookings. No new physical-device, mobile Lighthouse, browser submission, genuine HighLevel integration, advertising change or GA4 verification occurred.

No new engineering is needed merely to generate another generic documentation review. The next basic-intake decision is the isolated provider acceptance procedure, while the broader deferred defects remain explicitly open.

## Deployment prevention

The checkpoint commit must start with **[CF-Pages-Skip]** and be pushed only to the existing draft branch. Cloudflare's native Git integration recognises that prefix before branch build rules. Main remains the production branch, and no GitHub Actions workflow is added. Verify `is_skipped` and the unchanged canonical production deployment after pushing. Do not manually retry a skipped build, invoke a deployment hook, merge, mark ready, deploy a preview, change settings, apply a remote migration, enable a writer, send an enquiry or create a booking.

Reference: [Cloudflare GitHub build-skip documentation](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message).
