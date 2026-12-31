"""Full-directory guide consistency checks; offline and read-only."""
import json
import re
import unittest
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from test_site_typography import validate, validate_terminal_accent, heading_signature

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://represent.au"

def clean(t):
    return " ".join(unescape(re.sub(r"<[^>]*>", "", t)).split())

def nodes(page):
    for m in re.finditer(r'<script\b[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S):
        doc = json.loads(m[1])
        yield from doc.get("@graph", [doc])

def cards(page):
    return [(m[1], m[2], clean(m[3])) for m in re.finditer(
        r'<a\b[^>]*href="(/[^"]+)"[^>]*data-guide-subject="([^"]+)"[^>]*>.*?<h3>(.*?)</h3>',page,re.S)]

def check_accent(page):
    h = validate(page)
    validate_terminal_accent(h)
    title, accents, _ = heading_signature(h)
    phrase = accents[0].casefold().strip("?.! ")
    if re.fullmatch(r"(?:in )?(?:brisbane(?: and south east queensland)?|queensland|south east queensland)", phrase) or phrase in {
        "for your business", "for brisbane businesses", "on my behalf", "with represent commercial"
    }:
        raise ValueError("Heading accent must emphasise subject or decision, not geography or generic wording")
    return title

class ElementScanner(HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=True)
        self.in_main = False
        self.links = []
        self.link = None
        self.breadcrumb = 0
        self.forms = []
        self.form = None
        self.feed(page)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main": self.in_main = True
        if not self.in_main: return
        if tag == "nav" and a.get("aria-label") == "Breadcrumb": self.breadcrumb += 1
        if tag == "a": self.link = [a, ""]
        if tag == "form":
            self.form = (a, {})
            self.forms.append(self.form)
        if tag == "input" and self.form and a.get("name"):
            self.form[1][a["name"]] = a.get("value")
    def handle_data(self, data):
        if self.link is not None: self.link[1] += data
    def handle_endtag(self, tag):
        if tag == "a" and self.link:
            self.links.append(self.link)
            self.link = None
        if tag == "form": self.form = None
        if tag == "main": self.in_main = False

class GuideEditorialStandard(unittest.TestCase):
    def test_all_directory_guides(self):
        directory = (ROOT/"guides.html").read_text()
        inventory = cards(directory)
        self.assertTrue(inventory)
        llms = (ROOT/"llms.txt").read_text()
        item_names = {i["url"]:i["name"] for n in nodes(directory) if n.get("@type")=="ItemList" for i in n.get("itemListElement", []) if i.get("url")}
        for path, subject, label in inventory:
            with self.subTest(path=path):
                page = (ROOT/(path[1:]+".html")).read_text()
                title = check_accent(page)
                self.assertEqual(label, title)
                self.assertEqual(item_names.get(ORIGIN+path), title)
                ll = re.findall(r"(?m)^- \[([^\]]+)\]\("+re.escape(ORIGIN+path)+r"\):", llms)
                self.assertEqual(ll, [title])
                graph = list(nodes(page))
                article = [n for n in graph if n.get("@type") in ("Article","BlogPosting")]
                self.assertEqual(len(article), 1)
                self.assertEqual(article[0]["headline"], title)
                crumb = [n for n in graph if n.get("@type")=="BreadcrumbList"]
                self.assertEqual(len(crumb), 1)
                self.assertEqual(crumb[0]["itemListElement"][-1]["item"], ORIGIN+path)
                scan = ElementScanner(page)
                self.assertEqual(scan.breadcrumb, 1)
                booking = [(a,t.strip()) for a,t in scan.links if a.get("href")=="/book-a-call"]
                self.assertTrue(booking)
                self.assertTrue(all(t=="Book a Discovery Call" and a.get("data-discovery-call")=="guide" for a,t in booking))
                if subject == "property-management":
                    self.assertEqual(page.count('class="guide-owner-hero-cta"'), 1)
                    self.assertEqual(page.count('class="guide-enquiry-invite guide-owner-review-invite"'), 1)
                    self.assertEqual(len(booking), 2)
                    self.assertEqual(len([a for a,t in scan.links if a.get("href")=="/commercial-property-performance-review" and t.strip()=="Request a Property Performance Review"]), 2)
                    self.assertTrue(any(a.get("href")=="/commercial-property-performance-review#pr-form" for a,t in scan.links))
        owner = ElementScanner((ROOT/"cost-to-lease-commercial-property-brisbane.html").read_text())
        self.assertEqual(len(owner.forms), 1)
        form,fields = owner.forms[0]
        self.assertEqual(fields["service_line"], "Property Management & Leasing")
        self.assertEqual(fields["enquiry_service"], "Commercial Property Leasing")
        self.assertEqual(form["data-opportunity-type"], "Leasing Only")

    def test_geography_only_and_unhelpful_accent_fixtures(self):
        from test_site_typography import ASSET
        for phrase in ("in Brisbane", "in Queensland", "for your business", "with Represent Commercial"):
            page='<head><link rel="stylesheet" href="'+ASSET+'"></head><main><h1 class="rc-page-title rc-page-title--editorial">Buying premises <span class="italic">'+phrase+'</span></h1></main>'
            with self.subTest(phrase=phrase), self.assertRaises(ValueError):
                check_accent(page)

if __name__=="__main__":
    unittest.main()
