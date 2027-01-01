"""Keep the authoritative business schema linked to verified company profiles."""
import importlib.util
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location(
    'publication', Path(__file__).with_name('check-publication.py')
)
PUB = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PUB)

ROOT = Path(__file__).resolve().parents[1]
ORG_ID = 'https://represent.au/#organisation'
VERIFIED_PROFILES = {
    'https://www.linkedin.com/company/representcommercial/',
    'https://www.google.com/maps?cid=9201287199919838839',
    'https://www.realcommercial.com.au/agency/represent-commercial-GOJOFJ',
    'https://www.commercialrealestate.com.au/real-estate-agents/represent-commercial-40698',
}


class OrganisationIdentityTests(unittest.TestCase):
    def test_authoritative_company_profiles(self):
        identities = []
        for filename in ('index.html', 'about.html', 'contact.html'):
            with self.subTest(page=filename):
                page = PUB.Page((ROOT / filename).read_text(encoding='utf-8'))
                self.assertFalse(page.json_errors)
                organisations = [
                    node for node in page.nodes if node.get('@id') == ORG_ID
                ]
                self.assertEqual(len(organisations), 1)
                organisation = organisations[0]
                self.assertEqual(organisation.get('@type'), 'RealEstateAgent')
                profiles = organisation.get('sameAs', [])
                self.assertEqual(len(profiles), len(set(profiles)))
                self.assertTrue(VERIFIED_PROFILES.issubset(profiles))
                identities.append(set(profiles))
                for node in page.nodes:
                    if node.get('@type') == 'Person':
                        self.assertTrue(
                            VERIFIED_PROFILES.isdisjoint(node.get('sameAs', []))
                        )
        self.assertEqual(len(identities), 3)
        self.assertTrue(all(links == identities[0] for links in identities))
