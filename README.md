# Represent Commercial website

The repository contains the source for represent.au. Preserve the existing design system, forms, calculators, delivery/CRM integrations, privacy copy and analytics safeguards when editing.

All current and future guide work must follow [Guide authoring and publishing standard](GUIDE-AUTHORING.md), including intent-led placement, discovery-call wording, written enquiry choices, attribution rules, search and AI discovery checks (robots.txt, sitemap.xml and llms.txt) and the bounded publishing checklist. Run `python3 scripts/check-guide-publishing.py` before handing off any guide release; for each new or revised guide also pass its clean path.

Publication requires Nick's approval. A draft, test pass or preview is not production authority. PR #64 activation and confirmed-booking attribution remain separate from guide CTA work. Legal, tax, privacy and other specialist reviews remain open unless explicitly completed.

The same pull-request workflow now validates the complete public sitemap, HTML link graph, calculator schema, approved crawler policy and documented legacy exceptions. See [Publishing QA workflow](PUBLISHING-QA.md) for exact commands, severity rules, negative fixtures and the read-only hosted audit. These checks apply to services, guides, industry content, research, case studies, calculators and public resources. No script grants production publication authority.
