"""Tests for the optional read-only Discovery Call preparation guidance."""
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("discovery_brief", ROOT / "scripts/generate-discovery-brief.py")
brief = importlib.util.module_from_spec(spec)
spec.loader.exec_module(brief)

class DiscoveryBriefTests(unittest.TestCase):
    def setUp(self):
        self.source = brief.SOURCE.read_text()
        self.generated, self.data, self.size = brief.generate(self.source)

    def test_current_source_exact_and_deterministic(self):
        self.assertEqual(self.source, self.generated)
        self.assertEqual(self.source, brief.generate(self.generated)[0])
        payload = brief.BLOCK.search(self.source)[2]
        self.assertEqual(json.loads(payload), self.data)
        self.assertEqual(len(payload.encode()), self.size)

    def test_optional_fields_match_visible_copy(self):
        self.assertEqual([i["id"] for i in self.data["brief"]["fields"]], list(brief.FIELDS))
        visible = brief.ITEM.findall(brief.SECTION.search(self.source)[1])
        for datum, (_, label, description) in zip(self.data["brief"]["fields"], visible):
            self.assertEqual(datum["label"], brief.clean(label).rstrip(":"))
            self.assertEqual(datum["description"], brief.clean(description))
            self.assertFalse(datum["required"])
            self.assertEqual(datum["type"], "text")
        self.assertTrue(self.data["brief"]["optional"])
        self.assertFalse(self.data["brief"]["collected_by_checklist"])

    def test_privacy_and_handoff(self):
        self.assertTrue(self.data["read_only"])
        self.assertFalse(self.data["automatic_submission"])
        self.assertFalse(self.data["booking"]["booking_performed_by_checklist"])
        self.assertIn("personal details and confidential documents", self.data["brief"]["privacy_guidance"])
        self.assertIn("explicit permission", self.data["brief"]["handoff_guidance"])
        self.assertIn("mark unknowns as unknown", self.data["brief"]["privacy_guidance"])
        self.assertEqual(self.data["booking"]["mode"], "user_opens_existing_booking_page")

    def test_scope_and_metadata(self):
        self.assertEqual(self.data["schema_version"], "1.0.0")
        self.assertEqual(self.data["source_url"], brief.URL)
        self.assertEqual(self.data["booking"]["url"], brief.URL)
        self.assertEqual(self.data["booking"]["duration_minutes"], 20)
        self.assertEqual(self.data["booking"]["cost"], "complimentary")
        self.assertEqual(self.data["booking"]["format"], "telephone")
        self.assertEqual(self.data["booking"]["alternative_contact_url"], "https://represent.au/contact")
        self.assertEqual(self.data["booking"]["privacy_url"], "https://represent.au/privacy")
        self.assertEqual(self.data["service_selection_url"], "https://represent.au/business-premises")
        payload = brief.BLOCK.search(self.source)[2]
        for forbidden in ("leadconnectorhq", "msgsndr", "VKQj045", "api_key", "access_token", "phone_number", "<form", "<script"):
            self.assertNotIn(forbidden, payload, forbidden)

    def test_discovery_document(self):
        llms = (ROOT / "llms.txt").read_text()
        line, = [line for line in llms.splitlines() if line.startswith("- [Book a Discovery Call]")]
        for term in (brief.URL, "rc-discovery-brief", "#discovery-brief", "read-only", "No form, appointment or data submission"):
            self.assertIn(term, line)

    def test_stale_data_detected(self):
        altered = self.source.replace("Suburbs or areas that suit your operations.", "Suburbs that support your operations.", 1)
        self.assertNotEqual(altered, brief.generate(altered)[0])

    def test_missing_or_duplicate_field_rejected(self):
        for altered in (self.source.replace('data-brief-field="timing"', 'data-brief-field="pathway"', 1),
                        self.source.replace('data-brief-field="timing"', 'data-missing="timing"', 1)):
            with self.subTest(altered=altered[:30]), self.assertRaises(AssertionError):
                brief.generate(altered)

    def test_active_content_rejected(self):
        for active in ('<form action="/api/test"></form>', '<input name="phone">', '<script>alert(1)</script>',
                       '<a href="https://example.invalid">Send</a>', '<img src="https://example.invalid">'):
            with self.subTest(active=active), self.assertRaises(AssertionError):
                brief.generate(self.source.replace('</ul>\n  <p id="discovery-brief-privacy">',
                                                   active + '</ul>\n  <p id="discovery-brief-privacy">', 1))

    def test_event_attributes_rejected(self):
        with self.assertRaises(AssertionError):
            brief.generate(self.source.replace('<h2 id="discovery-brief-heading">', '<h2 id="discovery-brief-heading" onclick="alert(1)">'))

    def test_duplicate_or_executable_data_block_rejected(self):
        for altered in (self.source.replace('type="application/json" id="rc-discovery-brief"', 'id="rc-discovery-brief"', 1),
                        self.source.replace('</aside>', '<script type="application/json" id="rc-discovery-brief">{}</script></aside>', 1)):
            with self.assertRaises(AssertionError):
                brief.generate(altered)

    def test_consent_and_existing_call_metadata_are_required(self):
        for old, new in (("without your explicit permission", "automatically"),
                         ("collects no information", "asks for information"),
                         ("20 minutes · Telephone · Complimentary", "30 minutes · Telephone · Complimentary"),
                         ('<link rel="canonical" href="' + brief.URL + '" />', '<link rel="canonical" href="https://example.invalid" />')):
            altered = self.source.replace(old, new, 1)
            with self.subTest(old=old), self.assertRaises(AssertionError):
                brief.generate(altered)

if __name__ == "__main__":
    unittest.main()
