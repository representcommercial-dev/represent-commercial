"""Directory-wide publication-date and reading-time guard plus negative fixtures."""
import unittest
from datetime import date
from pathlib import Path
from guide_metadata import validate, count_words, minutes, byline_markup
from test_guide_editorial_standard import cards

ROOT=Path(__file__).resolve().parents[1]

class GuideMetadata(unittest.TestCase):
    def test_all_directory_guides(self):
        for path,_,_ in cards((ROOT/'guides.html').read_text()):
            with self.subTest(path=path):
                validate((ROOT/(path[1:]+'.html')).read_text())

    def fixture(self):
        # Counted text is H1 + answer + body + FAQ, excluding navigation, byline,
        # enquiry callouts and related guides. A real guide uses this same layout.
        return ('<script type="application/ld+json">{"@type":"Article",'
                '"datePublished":"2026-09-24","dateModified":"2026-09-24",'
                '"wordCount":8,"timeRequired":"PT1M"}</script>'
                '<main><section><nav>Not counted</nav><h1>Guide heading</h1>'
                '<div class="ar-by"><span>Author<br /><span class="guide-reading-meta">'
                'Published <time datetime="2026-09-24">24 September 2026</time> · 1 min read'
                '</span></span></div></section><section><p>Direct answer</p></section>'
                '<article><p>Core content</p><details><summary>FAQ</summary><p>Answer</p></details>'
                '<aside class="guide-enquiry-invite">No count</aside>'
                '<section id="related-guides">No count</section></article></main>')

    def test_clean_fixture_and_count(self):
        self.assertEqual(count_words(self.fixture()),8)
        self.assertEqual(minutes(200),1)
        self.assertEqual(minutes(201),2)
        self.assertEqual(validate(self.fixture(),today=date(2027,1,2))['minutes'],1)

    def test_negative_fixtures(self):
        p=self.fixture()
        for name,old,new in (
            ('missing date','"datePublished":"2026-09-24",',''),
            ('future date','"dateModified":"2026-09-24"','"dateModified":"2030-01-01"'),
            ('invalid date','"dateModified":"2026-09-24"','"dateModified":"2026-02-30"'),
            ('reversed dates','"dateModified":"2026-09-24"','"dateModified":"2026-09-23"'),
            ('wrong label','Published <time','Last updated <time'),
            ('wrong visible date','24 September 2026','25 September 2026'),
            ('wrong datetime','datetime="2026-09-24"','datetime="2026-09-23"'),
            ('wrong word count','"wordCount":8','"wordCount":9'),
            ('wrong schema time','"timeRequired":"PT1M"','"timeRequired":"PT2M"'),
            ('wrong displayed duration','1 min read','2 min read'),
            ('missing byline label','class="guide-reading-meta"','class="other"'),
            ('hidden label','class="guide-reading-meta"','class="guide-reading-meta" hidden'),
            ('extra visible label','</article>','<span class="guide-reading-meta">Other</span></article>'),
            ('changed article text','Core content','Core content expanded'),
        ):
            with self.subTest(name=name),self.assertRaises(ValueError):
                validate(p.replace(old,new,1),today=date(2027,1,2))

    def test_substantive_update_visible_label(self):
        p=self.fixture().replace('"dateModified":"2026-09-24"','"dateModified":"2027-01-02"')
        p=p.replace('Published <time datetime="2026-09-24">24 September 2026','Last updated <time datetime="2027-01-02">2 January 2027')
        self.assertEqual(validate(p,today=date(2027,1,2))['dateModified'],'2027-01-02')
