# Public publishing QA

Run from the repository root, using Python 3 and its standard library only:

```sh
python3 scripts/check-guide-publishing.py
python3 scripts/check-guide-publishing.py --changed-from origin/main
python3 scripts/check-sharing-metadata.py
python3 scripts/check-publication.py
python3 -m unittest discover -s scripts -p 'test_*.py' -v
git diff --check
```

Also pass each affected guide's clean path to `check-guide-publishing.py`. Services and calculators are not Guides directory entries. The existing `.github/workflows/guide-publishing.yml` runs the guide, sharing, public inventory and fixture checks in one pull-request workflow. It does not deploy. A current successful workflow and production approval remain separate requirements.

For a machine-readable report, append `--json /tmp/publication.json`. For a read-only deployed inventory, explicitly run:

```sh
python3 scripts/check-publication.py --host https://represent.au --json /tmp/production-publication.json
```

Use the controlled Cloudflare preview origin before publication. Preview HTML must retain production canonicals; its platform noindex header is intentional. The hosted audit fetches only known public sitemap URLs plus `/robots.txt`, `/sitemap.xml` and `/llms.txt`. Protected-path tests are local string-policy checks: it never requests private/API/authentication resources or submits a form. It reports response headers, redirects and HTTP statuses separately from source results. Preview and production requests cannot prove authenticated/verified-crawler delivery, actual indexing or AI citations. Network failures are errors, not an implicit pass.

## Inventory and classifications

`check-publication.py` dynamically reads the sitemap, root HTML, canonical URLs, llms links, JSON-LD, native anchor/ID graph, `_redirects`, rendering references and robots groups. It starts the HTML traversal at the homepage. Canonical tags, sitemap/llms references, self-links and JavaScript-built links do not count as incoming HTML links. The initial HTML parser ignores executable script text, avoiding false H1s from print templates. It resolves relative, absolute, encoded and fragment links; known redirects remain reviewable. External destinations need separate relevant-source checks. No sensitive URL is fetched to test an exclusion.

An **ERROR** is a deterministic new publication defect. A **WARNING** is an exact, explained legacy exception in `scripts/publication-baseline.json`. New defects on a page with an exception still fail. Exceptions are keyed by code, path and complete finding, with a genuine review reason; never blanket-baseline an audit. **INFORMATION** flags link adjacency for human review, resolved exceptions or optional observations. Consecutive anchors are candidates only; the checker does not claim they are necessarily redundant because cards and separate components can be adjacent in source.

Retained review warnings comprise four existing links from the property-management fee guide into excluded owner material/conversion tools and 14 legacy articles with unverified historical publication dates. The five calculator schema gaps were resolved and the CGT calculator was explicitly retired in the separately authorised calculator-schema change; their six resolved exceptions were removed, not hidden or re-indexed. New equivalent issues fail. The separate guide checker enforces authoring, exact crawler variants, required assets, directory/featured collection membership and guide booking conventions. The sharing checker enforces the existing site identity and approved image metadata. Dates, content quality, headings, search intent, claims, citations and financial/tax accuracy still require editorial judgement; an automated pass is not specialist sign-off.

The public schema checks cover syntax, existing identity references, public phone, Article author/publisher IDs and genuine-date fields, unique application names and calculator pages discovered from their descriptive titles and Tools directory membership. All 12 current public calculators have supported page/application/breadcrumb markup. This includes the five formerly identity-only tools; the separately retired CGT calculator is no longer an active target. Future calculators require the same supported markup and cannot inherit legacy exceptions. The overall sitemap, H1/title/link/schema/robots counts are derived each run. Avoid unsupported author attribution when adding application metadata; reference the existing publisher and website instead of inventing a second business, person or site entity.

## Robots policy and approval boundary

`robots_policy.py` is shared by the guide and site validators. It combines equally specific repeated user-agent groups, selects the most specific matching product token, normalises unreserved encoded/UTF-8 octets, preserves reserved octets and queries, supports wildcard/end anchors, and uses longest match with Allow winning ties. The tests exercise managed and origin groups together. This is robots preference evaluation, not WAF, access-control or legal-consent enforcement.

