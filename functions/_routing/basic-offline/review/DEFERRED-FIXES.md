# Held booking and attribution corrections

Engineering review only. **Do not merge, deploy, activate or test against live providers.** PR #64 remains draft, on hold and unchanged. No HighLevel, Cloudflare, consent, analytics or booking configuration is changed.

This separate stacked PR is based on PR #64's exact head `9407bd623959e958986da166f934f721a525cb48`, targeting `codex/enquiry-audit-remediation-20261218` for a focused diff. It is not a production PR and does not advance that branch. The historical checkpoint README and results describe the earlier snapshot; they are not rewritten as new acceptance evidence. Current production/main was observed at `987bfa04025318b3d756712836be98752e657614`; reconciliation to current main remains a later release requirement.

## Corrections

1. A verified `new` appointment releases its delivery claim back to existing `pending`, with the reason retained, no completion timestamp and no send. A later verified confirmation may claim it. Cancelled, deleted, invalid, no-show and showed appointments remain terminally suppressed.
2. A failure inside the appointment read, before any sender invocation, can return to `pending`. Each later attempt must repeat readback, identity, status, correlation, consent and session validation. This adds no retry schedule. Invalid readback and other eligibility failures remain suppressed. An expired processing lease or any uncertain sender outcome remains `unknown` and is never automatically resent. Ownership is checked again immediately before dispatch.
3. Context issuance discards `confirmedAt` input. Dispatch uses the durable first confirmed appointment-version timestamp written by verified readback for that exact lifecycle/contact, without requiring the pre-confirmation context to predict it. Later confirmed updates cannot overwrite the first stored timestamp. Existing context expiry and independently verified analytics-session bounds remain mandatory; no session timestamp is invented or extended to force eligibility.
4. Session clearing is separate from full privacy clearing. The 30-minute session expires without deleting valid 90-day `rc_ft`, including repeated reads and a new client instance. First-touch expiry, explicit withdrawal, denied consent and QA exclusion still clear the relevant stored history. The existing inactive `rc-attribution.v2.js` bundle is regenerated from the corrected source and tested in a VM; no HTML loads or enables it.

No database schema migration, public endpoint, feature flag, production v1 tracker, form, calculator, metadata, discovery file, provider adapter, API version or workflow is changed. All existing disabled-by-default gates remain.

## Reproduce locally

Use Node **24.24.0**. No dependencies, credentials or network are required for the focused suite:

```sh
node functions/_routing/basic-offline/review/run-deferred-review.mjs --mutations
git diff --check
```

The runner preloads a network-denial guard and runs the original four regression specifications plus 39 additional lifecycle/persistence/privacy/bundle checks. Optional mutations run only in a temporary copy and must detect all four deliberately restored defects. Temporary copies are removed; source files are not mutated by this runner.

The original four tests were reproduced before fixes: **0 pass, 4 fail**. The third historical test combined the old failure reason with an expected successful send. Its contradictory reason assertion is corrected to `VALIDATION_ONLY`, and it now checks the actual outgoing timestamp as well as send count. No skip, expected-failure or baseline exception was added. Independent coverage also checks rejection of supplied timestamps, retained first confirmation, cancellation and missing ledger timestamps.

To regenerate the inactive browser bundle using the already pinned esbuild **0.28.2**, from repository root:

```sh
node "$RC_REVIEW_TOOL_ROOT/node_modules/esbuild/bin/esbuild" functions/_routing/attribution-browser.js --bundle --format=iife --platform=browser --target=es2022 --outfile=rc-attribution.v2.js
```

The existing basic-intake reproduction remains available via `prepare-review.mjs --workers`, using the previously documented local pinned tools/mail dependencies. It materialises a private temporary workspace and uses synthetic providers, not live HighLevel.

## Actual local results

| Group | Passed | Failed | Skipped | Scope |
| --- | ---: | ---: | ---: | --- |
| Focused deferred regressions | 43 | 0 | 0 | Four original cases plus 39 additional cases; in-memory/file SQLite, VM bundle and injected provider doubles. |
| Deliberate fault injections | 4 detected | 0 missed | 0 | Each defect individually restored in a temporary copy. |
| Retained booking/attribution/service/field-map suite | 174 | 0 | 0 | Existing local consolidated suite against this candidate; only the pending-status expectation changes from terminal suppression to pending. |
| Basic Node functional/integration/preservation | 475 | 0 | 0 | Existing exported-source review, synthetic providers and local SQLite. |
| Basic local Workers | 54 | 0 | 0 | 27 core/D1, seven private bindings, seven context, 13 composed runtime cases. No external provider traffic. |
| JavaScript syntax | 127 files | 0 | 0 | All candidate `.js`/`.mjs` sources. |

Counts are separate suites, not proof of distinct business journeys or live acceptance. Raw logs remain in the local evidence workspace; sanitized totals are in `DEFERRED-RESULTS.json`. The historical 25-check private receipt-profile group, full older shared/targeted suites, hosted audits and genuine provider acceptance were not rerun or claimed. No pages or publishing inventories change, so no new editorial/browser/public publishing validation is claimed. The held base predates the main branch's publishing CI workflow; this PR does not add or modify a workflow.

## Remaining release gates

HighLevel ticket #6951492 still needs actual-account entitlement/cost/scope/endpoint/reconciliation answers and written agency/sub-account isolation guidance. Ticket #6882148 still needs authoritative workflow-version and queued/executing cancellation guidance, appointment/calendar access details and a reviewed single-sender cutover. The appointment-reader version, signature and timestamp assumptions retained in this candidate are synthetic contracts, not newly verified provider capabilities. A first observed confirmed version is not independent proof of the provider's original confirmation instant; that contract must be resolved before activation. Technical corrections do not satisfy these provider gates.

Privacy/specialist review, installed-policy/ownership reconciliation, controlled isolated provider acceptance, genuine booking/analytics acceptance and explicit release approval remain open. These fixes do not activate basic intake, booking attribution or any conversion sender. Never infer a confirmed booking from a click or calendar open.

## No-deployment publication

Every remote commit must start with `[CF-Pages-Skip]`, following the existing held checkpoint convention and [Cloudflare's documented skip directive](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message). Create only the new branch and draft PR. Verify the skipped build record and unchanged canonical production deployment by read-only API calls. Never retry a skipped build, invoke a deployment hook, merge, change settings, provision a QA account, submit an enquiry or create a booking.
