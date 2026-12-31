"""The organic title role/brand accent contract, derived from current sitemap."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET
import os
import re
import subprocess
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
            self.title = {'classes': set(a.get('class', '').split()), 'text': [], 'accents': [], 'after_accent': []}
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
            elif self.title['accents']:
                self.title['after_accent'].append(data)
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

def heading_signature(title):
    """Normalised text and accent position, excluding formatting-only changes."""
    normalise = lambda items: ' '.join(''.join(items).split())
    return (normalise(title['text']),
            tuple(normalise(a) for a in title['accents']),
            normalise(title['after_accent']))

def validate_terminal_accent(title):
    """The prospective 2–4 word closing accent contract."""
    text, accents, after = heading_signature(title)
    if len(accents) != 1 or after:
        raise ValueError('gold italic phrase must be the final words of the H1')
    accent = accents[0]
    words = re.findall(r"[^\W_]+(?:[’'\-][^\W_]+)*", accent, flags=re.UNICODE)
    if not 2 <= len(words) <= 4:
        raise ValueError('gold italic phrase must contain 2–4 words')
    if not text.endswith(accent) or not text[:-len(accent)].strip():
        raise ValueError('H1 requires a plain opening followed by its closing accent')

def validate_changed_headings(base):
    """Enforce prospective rules on new or deliberately changed sitemap H1s."""
    changed = subprocess.check_output(
        ['git', 'diff', '--name-only', '--diff-filter=AMR', base, 'HEAD', '--', '*.html'],
        cwd=ROOT, text=True).splitlines()
    # Include working-tree revisions for local preview QA before a commit.
    changed += subprocess.check_output(
        ['git', 'diff', '--name-only', '--diff-filter=AMR', 'HEAD', '--', '*.html'],
        cwd=ROOT, text=True).splitlines()
    changed += subprocess.check_output(
        ['git', 'ls-files', '--others', '--exclude-standard', '--', '*.html'],
        cwd=ROOT, text=True).splitlines()
    sitemap = {(unquote(urlsplit(u.text).path.strip('/')) or 'index')+'.html'
               for u in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')}
    for filename in sorted(set(changed) & sitemap):
        candidate = validate((ROOT/filename).read_text(encoding='utf-8'))
        previous = subprocess.run(['git', 'show', f'{base}:{filename}'],
                                  cwd=ROOT, text=True, capture_output=True)
        if previous.returncode == 0:
            parser = OrganicTitles()
            parser.feed(previous.stdout)
            if len(parser.titles) == 1 and heading_signature(parser.titles[0]) == heading_signature(candidate):
                continue
        try:
            validate_terminal_accent(candidate)
        except ValueError as exc:
            raise ValueError(f'{filename}: {exc}') from exc

class SiteTypography(unittest.TestCase):
    def test_every_sitemap_page(self):
        urls = ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')
        self.assertTrue(urls)
        for u in urls:
            file = ROOT/((unquote(urlsplit(u.text).path.strip('/')) or 'index')+'.html')
            with self.subTest(page=file.name):
                validate(file.read_text(encoding='utf-8'))
    def test_assignment_guide_terminal_accent(self):
        title = validate((ROOT/'commercial-lease-assignment-subletting-queensland.html').read_text(encoding='utf-8'))
        validate_terminal_accent(title)
        self.assertEqual(heading_signature(title),
                         ('Queensland commercial lease assignments and subletting',
                          ('assignments and subletting',), ''))

    def test_prospective_accent_fixtures(self):
        def fixture(opening, accent, suffix=''):
            return validate('<head><link rel="stylesheet" href="'+ASSET+'"></head>'
                            '<main><h1 class="rc-page-title rc-page-title--standard">'
                            +opening+' <span class="italic">'+accent+'</span>'+suffix+'</h1></main>')
        for accent in ('property management', 'assignments and subletting', 'long-term commercial property management'):
            validate_terminal_accent(fixture('Queensland', accent))
        for opening, accent, suffix in (
                ('Queensland commercial', 'leasing', ''),
                ('Queensland', 'one two three four five', ''),
                ('Commercial lease', 'assignments and subletting', ' in Queensland'),
                ('Commercial lease', 'assignments and subletting', ' assignments and subletting'),
                ('', 'property management', '')):
            with self.subTest(accent=accent, suffix=suffix):
                with self.assertRaises(ValueError):
                    validate_terminal_accent(fixture(opening, accent, suffix))

    def test_changed_heading_contract(self):
        base = os.environ.get('TYPOGRAPHY_BASE_SHA')
        if base:
            validate_changed_headings(base)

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
