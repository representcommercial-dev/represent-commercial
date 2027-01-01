"""Guard the curated, crawlable Related guides section across the public directory."""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = (ROOT / "guides.html").read_text(encoding="utf-8")
GUIDES = set(re.findall(
    r'"@type":\s*"ListItem",\s*"position":\s*\d+,\s*"name":\s*"[^"]+",\s*"url":\s*"https://represent\.au/([^"/?#]+)"',
    DIRECTORY,
))

class RelatedSection(HTMLParser):
    """Collect article-level block markup and links without depending on formatting."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections = 0
        self.in_article = False
        self.in_related = False
        self.related_depth = 0
        self.in_heading = False
        self.heading = ""
        self.has_list = False
        self.li_depth = 0
        self.links = []
        self.labelled = False
        self.outside_article = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "article":
            self.in_article = True
        if tag == "section" and a.get("id") == "related-guides":
            self.sections += 1
            self.outside_article |= not self.in_article
            self.in_related = True
            self.related_depth = 1
            self.labelled = (a.get("aria-labelledby") == "related-guides-heading"
                             and "ar-sec" in a.get("class", "").split())
            return
        if not self.in_related:
            return
        if tag == "section":
            self.related_depth += 1
        if tag == "h2" and a.get("id") == "related-guides-heading":
            self.in_heading = True
        if tag == "ul" and "guide-bullets" in a.get("class", "").split():
            self.has_list = True
        if tag == "li":
            self.li_depth += 1
        if tag == "a":
            self.links.append((a.get("href", ""), self.li_depth > 0))

    def handle_endtag(self, tag):
        if tag == "article":
            self.in_article = False
        if not self.in_related:
            return
        if tag == "section":
            self.related_depth -= 1
            if self.related_depth == 0:
                self.in_related = False
        elif tag == "h2":
            self.in_heading = False
        elif tag == "li":
            self.li_depth -= 1

    def handle_data(self, data):
        if self.in_heading:
            self.heading += data

class RelatedGuideTests(unittest.TestCase):
    def test_every_directory_guide_has_one_valid_related_section(self):
        self.assertGreater(len(GUIDES), 0, "Directory inventory must not be empty")
        for slug in sorted(GUIDES):
            with self.subTest(guide=slug):
                html = (ROOT / (slug + ".html")).read_text(encoding="utf-8")
                parser = RelatedSection()
                parser.feed(html)
                self.assertEqual(parser.sections, 1)
                self.assertTrue(parser.labelled)
                self.assertFalse(parser.outside_article)
                self.assertEqual(parser.heading.strip(), "Related guides")
                self.assertTrue(parser.has_list)
                self.assertIn(len(parser.links), (3, 4))
                urls = [url for url, nested in parser.links]
                self.assertTrue(all(nested for url, nested in parser.links))
                self.assertEqual(len(urls), len(set(urls)))
                for url in urls:
                    self.assertTrue(url.startswith("/") and url[1:] in GUIDES, url)
                    self.assertNotEqual(url, "/" + slug)
                    dest = (ROOT / (url[1:] + ".html")).read_text(encoding="utf-8")
                    self.assertRegex(dest, r'<link\s+rel="canonical"\s+href="https://represent\.au' + re.escape(url) + r'"')
                    self.assertNotRegex(dest, r'<meta\s+name="robots"[^>]+content="[^"]*noindex')
                toc = re.search(r'<nav class="ar-toc"[^>]*>[\s\S]*?</nav>', html)
                self.assertIsNotNone(toc)
                self.assertEqual(toc.group().count('href="#related-guides"'), 1)
                self.assertRegex(html, r'id="related-guides"[\s\S]*?</section>\s*</article>')
                self.assertEqual(html.count('id="related-guides-heading"'), 1)

if __name__ == "__main__":
    unittest.main()
