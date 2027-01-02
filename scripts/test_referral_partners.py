"""Referral resource contracts: no form/provider writes, exact destinations and mail draft."""
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = {
 'expiry':'/how-far-before-my-commercial-lease-expires-should-i-start-looking',
 'renew':'/renew-or-relocate-commercial-premises-brisbane','move':'/tenant-representation',
 'make-good':'/commercial-lease-make-good-negotiation-brisbane','rent-rise':'/rent-review',
 'offers':'/how-to-compare-commercial-lease-offers','before-signing':'/commercial-lease-negotiation-checklist-brisbane',
 'outgrown':'/how-do-i-find-commercial-premises-for-my-business-in-brisbane','new-site':'/tenant-representation',
 'move-cost':'/renewal-vs-relocation','lease-buy':'/lease-vs-buy','landlord-sale':'/can-i-buy-the-building-my-business-rents',
 'buy-search':'/buyers-agency-owner-occupiers','purchase':'/how-to-negotiate-commercial-property-purchase-brisbane'}

class Page(HTMLParser):
 def __init__(self,text):
  super().__init__();self.tags=[];self.feed(text)
 def handle_starttag(self,tag,attrs):self.tags.append((tag,dict(attrs)))

class ReferralPartnersTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.text=(ROOT/'referral-partners.html').read_text();cls.page=Page(cls.text)
 def test_scenarios_and_destinations(self):
  links={a['data-referral-resource']:a['href'] for tag,a in self.page.tags if tag=='a' and 'data-referral-resource' in a}
  self.assertEqual(links,EXPECTED)
  details=[a['id'] for tag,a in self.page.tags if tag=='details'];self.assertEqual(set(details),set(EXPECTED));self.assertEqual(len(details),14)
  for p in EXPECTED.values():self.assertTrue((ROOT/(p[1:]+'.html')).is_file())
 def test_native_no_js_content(self):
  self.assertEqual(len(re.findall(r'<summary>',self.text)),14)
  for block in re.findall(r'<details\b.*?</details>',self.text,re.S):
   self.assertIn('When to introduce Nick:',block);self.assertIn('How Nick can help:',block);self.assertNotIn(' hidden',block)
  for _,a in self.page.tags:
   if a.get('href','').startswith('#'):self.assertIn(a['href'][1:],[x.get('id') for _,x in self.page.tags])
 def test_mail_draft_exact_and_no_send(self):
  intros=[a for tag,a in self.page.tags if tag=='a' and a.get('data-referral-contact')=='introduction'];self.assertEqual(len(intros),2)
  self.assertEqual(intros[0]['href'],intros[1]['href']);u=urlsplit(intros[0]['href']);self.assertEqual(u.scheme,'mailto');self.assertEqual(u.path,'nick@represent.au');q=parse_qs(u.query)
  self.assertEqual(q['subject'],['Client introduction | Business premises'])
  self.assertEqual(q['body'],['Hi Nick,\r\n\r\nI’d like to introduce [client name] from [business], copied here with their permission.\r\n\r\nThey’re considering [premises decision] and need to decide by [date].\r\n\r\nCould you arrange a time to talk through their options?\r\n\r\nThanks,\r\n[Your name]'])
  self.assertFalse(any(t in ['form','iframe','input','textarea'] for t,_ in self.page.tags))
 def test_booking_contacts_and_schema(self):
  bookings=[a for tag,a in self.page.tags if tag=='a' and a.get('data-referral-contact')=='booking'];self.assertEqual(len(bookings),2);self.assertTrue(all(a['href']=='/book-a-call' for a in bookings))
  self.assertEqual(len(re.findall(r'<h1\b',self.text)),1)
  graph=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',self.text,re.S)[1])['@graph']
  self.assertEqual(len([n for n in graph if n['@type']=='CollectionPage']),1);self.assertFalse(any(n['@type'] in ['Article','BlogPosting','FAQPage'] for n in graph))
  self.assertEqual(next(n for n in graph if n['@type']=='ItemList')['numberOfItems'],14)
 def test_form_alternative_and_clear_email_labels(self):
  forms=[a for tag,a in self.page.tags if tag=='a' and a.get('class')=='partner-form-link']
  self.assertEqual(len(forms),2);self.assertTrue(all(a['href']=='/refer-a-client' for a in forms))
  self.assertEqual(len(re.findall(r'data-referral-contact="introduction"[^>]*>Introduce by Email</a>',self.text)),2)
  self.assertTrue((ROOT/'refer-a-client.html').is_file())
 def test_cache_safe_referral_stylesheet(self):
  styles=[a['href'] for tag,a in self.page.tags if tag=='link' and a.get('rel')=='stylesheet' and 'referral-partners' in a.get('href','')]
  self.assertEqual(styles,['/referral-partners.v2.css'])
  css=(ROOT/'referral-partners.v2.css').read_text();self.assertIn('.partner-form-link',css);self.assertIn('min-height:44px',css)
  self.assertTrue((ROOT/'referral-partners.v1.css').is_file(),'Keep the old asset available for cached HTML')
 def test_no_internal_utm_or_navigation_enrolment(self):
  for tag,a in self.page.tags:
   if tag=='a' and a.get('href','').startswith('/'):self.assertNotIn('utm_',a['href'])
  for filename in ['index.html','tenant-representation.html','buyers-agency-owner-occupiers.html']:
   header=re.search(r'<header\b.*?</header>',(ROOT/filename).read_text(),re.S)[0];self.assertNotIn('/referral-partners',header)

if __name__=='__main__':unittest.main()
