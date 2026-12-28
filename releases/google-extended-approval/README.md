# Approved Google-Extended inventory expansion

Nick O’Toole explicitly approved the separate `google-extended-proposal.diff` prepared alongside PR #145, including Google's associated model training and grounding use, and authorised a separate branch, pull request, merge and deployment through the existing workflow.

The immutable [approval inventory](approval.json) records the proposal hash, reference merge `965b38a8fa88cadb17e1eb962bb6a92a6d18189b`, all 81 original public sitemap URLs and the 29 approved additions. The patch was verified against that release's robots and sitemap before application. It adds exactly 87 Allow lines to the existing Google-Extended group: three exact end-anchored variants per canonical path. Original release coverage changes from 52/81 to 81/81. Current sitemap coverage is reported independently in publishing QA.

Only `robots.txt`, its pinned `scripts/publication-baseline.json` policy inventory, local regression tests and approval/QA documentation change. Existing page content, metadata, structured data, design, calculators, campaign pages, sitemap, llms.txt, executable scripts, forms, analytics and booking integrations remain unchanged. The 24 documented legacy warnings remain for separate review. PR #64 remains held and untouched.

The existing default deny, query exclusions, private/API/functions restrictions and all other crawler groups remain unchanged. Cloudflare-managed directives, Content Signals, Bot Preference Sync, WAF and security controls are preserved. No wildcard permission is added. Future guides and other unapproved paths are not enrolled automatically.

Run the commands in [PUBLISHING-QA.md](../../PUBLISHING-QA.md). The snapshot regressions verify all approved variants, preserve the original Allow inventory by digest, match the pinned policy and reject queries, suffixes, future/unknown paths, local sensitive paths and GPTBot/ClaudeBot access. Existing negative fixtures reject unauthorised enrolment. Sensitive-route checks evaluate strings locally, never live private endpoints.

Before merging, require successful local QA, GitHub CI and controlled preview readback. After authorised deployment, fetch production robots.txt and evaluate the combined managed and origin groups; verify that the managed prefix and other origin policy bytes are unchanged. Run the hosted public inventory audit. Report actual HTTP delivery and policy evaluation separately from authenticated crawler delivery: no indexing, ranking, grounding or AI citation outcome is implied or verified by these permissions.
