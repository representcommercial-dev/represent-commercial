"""Regression checks for the curated Insights reader-decision paths."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree
import unittest

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = {
    "compare": [
        ("/renewal-vs-relocation", "Renewal vs relocation calculator"),
        ("/guide-lease-vs-buy", "Lease vs buy guide"),
        ("/lease-vs-buy", "Lease vs buy calculator"),
    ],
    "renew": [
        ("/tenant-representation#renew", "Commercial lease renewal advice"),
        ("/renew-or-relocate-commercial-premises-brisbane", "How to negotiate a commercial lease renewal"),
        ("/how-far-before-my-commercial-lease-expires-should-i-start-looking", "When to start planning before your lease expires"),
        ("/commercial-lease-negotiation-checklist-brisbane", "Commercial lease negotiation checklist"),
        ("/rent-review", "Rent review calculator"),
    ],
    "relocate": [
        ("/tenant-representation#relocate", "Premises search and lease negotiation"),
        ("/how-do-i-find-commercial-premises-for-my-business-in-brisbane", "Finding commercial premises in Brisbane"),
        ("/how-to-compare-commercial-lease-offers", "Comparing commercial lease offers"),
        ("/occupancy-cost", "Occupancy cost calculator"),
        ("/how-to-choose-commercial-tenant-representative", "How to choose a commercial tenant representative"),
    ],
    "buy": [
        ("/buyers-agency-owner-occupiers", "Commercial buyer’s agent for owner-occupiers"),
        ("/how-much-does-it-cost-to-buy-commercial-property-queensland", "Commercial property purchase costs"),
        ("/how-to-avoid-buying-the-wrong-commercial-property", "Avoiding the wrong business premises"),
        ("/commercial-property-due-diligence-checklist-queensland", "Commercial property due diligence checklist"),
        ("/when-to-appoint-commercial-buyers-agent-brisbane", "When to appoint a commercial buyer’s agent"),
    ],
    "management": [
        ("/commercial-property-management", "Commercial property management services"),
        ("/how-to-choose-commercial-property-manager-brisbane", "How to choose a commercial property manager"),
        ("/commercial-property-management-fees-reddit", "Commercial property management fees"),
        ("/self-managing-commercial-property-brisbane", "Should you self-manage your commercial property?"),
        ("/management-estimator", "Management Value Estimator"),
    ],
}


class Paths(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.stack, self.groups, self.sections, self.anchors, self.ids = [], {}, {}, {}, set()
        self.anchor = None
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        if tag not in {"meta", "link", "img", "input", "br", "hr", "source", "area", "base", "col", "embed", "param", "track", "wbr"}:
            self.stack.append((tag, a))
        key = a.get("data-insights-path")
        if key:
            if key in self.groups:
                raise AssertionError(f"Duplicate group {key}")
            self.groups[key] = []
            self.sections[key] = next((x["id"] for _, x in reversed(self.stack) if x.get("id") in {"start", "owners"}), None)
        if tag == "a" and "href" in a:
            group = next((x["data-insights-path"] for _, x in reversed(self.stack) if "data-insights-path" in x), None)
            section = next((x["id"] for _, x in reversed(self.stack) if x.get("id") in {"start", "owners"}), None)
            self.anchors.setdefault(section, []).append(a["href"])
            if group:
                assert any(t == "li" for t, _ in self.stack), a["href"]
                self.anchor = [group, a["href"], ""]

    def handle_data(self, data):
        if self.anchor:
            self.anchor[2] += data

    def handle_endtag(self, tag):
        if tag == "a" and self.anchor:
            key, href, label = self.anchor
            self.groups[key].append((href, " ".join(label.split())))
            self.anchor = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break


class InsightsPathsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = Paths((ROOT / "insights.html").read_text())

    def test_curated_order_labels_and_limits(self):
        self.assertEqual(list(self.page.groups), list(EXPECTED))
        self.assertEqual(self.page.groups, EXPECTED)
        for key, links in self.page.groups.items():
            self.assertLessEqual(len(links), 5)
            self.assertEqual(self.page.sections[key], "owners" if key == "management" else "start")

    def test_canonical_public_destinations_and_fragments(self):
        sitemap = ElementTree.parse(ROOT / "sitemap.xml")
        canonical = {e.text for e in sitemap.iter() if e.tag.endswith("}loc")}
        for links in EXPECTED.values():
            for href, label in links:
                url = urlsplit(href)
                self.assertFalse(url.query or url.netloc)
                self.assertIn("https://represent.au" + url.path, canonical)
                path = ROOT / (url.path.lstrip("/") + ".html")
                self.assertTrue(path.exists(), href)
                if url.fragment:
                    self.assertIn(url.fragment, Paths(path.read_text()).ids, href)

    def test_owner_resources_preserved_without_duplicate_links(self):
        paths = self.page.anchors["owners"]
        self.assertEqual(len(paths), len(set(paths)))
        for href in ["/property-owners-investors", "/commercial-property-investor-school", "/acquisition-yield",
                     "/yield-value", "/wale-calculator", "/vacancy-vs-rent-reduction", "/rental-reversion", "/calculator"]:
            self.assertIn(href, paths)
        for href, _ in EXPECTED["management"]:
            self.assertIn(href, paths)
            self.assertNotIn(href, self.page.anchors["start"])
