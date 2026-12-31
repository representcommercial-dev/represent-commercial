"""The organic title role/brand accent contract, derived from current sitemap."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET
import unittest

ROOT = Path(__file__).resolve().parents[1]
ASSET = '/styles.v4-typography.css'
ROLES = {
    'rc-page-title--editorial', 'rc-page-title--standard',
    'rc-page-title--feature', 'rc-page-title--compact', 'rc-page-title--light',
}
class OrganicTitles(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_main = False
        self.title = None
        self.titles = []
        self.assets = []
        self.accent = False
        self.tag_stack = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'main':
            self.in_main = True
        if tag == 'link' and a.get('rel') == 'stylesheet':
            self.assets.append(a.get('href'))
        if tag == 'h1' and self.in_main:
            self.title = {'classes': set(a.get('class', '').split()), 'text': [], 'accents': []}
            self.titles.append(self.title)
        if self.title is not None and tag == 'span' and 'italic' in a.get('class','').split():
            self.title['accents'].append([])
            self.accent = True
    def handle_endtag(self, tag):
        if tag == 'span':
            self.accent = False
        if tag == 'h1':
            self.title = None
        if tag == 'main':
            self.in_main = False
    def handle_data(self, data):
        if self.title is not None:
            self.title['text'].append(data)
            if self.accent:
                self.title['accents'][-1].append(data)
def validate(page):
    p = OrganicTitles()
    p.feed(page)
    if len(p.titles) != 1:
        raise ValueError('exactly one visible main H1 required')
    title = p.titles[0]
    if 'rc-page-title' not in title['classes'] or len(title['classes'] & ROLES) != 1:
        raise ValueError('one shared heading role required')
    if len(title['accents']) != 1 or not ''.join(title['accents'][0]).strip():
        raise ValueError('one meaningful italic accent required')
    if p.assets.count(ASSET) != 1 or p.assets.index(ASSET) != len(p.assets)-1:
        raise ValueError('shared stylesheet must be last CSS link')
    return title

class SiteTypography(unittest.TestCase):
    def test_every_sitemap_page(self):
        urls = ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')
        self.assertTrue(urls)
        for u in urls:
            file = ROOT/((unquote(urlsplit(u.text).path.strip('/')) or 'index')+'.html')
            with self.subTest(page=file.name):
                validate(file.read_text(encoding='utf-8'))
    def test_negative_fixtures(self):
        clean = '<head><link rel="stylesheet" href="'+ASSET+'"></head><main><h1 class="rc-page-title rc-page-title--standard">Commercial <span class="italic">property</span></h1></main>'
        validate(clean)
        for invalid in (clean.replace(' rc-page-title--standard',''),
                        clean.replace('class="italic"',''),
                        clean.replace(ASSET,'/styles.v3.css'),
                        clean.replace('</h1>','</h1><h1>Another headline</h1>'),
                        clean.replace('</head>','<link rel="stylesheet" href="/other.css"></head>')):
            with self.assertRaises(ValueError):
                validate(invalid)

if __name__ == '__main__':
    unittest.main()
