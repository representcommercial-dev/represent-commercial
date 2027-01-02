# HighLevel v4 intake: offline QA candidate

**Draft review only. No live mode, deployment or activation.** Baseline main: `b4651808ae9f53cdd850992d64cb684b14f57792`. This module does not import, replace or modify the held PR #64 adapter, receipt processor, runtime or credentials.

The published v4 protocol differs from assumptions in the held v3 candidate: contact creation omits `locationId` with a sub-account PIT; note requests take tenant scope from that token; note create/read responses are flat; diagnostic search uses documented offset/count fields. The [versioning reference](https://marketplace.gohighlevel.com/docs/Versioning/index.html) also lists v3 as supported. This draft does not assert that v3 is retired or perform a production migration.

## Scope

`adapter.mjs` implements the six published contact/note operations using an explicitly injected fixture transport. It enforces v4 headers, expected success statuses, tenant/record/relation checks, bounded bodies, lookup cursors, note-search counts and strict response parsing. No default/native fetch, environment reader, credential loader, public route, deployment command or live invocation entrypoint exists.

The only accepted profile contains a fixed synthetic location, non-deliverable synthetic email, synthetic marker and a token string that cannot authenticate to the provider. Actual production, booking-QA and other real profiles are rejected. Writes are disabled by default. Instance caps are 30 reads, one contact attempt and two note attempts; failures consume attempts. Diagnostic note search is a read-only POST and can never authorise an unknown-write retry.

These are offline profile and test guards, not a security sandbox against arbitrary caller-supplied JavaScript. An injected function could itself run unrelated code; all tests preload a network-denial guard. Real-token/location binding and isolation approval are intentionally not implemented. They require a separate reviewed change after HighLevel confirms the target and Nick approves setup/testing.

`fixture-scenario.mjs` and `fixture-journal.mjs` are a small **QA driver**, separate from production receipt ingestion. They exercise new/existing-contact cases, immutable submission payloads, replay, single in-flight processing, persisted attempt caps and readback-based resolution. SQLite state survives close/reopen. An uncertain write also blocks a fresh submission ID for this single fixture identity; an empty search never permits retry. Positive contact recovery requires direct marker/identity readback and unique lookup; note recovery requires direct ID/body/contact-relation proof and a recorded operator reference. Contact reconciliation returns before an explicit resume. An interrupted in-flight claim stays held and cannot be cleared/reconciled by this prototype; proving a dead worker and safe release is deferred.

The SQLite journal is not the production D1 journal, an operator authorisation system, or an approved live runner. Offline reference strings are not genuine execution approval. Its files contain only synthetic data, and it must never be pointed at a production database. No provider exactly-once guarantee, stable remote snapshot, full tenant isolation or genuine acceptance is claimed.

## Reproduce offline

Use Node 24; there are no external dependencies or install steps:

```sh
node --import ./scripts/qa/highlevel-intake-v4/no-network.mjs --test scripts/qa/highlevel-intake-v4/*.test.mjs
node scripts/qa/highlevel-intake-v4/mutations.mjs
```

The preload denies standard fetch/HTTP/TLS/socket/datagram/WebSocket network paths and fails the run if any unmocked attempt occurs. Provider doubles respond in-process. Four fault injections restore the old header, forbidden note location parameter, nested note envelope and invented pagination field in temporary copies; each must fail functional tests. No source or held candidate is mutated by those checks. Local fixture database cleanup removes only temporary test files, not CRM records.

Coverage includes primary/additional identities, complete/ambiguous/cyclic lookups, malformed or cross-location responses, legacy note envelopes, wrong relations, changing/incomplete/repeated note searches, read/mutation caps, duplicates, lost responses, positive and negative reconciliation, concurrent calls, immutable payloads, a held default and restart persistence. A historical passing v3 suite is not substituted for these v4 tests. The PR records actual local and CI results separately from future provider acceptance.

## Verified protocol references

Reviewed 30 December 2026 during the preceding test-plan work. Some direct recrawl attempts in this implementation pass were unavailable; no provider endpoint was called to compensate.

| Operation | Scope | Published response | Source |
| --- | --- | --- | --- |
| GET `/contacts/lookup` | `contacts.readonly` | contacts/cursor | [Lookup](https://marketplace.gohighlevel.com/docs/ghl/contacts/lookup-contact/index.html) |
| GET `/contacts/{contactId}` | `contacts.readonly` | contact envelope | [Get contact](https://marketplace.gohighlevel.com/docs/ghl/contacts/get-contact/index.html) |
| POST `/contacts` | `contacts.write` | 201 contact envelope | [Create contact](https://marketplace.gohighlevel.com/docs/ghl/contacts/create-contact/index.html) |
| POST `/notes` | `notes.write` | 201 flat note | [Create note](https://marketplace.gohighlevel.com/docs/ghl/notes/create-note/index.html) |
| GET `/notes/{id}` | `notes.readonly` | flat note | [Get note](https://marketplace.gohighlevel.com/docs/ghl/notes/get-note/index.html) |
| POST `/notes/search` | `notes.readonly` | notes/total with count requested | [Search notes](https://marketplace.gohighlevel.com/docs/ghl/notes/search-notes/index.html) |

The fixture profile deliberately narrows this general API: no real identities, attachments, extra note relations, upsert, update, merge, delete, opportunities, tasks, messaging, calendars, workflows, analytics or advertising calls. Native webhook premium features are not a dependency. Published docs establish the interface, not this account's entitlement, token binding or absence of side effects.

## Publication and remaining gates

Every remote commit for this no-deployment draft must begin `[CF-Pages-Skip]`, which [Cloudflare documents as an ad hoc deployment skip](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message). Keep GitHub test CI enabled. Do not merge, manually retry a skipped Pages build, invoke hooks, create a preview, alter branch/security settings or deploy this tooling.

Still required: actual included QA capacity/cost and API entitlement; written agency/sub-account isolation and positive consumer evidence; separate setup approval; fixed real QA location/token/marker binding review; review of live-runner/recovery and privacy/retention conditions; exact bounded live-test approval. The planned eventual cap of one synthetic contact and two notes is a proposal, not authority. No account, field, token or record is created here. PR #64 remains held and untouched; unrelated PRs remain unchanged.
