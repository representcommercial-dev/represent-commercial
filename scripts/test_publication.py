"""Local negative fixtures. No network, analytics, forms or production mutations."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from robots_policy import allowed, parse_robots, rules_for, normalise

SPEC=importlib.util.spec_from_file_location('publication',Path(__file__).with_name('check-publication.py'))
PUB=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(PUB)


class RobotsTests(unittest.TestCase):
    def test_repeated_groups_and_specific_agent(self):
        groups=parse_robots('User-agent: *\nDisallow: /\nUser-agent: Example\nAllow: /a\nUser-agent: Example\nAllow: /b\nUser-agent: ExampleBot\nDisallow: /private\n')
        self.assertTrue(allowed(rules_for(groups,'Example'),'/a'))
        self.assertTrue(allowed(rules_for(groups,'Example'),'/b'))
        self.assertFalse(allowed(rules_for(groups,'ExampleBot'),'/private'))
        self.assertFalse(allowed(rules_for(groups,'Other'),'/a'))
    def test_longest_match_and_allow_tie(self):
        rules=[('disallow','/'),('allow','/public'),('disallow','/public/private'),('allow','/public/private')]
        self.assertTrue(allowed(rules,'/public/private'));self.assertFalse(allowed(rules,'/unknown'))
    def test_end_anchor_query_and_wildcard(self):
        rules=[('disallow','/'),('allow','/guide$'),('allow','/asset/*.css$')]
        self.assertTrue(allowed(rules,'/guide'));self.assertFalse(allowed(rules,'/guide?x=1'));self.assertFalse(allowed(rules,'/guide-more'));self.assertTrue(allowed(rules,'/asset/a.css'));self.assertFalse(allowed(rules,'/asset/a.css?q=1'))
    def test_encoding(self):
        rules=[('disallow','/'),('allow','/Acacia%20Ridge$'),('allow','/caf%C3%A9$'),('disallow','/private'),('allow','/public$')]
        self.assertTrue(allowed(rules,'/Acacia Ridge'));self.assertTrue(allowed(rules,'/café'));self.assertTrue(allowed(rules,'/%70ublic'));self.assertFalse(allowed(rules,'/pr%69vate'));self.assertFalse(allowed(rules,'/public%3Fq=1'))
    def test_reserved_octets_not_decoded(self):
        self.assertNotEqual(normalise('/a%2fb'),normalise('/a/b'))
    def test_managed_and_origin_combined(self):
        groups=parse_robots('User-agent: Google-Extended\nDisallow: /\nUser-agent: GPTBot\nDisallow: /\n# origin\nUser-agent: Google-Extended\nDisallow: /\nAllow: /approved$\nUser-agent: GPTBot\nDisallow: /\n')
        self.assertTrue(allowed(rules_for(groups,'Google-Extended'),'/approved'));self.assertFalse(allowed(rules_for(groups,'Google-Extended'),'/future-guide'));self.assertFalse(allowed(rules_for(groups,'GPTBot'),'/approved'))
    def test_empty_disallow(self):self.assertTrue(allowed([('disallow','')],'/any'))
    def test_utf8_bom_and_ignored_directives(self):
        groups=parse_robots('\ufeffUser-agent: Bot\nContent-Signal: ai-train=no\nDisallow: / # note\nAllow: /ok$\nSitemap: https://example.com/sitemap.xml\n')
        self.assertTrue(allowed(rules_for(groups,'Bot'),'/ok'));self.assertFalse(allowed(rules_for(groups,'Bot'),'/not-ok'))


class NegativeFixtures(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name);(self.root/'scripts').mkdir()
        def page(path,title,body='',schema='WebPage',robots='index, follow'):
            url=PUB.ORIGIN+path
            return '<!doctype html><html lang="en-AU"><head><title>'+title+'</title><meta name="description" content="Specific description"><meta name="robots" content="'+robots+'"><link rel="canonical" href="'+url+'"><script type="application/ld+json">'+json.dumps(dict({'@context':'https://schema.org','@type':schema,'url':url},**({'author':{'@id':PUB.ORIGIN+'/#nick'},'publisher':{'@id':PUB.ORIGIN+'/#organisation'},'datePublished':'2026-01-01','dateModified':'2026-01-01'}if schema=='Article'else{})))+'</script></head><body><main id="main"><h1>'+title+'</h1>'+body+'</main></body></html>'
        (self.root/'index.html').write_text(page('/','Home','<a href="/guide">Read guide</a>'))
        (self.root/'guide.html').write_text(page('/guide','Guide','<a href="/">Home</a>','Article'))
        (self.root/'buy-business-premises.html').write_text(page('/buy-business-premises','Campaign','','WebPage','noindex, nofollow'))
        (self.root/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+PUB.ORIGIN+p+'</loc></url>'for p in ['/','/guide'])+'</urlset>')
        (self.root/'llms.txt').write_text('## Pages\n[Home]('+PUB.ORIGIN+'/)\n## Guides\n[Guide]('+PUB.ORIGIN+'/guide)\n')
        (self.root/'_redirects').write_text('')
        robots='User-agent: *\nAllow: /\n'
        robots+='\n'.join('User-agent: '+b for b in PUB.SEARCH)+'\nDisallow: /\nContent-Signal: search=yes,ai-input=yes,ai-train=no,use=full\nAllow: /$\nAllow: /guide$\n'
        robots+='User-agent: Google-Extended\nDisallow: /\nAllow: /$\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n'
        (self.root/'robots.txt').write_text(robots)
        (self.root/'scripts/publication-baseline.json').write_text(json.dumps({'google_extended_allows':['/$'],'protected_noindex':['/buy-business-premises']}))
    def tearDown(self):self.temp.cleanup()
    def mutate(self,file,a,b):
        p=self.root/file;s=p.read_text();self.assertIn(a,s);p.write_text(s.replace(a,b))
    def codes(self):return {x['code']for x in PUB.check(self.root)['issues']if x['level']=='ERROR'}
    def test_clean_fixture_passes(self):self.assertEqual(self.codes(),set())
    def test_omitted_guide_in_robots(self):
        self.mutate('robots.txt','Allow: /guide$','');self.assertIn('SEARCH_DENIED',self.codes())
    def test_omitted_guide_in_llms(self):
        self.mutate('llms.txt','[Guide]('+PUB.ORIGIN+'/guide)','');self.assertIn('LLMS_MISSING',self.codes())
    def test_campaign_link_absolute_query_fragment(self):
        self.mutate('guide.html','<a href="/">Home</a>','<a href="https://represent.au/buy-business-premises?utm_source=organic#main">Purchase</a>');self.assertIn('EDITORIAL_CAMPAIGN',self.codes())
    def test_missing_canonical(self):
        self.mutate('guide.html','<link rel="canonical" href="'+PUB.ORIGIN+'/guide">','');self.assertIn('CANONICAL',self.codes())
    def test_noindex_sitemap(self):
        self.mutate('guide.html','content="index, follow"','content="noindex, follow"');self.assertIn('SITEMAP_NOINDEX',self.codes())
    def test_malformed_json_ld(self):
        self.mutate('guide.html','"@type": "Article"','"@type": INVALID');self.assertIn('SCHEMA_PARSE',self.codes())
    def test_broken_fragment(self):
        self.mutate('guide.html','href="/"','href="/#missing"');self.assertIn('FRAGMENT_BROKEN',self.codes())
    def test_orphaned_guide(self):
        self.mutate('index.html','<a href="/guide">Read guide</a>','');self.assertIn('ORPHAN',self.codes())
    def test_weakened_private_policy(self):
        self.mutate('robots.txt','Allow: /guide$','Allow: /guide$\nAllow: /private$');self.assertIn('RESTRICTED_ALLOWED',self.codes())
    def test_unauthorised_training_access(self):
        self.mutate('robots.txt','User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /','User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\nAllow: /guide$');self.assertIn('TRAINING_ALLOWED',self.codes())
    def test_google_extended_enrolment(self):
        self.mutate('robots.txt','User-agent: Google-Extended\nDisallow: /','User-agent: Google-Extended\nDisallow: /\nAllow: /guide$');self.assertIn('GOOGLE_EXTENDED_CHANGED',self.codes())
    def test_duplicate_title(self):
        self.mutate('guide.html','<title>Guide</title>','<title>Home</title>');self.assertIn('TITLE_DUPLICATE',self.codes())
    def test_duplicate_schema(self):
        p=self.root/'guide.html';s=p.read_text();node='{"@type":"WebPage","@id":"https://represent.au/guide#webpage"}'
        s=s.replace('</head>','<script type="application/ld+json">{"@graph":['+node+','+node+']}</script></head>');p.write_text(s);self.assertIn('SCHEMA_DUPLICATE',self.codes())
    def test_script_h1_is_not_initial_html(self):
        self.mutate('guide.html','</head>','<script>const print = "<h1>Print title</h1>";</script></head>');self.assertNotIn('H1',self.codes())
    def test_missing_h1(self):
        self.mutate('guide.html','<h1>Guide</h1>','');self.assertIn('H1',self.codes())
    def test_relative_campaign_link(self):
        self.mutate('guide.html','href="/"','href="buy-business-premises#main"');self.assertIn('EDITORIAL_CAMPAIGN',self.codes())
    def test_cloudflare_email_wrapper(self):
        address='enquiries@represent.au';encoded=bytes([23]+[ord(c)^23 for c in address]).hex()
        source='<a href="/cdn-cgi/l/email-protection#'+encoded+'"><span class="__cf_email__" data-cfemail="'+encoded+'">[email protected]</span></a>'
        self.assertEqual(PUB.Page(PUB.cloudflare_html(source)).links[0]['href'],'mailto:'+address)
    def test_article_author(self):
        self.mutate('guide.html',PUB.ORIGIN+'/#nick',PUB.ORIGIN+'/#unverified');self.assertIn('ARTICLE_IDENTITY',self.codes())
    def test_article_date(self):
        self.mutate('guide.html','"datePublished": "2026-01-01"','"datePublished": ""');self.assertIn('ARTICLE_DATES',self.codes())
    def test_new_calculator_requires_application_schema(self):
        self.mutate('guide.html','<title>Guide</title>','<title>New Calculator</title>');self.assertIn('CALCULATOR_SCHEMA',self.codes())
    def test_noindex_campaign_not_silently_indexed(self):
        self.mutate('buy-business-premises.html','noindex, nofollow','index, follow');self.assertIn('EXCLUDED_INDEXING_CHANGED',self.codes())
    def test_legacy_exception_does_not_hide_new_link(self):
        baseline=json.loads((self.root/'scripts/publication-baseline.json').read_text());baseline['legacy']={'LINK_BROKEN /guide | /old-missing':'Known legacy issue'};(self.root/'scripts/publication-baseline.json').write_text(json.dumps(baseline))
        self.mutate('guide.html','href="/"','href="/new-missing"');self.assertIn('LINK_BROKEN',self.codes())


if __name__=='__main__':unittest.main()
