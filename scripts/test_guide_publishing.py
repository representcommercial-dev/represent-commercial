"""Local guide publishing fixtures; no network or public-content mutations."""
import importlib.util
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location(
    "guide_publishing", Path(__file__).with_name("check-guide-publishing.py"))
GUIDES = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GUIDES)


class GuideTitleTests(unittest.TestCase):
    def page(self, title="Buying Premises in Brisbane | Represent Commercial", social=None):
        if social is None:
            social = title
        return GUIDES.Page(
            f'<title>{title}</title><meta property="og:title" content="{social}">'
            f'<meta name="twitter:title" content="{social}"><h1>Editorial question?</h1>')

    def test_full_brand_and_distinct_editorial_heading(self):
        self.assertEqual(GUIDES.title_metadata_errors(self.page()), [])

    def test_missing_or_duplicate_seo_title(self):
        for source in ('<h1>Guide</h1>', '<title></title>',
                       '<title>A | Represent Commercial</title><title>B | Represent Commercial</title>'):
            with self.subTest(source=source):
                self.assertTrue(GUIDES.title_metadata_errors(GUIDES.Page(source)))

    def test_short_brand_geography_and_brand_only_fail(self):
        for title in ('Buying Premises | Represent', 'Buying Premises | Brisbane',
                      ' | Represent Commercial'):
            with self.subTest(title=title):
                self.assertTrue(GUIDES.title_metadata_errors(self.page(title)))

    def test_missing_duplicate_or_different_social_titles_fail(self):
        source = '<title>Guide | Represent Commercial</title>'
        for social in ('', '<meta property="og:title" content="Another title">',
                       '<meta property="og:title" content="Guide | Represent Commercial">' * 2):
            with self.subTest(social=social):
                self.assertTrue(GUIDES.title_metadata_errors(GUIDES.Page(source + social)))
        self.assertTrue(GUIDES.title_metadata_errors(self.page(social='Another | Represent Commercial')))

    def test_equivalent_entities_match(self):
        self.assertEqual(GUIDES.title_metadata_errors(self.page(
            "Buyer’s Guide &amp; Costs | Represent Commercial",
            "Buyer&#8217;s Guide &amp; Costs | Represent Commercial")), [])

    def test_long_specific_title_is_not_rejected_by_character_limit(self):
        self.assertEqual(GUIDES.title_metadata_errors(self.page(
            'How to Choose a Commercial Tenant Representative in Brisbane | Represent Commercial')), [])


class GuideBookingMarkupTests(unittest.TestCase):
    def test_nested_booking_note_is_rejected(self):
        for source in (
            '<p><p class="guide-booking-option__note">Call details</p><a href="/book-a-call">Book</a></p>',
            "<p>\n<!-- Call details -->\n<p class='other guide-booking-option__note'>Call details</p></p>",
        ):
            with self.subTest(source=source):
                self.assertTrue(GUIDES.booking_markup_errors(source))

    def test_valid_sibling_booking_paragraphs_are_accepted(self):
        for source in (
            '<p class="guide-booking-option__note">Call details</p><p><a href="/book-a-call">Book</a></p>',
            '<p>Introduction</p><p class="guide-booking-option__note">Call details</p>',
        ):
            with self.subTest(source=source):
                self.assertEqual(GUIDES.booking_markup_errors(source), [])


if __name__ == '__main__':
    unittest.main()
