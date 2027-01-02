"""Bounded positioning release: protect existing clients, routes and measurement.

The baseline is the reviewed main, rather than an inferred content snapshot.
Tests never send network requests or execute forms.
"""
from pathlib import Path
import html, json, os, re, subprocess, unittest
from xml.etree import ElementTree as ET
from urllib.parse import unquote
ROOT=Path(__file__).resolve().parents[1]
BASE='feb1b092cae1d3af4a669a8b9834a01dd9168637'
MATERIAL={'index.html','property-owners-investors.html','commercial-property-leasing.html','commercial-property-management.html','tenant-representation.html','commercial-lease-negotiation-brisbane.html','buyers-agency-owner-occupiers.html','commercial-asset-management.html','buyers-agency-investors.html','commercial-property-faqs.html'}
def before(p):return subprocess.check_output(['git','show',BASE+':'+str(p)],cwd=ROOT,text=True)
def now(p):return (ROOT/p).read_text()
def mechanical(s):
 return s.replace('nav.v27.js','nav.v26.js').replace('nav.v25-landlord.v1.js','nav.v25.js').replace('>Landlord Leasing</a>','>Commercial Leasing</a>')
def blocks(s,tag):return re.findall(r'<'+tag+r'\b[^>]*>.*?</'+tag+'>',s,re.S)
def plain(s):return re.sub(r'\s+([.,;:?!])',r'\1',re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',s))).strip())
def nodes(s):
 out=[]
 for body in re.findall(r'<script type="application/ld\+json">(.*?)</script>',s,re.S):
  d=json.loads(body);out.extend(d.get('@graph',[d]) if isinstance(d,dict) else d)
 return out
@unittest.skipUnless(os.environ.get('OCCUPIER_POSITIONING_RELEASE_QA')=='1', 'Historical release comparison; explicitly enabled in the positioning preview workflow')
class PositioningProtection(unittest.TestCase):
 def test_public_inventory_and_only_material_dates(self):
  old=ET.fromstring(before('sitemap.xml'));new=ET.fromstring(now('sitemap.xml'));ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
  a=old.findall('s:url',ns);b=new.findall('s:url',ns)
  self.assertEqual([u.find('s:loc',ns).text for u in a],[u.find('s:loc',ns).text for u in b])
  for x,y in zip(a,b):
   url=x.find('s:loc',ns).text;p=url.removeprefix('https://represent.au/');p=(p or 'index')+'.html'
   if p not in MATERIAL:self.assertEqual(ET.tostring(x),ET.tostring(y),p)
 def test_public_navigation_only_pages_preserve_all_other_bytes(self):
  urls=re.findall(r'<loc>https://represent.au/([^<]*)</loc>',now('sitemap.xml'))
  for path in urls:
   p=unquote(path or 'index')+'.html'
   if p not in MATERIAL:self.assertEqual(before(p),mechanical(now(p)),p)
 def test_all_forms_scripts_headings_and_canonicals_preserved(self):
  for p in sorted(MATERIAL):
   a=before(p);b=now(p)
   for tag in ['form','h1','title','style']:
    self.assertEqual(blocks(a,tag),blocks(b,tag),(p,tag))
   executable=lambda s:[x for x in blocks(s,'script') if 'application/ld+json' not in x]
   self.assertEqual(executable(a),[mechanical(x) for x in executable(b)],p)
   for pattern in [r'<link\b[^>]*rel="canonical"[^>]*>',r'<meta\b[^>]*name="robots"[^>]*>']:
    self.assertEqual(re.findall(pattern,a),re.findall(pattern,b),p)
   # CTA destinations, tracking identifiers and query routing are contracts.
   attrs=lambda s:re.findall(r'\b(?:data-(?:cta|discovery-call)|action|method|name|id)="[^"]*"',s)
   self.assertEqual(attrs(a),attrs(b),p)
   for table in blocks(a,'table'):self.assertIn(table,b,p)
   self.assertEqual(re.findall(r'\$[\d,.]+|\b\d+(?:\.\d+)?%',a),re.findall(r'\$[\d,.]+|\b\d+(?:\.\d+)?%',b),p)
 def test_homepage_exact_narrow_copy_change(self):
  a=before('index.html');b=mechanical(now('index.html'))
  a=a.replace('On a lease he acts for the tenant; on a purchase he acts for the buyer, never the landlord or vendor.','When appointed by a business occupier, Nick represents that business alone. We do not act for the landlord or vendor in the same transaction.')
  self.assertEqual(a,b)
 def test_listings_campaigns_and_nonpublic_html_untouched(self):
  public={unquote(p or 'index')+'.html' for p in re.findall(r'<loc>https://represent.au/([^<]*)</loc>',now('sitemap.xml'))}
  for p in subprocess.check_output(['git','ls-tree','--name-only',BASE],cwd=ROOT,text=True).splitlines():
   if p.endswith('.html') and p not in public:self.assertEqual(before(p),now(p),p)
  for p in ['_headers','_redirects','rc-attribution.v1.js','rc-measurement.v1.js','discovery-booking.v1.js','publication-baseline.json']:
   if (ROOT/p).is_file():self.assertEqual(before(p),now(p),p)
 def test_shared_navigation_has_label_only_change(self):
  for target,source in [('nav.v27.js','nav.v26.js'),('nav.v25-landlord.v1.js','nav.v25.js')]:
   self.assertEqual(before(source),now(source))
   a='\n'.join(x for x in before(source).splitlines() if not x.startswith('//'))
   b='\n'.join(x for x in now(target).replace("['Landlord Leasing',", "['Commercial Leasing',").splitlines() if not x.startswith('//'))
   self.assertEqual(a,b,target)
 def test_crawler_change_is_two_exact_asset_exceptions_only(self):
  b=now('robots.txt')
  for asset in ['nav.v27.js','nav.v25-landlord.v1.js']:
   line='Allow: /'+asset+'$\n';self.assertEqual(b.count(line),1);b=b.replace(line,'')
  self.assertEqual(before('robots.txt'),b)
 def test_faq_json_matches_visible_answer(self):
  for p in MATERIAL:
   s=now(p);visible={}
   for detail in blocks(s,'details'):
    q=re.search(r'<summary\b[^>]*>(.*?)</summary>',detail,re.S)
    if q:visible[plain(q[1])]=plain(re.sub(r'<summary\b.*?</summary>','',detail,flags=re.S))
   for node in nodes(s):
    if node.get('@type')=='FAQPage':
     for q in node['mainEntity']:
      if q['name'] in visible:self.assertEqual(plain(q['acceptedAnswer']['text']),visible[q['name']],(p,q['name']))
 def test_generated_service_payload_and_markdown_article_unchanged(self):
  p='functions/_service-selection/generated.mjs'
  self.assertEqual(re.sub(r'export const SOURCE_SHA256 = "[^"]+";', '',before(p)),re.sub(r'export const SOURCE_SHA256 = "[^"]+";', '',now(p)))
  # Markdown pilot's only changes are source integrity hashes, not article bodies.
  p='functions/_markdown-pilot/generated.mjs'
  self.assertEqual(re.sub(r'"sha256":\s*"[a-f0-9]+"','"source_sha256":"HASH"',before(p)),re.sub(r'"sha256":\s*"[a-f0-9]+"','"source_sha256":"HASH"',now(p)))
if __name__=='__main__':unittest.main()
