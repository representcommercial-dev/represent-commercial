"""Guide taxonomy regression: source inventory, filters and featured labels.

Cards remain progressively enhanced HTML; no network, storage or writes.
"""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
LABELS = {
    "all": "All guides",
    "tenant-representation": "Commercial tenant representation",
    "commercial-leasing": "Commercial leasing",
    "lease-renewals": "Lease renewals",
    "buying-business-premises": "Buying business premises",
    "lease-versus-buy": "Lease versus buy",
    "property-management": "Commercial property management",
    "property-ownership": "Commercial property ownership",
}
MANAGEMENT = set("""
commercial-property-management-fees-reddit changing-commercial-property-managers-brisbane
how-to-choose-commercial-property-manager-brisbane what-does-a-commercial-property-manager-do
commercial-property-outgoings-queensland commercial-rent-reviews-queensland
commercial-rent-arrears-queensland commercial-property-maintenance-queensland
commercial-lease-expiry-management-queensland commercial-property-management-report
commercial-property-inspection-checklist-queensland managing-multi-tenanted-industrial-property-brisbane
commercial-lease-security-bank-guarantees-queensland self-managing-commercial-property-brisbane
managing-retail-property-brisbane
managing-office-property-brisbane
commercial-property-management-after-settlement-queensland
commercial-lease-assignment-subletting-queensland
""".split())
OWNERSHIP = {"2027-cgt-changes-commercial-property", "why-commercial-property-not-leasing",
             "cost-to-lease-commercial-property-brisbane"}


class Subjects(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.cards, self.filters = [], []
        self.card = self.button = None
        self.in_label = False
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and "kc-card" in (a.get("class") or "").split():
            self.card = {"path": a.get("href"), "subject": a.get("data-guide-subject"),
                         "hidden": "hidden" in a, "label": "", "text": ""}
        if self.card is not None and tag == "div" and "kc-kicker" in (a.get("class") or "").split():
            self.in_label = True
        if tag == "button" and "data-guide-filter" in a:
            self.button = {"subject": a["data-guide-filter"], "label": "", "pressed": a.get("aria-pressed"),
                           "controls": a.get("aria-controls")}

    def handle_data(self, data):
        if self.card is not None:
            self.card["text"] += data
            if self.in_label:
                self.card["label"] += data
        if self.button is not None:
            self.button["label"] += data

    def handle_endtag(self, tag):
        if tag == "div":
            self.in_label = False
        if tag == "a" and self.card is not None:
            if "Read guide" in self.card["text"] or self.card["subject"] is not None:
                self.cards.append(self.card)
            self.card = None
            self.in_label = False
        if tag == "button" and self.button is not None:
            self.filters.append(self.button)
            self.button = None


class GuideSubjectsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = Subjects((ROOT / "guides.html").read_text(encoding="utf-8"))
        cls.featured = Subjects((ROOT / "insights.html").read_text(encoding="utf-8"))

    def test_filters_unique_named_and_accessible(self):
        filters = self.directory.filters
        self.assertEqual(Counter(f["subject"] for f in filters), Counter(LABELS.keys()))
        self.assertEqual(filters[0]["subject"], "all")
        for f in filters:
            self.assertEqual(f["label"].strip(), LABELS[f["subject"]])
            self.assertEqual(f["controls"], "guide-results")
            self.assertEqual(f["pressed"], "true" if f["subject"] == "all" else "false")

    def test_cards_have_one_supported_subject_and_visible_label(self):
        cards = self.directory.cards
        self.assertEqual(len(cards), len({c["path"] for c in cards}))
        self.assertEqual(set(c["subject"] for c in cards), set(LABELS) - {"all"})
        for c in cards:
            self.assertIn("Read guide", c["text"])
            self.assertFalse(c["hidden"], c["path"])
            self.assertEqual(c["label"].strip(), LABELS[c["subject"]], c["path"])

    def test_known_owner_classification_stays_distinct(self):
        subjects = {c["path"].lstrip("/"): c["subject"] for c in self.directory.cards}
        for slug in MANAGEMENT:
            self.assertEqual(subjects.get(slug), "property-management", slug)
        for slug in OWNERSHIP:
            self.assertEqual(subjects.get(slug), "property-ownership", slug)

    def test_featured_guides_match_directory_subject(self):
        subjects = {c["path"]: (c["subject"], c["label"].strip()) for c in self.directory.cards}
        for c in self.featured.cards:
            self.assertIn(c["path"], subjects)
            self.assertEqual((c["subject"], c["label"].strip()), subjects[c["path"]])


if __name__ == "__main__":
    unittest.main()