`publication-baseline.json` pins the existing individually approved Google-Extended Allow inventory and intentional noindex pages. Google-Extended covers training and non-Search grounding; it is not required for Google Search ranking. Commit `0be89d4` approved a particular public inventory. `e3a3a7c` and GUIDE-AUTHORING.md require separate explicit approval for future expansion. Future guides inherit the six search/user-fetcher inventory checks but never automatic Google-Extended enrolment. Do not edit the pinned policy simply to obtain a green check. Document any newly authorised scope and evidence in a separate reviewed change. GPTBot and ClaudeBot remain blocked. Cloudflare-managed directives and security settings remain unchanged.

Nick O’Toole subsequently explicitly approved the separate proposal prepared alongside PR #145, including Google's associated model training and grounding use. [The approval record](releases/google-extended-approval/approval.json) pins its reference merge `965b38a8fa88cadb17e1eb962bb6a92a6d18189b`, original 81 public sitemap URLs and exactly 29 additional canonical paths. The applied proposal adds 87 end-anchored Allow rules: clean, `.html` and trailing-slash variants, taking that release inventory from 52/81 to 81/81. The current sitemap is measured separately; it is never used to regenerate training permissions. Snapshot regressions verify the prior inventory digest, exact additions, query boundaries and local-only private/future/training exclusions. Further pages still require separate approval. No other crawler group, Content Signal or Cloudflare setting is changed by this approval.

The subsequent [CGT calculator retirement](releases/calculator-schema-retirement/retired-paths.json), explicitly requested by Nick, removes `/cgt-calculator` and its exact clean/`.html`/trailing-slash exceptions from the search/user-fetcher and Google-Extended groups. The historical 81-URL approval record is preserved unchanged. Snapshot tests subtract this one explicitly retired path, retain the original approval digest through historical reconstruction, and require the removed path to remain absent from source and discovery inventories. Current sitemap and Google-Extended coverage are 80/80. No new permission or future enrolment follows from a retirement.

## Negative fixtures and bounded browser checks

`test_publication.py` builds isolated local mini-sites and proves a clean case, then detects omitted robots/llms entries, campaign links with absolute/query/fragment forms, missing canonical, sitemap noindex, malformed JSON-LD, broken fragment, orphan guide, weakened private policy, new training access, unapproved Google-Extended enrolment, duplicate title, changed campaign indexing and a new defect on a legacy-exception page. Separate robots tests cover repeated/specific groups, matching precedence, anchors/wildcards, query and encoded paths, empty rules, BOM and merged Cloudflare groups. No production defects or external requests are used.

Inspect changed pages and representative homepage, services, collections, calculators, contact and booking at approximately 375, 390, 768 and 1440px. Check keyboard/menu/FAQ/focus behaviour, overflow and tables, normal calculator results, console/network failures and the existing calendar. Never submit live forms or choose/complete an appointment. Compare forms, executable scripts, attribution, privacy and calculator formulas against the recorded baseline. Preserve PR #64 and unrelated work. Report actual tests and their limitations, not inferred performance scores or verified-bot access.

Hosted graph checks decode the existing public Cloudflare email wrapper before resolving links. The known injected email-decode script is labelled INFORMATION as a platform asset, rather than incorrectly reported as a missing repository file or used to broaden AI permissions. JSON-LD URLs are excluded from JavaScript-only link candidates. Full served-content comparison in release QA must account only for documented Cloudflare transformations, not arbitrary differences.

Primary protocol references: [RFC 9309](https://www.rfc-editor.org/info/rfc9309/), [Google robots interpretation](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) and [Google-Extended scope](https://developers.google.com/crawling/docs/google-extended).


The explicit retired CGT route also has an isolated standard-library Node check: `node --test scripts/test-retired-cgt.mjs`. CI runs it alongside the Python checks. Test the exact public clean URL after deployment, in addition to inventory removal and URL variants; a deletion can leave a retained asset response. The route must return 410 Gone with no-store/noindex, reuse the existing error page and never forward request data. No sensitive endpoint or live form submission is needed.
