# Renewal vs Relocation agent-operable pilot

**Preview only. No production authority.** Branch `pilot/renewal-agent`, exact approved base `e288ef36f116efe8f829811d826c022d5524d5e5`. Cloudflare existing Pages Git integration confirmed preview branch `pilot/renewal-agent`, alias `pilot-renewal-agent.represent-commercial.pages.dev`, baseline deployment `cbc84fab-ccbd-4f4c-8de6-2b7d0395f4b7`. No subscription, DNS, zone, WAF, crawler policy, Google-Extended inventory, booking, forms or analytics settings changed. PR #64 remains on hold.

## Interface

One clean URL, `/renewal-vs-relocation`, one exact preview hostname (or loopback fixtures). Production, www, hash/project aliases and other previews do not enable this tool. The ordinary HTML calculator (including all JS, design, inputs, output, reset, worked example, lead form, tracking and links) is byte-for-byte unchanged. The preview's existing Clarity suppression remains; its clean HTML response gains only `Vary: Accept` for representation separation. Existing two-guide Markdown pilot remains unchanged.

GET or HEAD with the **exact** `Accept: application/vnd.represent.renewal-relocation.v1+json` opts into the schema; POST with that same Accept and `Content-Type: application/json` calculates. No wildcard, q-values, query string, alternate path or generic JSON is interpreted as opt-in. POST only accepts all 15 explicit numeric inputs; no silent defaults, strings, personal details or additional fields. The response includes the inputs, AUD exclusive of GST, both scenario totals and breakdowns, signed/absolute difference, lower cost indicator, upfront relocation capital, break-even net rent, effective occupancy rates, yearly costs, assumptions, limitations, source link and existing Discovery Call link. No tool invocation books or sends an enquiry. It performs no external HTTP call, financial data storage or application analytics event. No CORS grant or credentials. Request body is streamed and capped at 4096 bytes. Errors are structured 400/403/405/413/415/422 with no reflection of submitted values.

Example read-only discovery (the schema includes full example bodies; no production call):

```sh
curl --fail-with-body -H 'Accept: application/vnd.represent.renewal-relocation.v1+json' \
  'https://pilot-renewal-agent.represent-commercial.pages.dev/renewal-vs-relocation'
```

Example calculation with synthetic inputs (the existing browser's initial values):

```sh
curl --fail-with-body \
  -H 'Accept: application/vnd.represent.renewal-relocation.v1+json' \
  -H 'Content-Type: application/json' \
  --data '{
    "term_years":5,"annual_review_percent":3.5,"current_area_m2":1200,
    "renewal_net_rent_aud_m2_pa":182,"renewal_outgoings_aud_m2_pa":48,
    "renewal_rent_free_months":2,"renewal_upgrade_aud":45000,"new_area_m2":1150,
    "relocation_net_rent_aud_m2_pa":168,"relocation_outgoings_aud_m2_pa":44,
    "relocation_rent_free_months":8,"relocation_fitout_aud":380000,
    "relocation_moving_aud":65000,"relocation_make_good_aud":85000,"overlap_months":2
  }' 'https://pilot-renewal-agent.represent-commercial.pages.dev/renewal-vs-relocation'
```

## Single source of calculation

`scripts/generate_renewal_agent_model.py` deterministically extracts the existing browser model and substitutes only its DOM field reads with named numeric inputs. The generated function in `functions/_renewal-agent/model.generated.mjs` retains the original formulas. CI fails if the shared source changes without regeneration. No separate manually rewritten financial model. Validation restricts API range (years 1–25 whole, review 0–25%, areas 1–100,000 whole square metres, rates 0–10,000 AUD/m²/year, one-off costs 0–100m AUD whole, rent-free/overlap 0–12 months). These are pilot bounds, not additional restrictions on the existing UI. JSON reports cents, browser displays whole dollars. Break-even is null and explained if no unique solution; negative break-even is retained and explained; a difference below AUD 1 is labelled level (browser headline threshold), without claiming a recommendation. All costs are nominal, undiscounted, ex-GST and exclude non-financial suitability and the other limitations disclosed in the contract. Overlap uses the original model's year-one current area × renewal net rent/outgoings; verify actual lease terms separately.

## Local validation

| Scenario | Renewal | Relocation | Difference (relocation minus renewal) | Break-even relocation net rent |
| --- | ---: | ---: | ---: | ---: |
| Existing browser defaults | $1,488,640.58 | $1,754,569.18 | $265,928.60 | $118.76/m² p.a. |
| Existing published static worked example | $595,000.00 | $607,500.00 | $12,500.00 | $204.44/m² p.a. |

69 Node tests passed, including 120 reproducible synthetic scenario parity checks with the actual original browser model executed in a VM, independent arithmetic and the published worked example, fit-out sensitivity, exact tie, relocation advantage, negative/undefined break-even, result structure, deterministic output, host/path/query/method/media gates, request size/encoding, missing/invalid/extra inputs, credential and cross-origin rejection, and synthetic downstream security/header/HTML checks. No real enquiry or booking. All 245 pre-existing Markdown Node tests, 38 pre-existing Python tests, deterministic generation checks, guide publishing (43 indexable, 2 excluded), sharing metadata (97 pages), full publishing inventory (82/82, 80 Google-Extended approvals, 12/12 calculator schema, zero errors, 18 documented unchanged legacy warnings) passed. 273 base blobs verified before changes; calculator HTML, robots.txt, sitemap.xml, _headers, _redirects, publishing baseline and approval inventory are unchanged. The sole discovery change is the description/invocation guidance on the existing llms.txt calculator entry (no inventory changes).

## Release gates

The draft must not merge. Verify actual GitHub PR checks, exact preview deployment and hosted request matrix, including normal HTML, legacy controls, no-store/noindex/no-training and security headers, independent calculation results and preview-only boundaries. Browser calculator interactive verification using fictional inputs only; no forms or calendar submissions. Verify production branch/deployment remains unchanged. Report open limits, not a guarantee of actual third-party agent adoption, crawler access, specialist model accuracy or availability of the tool in every AI client.

Before any production release: obtain Nick's separate explicit approval; update the exact allowlist and preview-only schema/llms wording in a reviewed commit, reassess representation and cache headers on canonical host, repeat publishing and preview checks, obtain approval to merge/deploy if scope changes. Recheck the actual canonical production response and original HTML afterwards. Do not enable other calculators, WebMCP, CSR changes, contact/booking automation, additional crawler exceptions or PR #64 as part of this pilot.
