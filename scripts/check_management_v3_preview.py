#!/usr/bin/env python3
"""Bounded V3 source preservation and read-only hosted browser verification."""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

import check_management_owner_preview as qa
import check_management_evidence_preview as evidence

ROOT = Path(__file__).resolve().parents[1]
BASELINE = '4cd7aec9dcca0e5bab7660599fa82209d3178ec2'
ORIGIN = 'https://seo-property-management-v3-s.represent-commercial.pages.dev'
CHANGED = ('commercial-property-management.html',
           'commercial-property-management-fees-reddit.html',
           'why-commercial-property-not-leasing.html', 'about.html')
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440)
PROTECTED = ('/', '/tenant-representation', '/buyers-agency-owner-occupiers',
             '/commercial-lease-negotiation-brisbane', '/lease-vs-buy',
             '/business-premises', '/contact', '/book-a-call',
             '/commercial-property-performance-review')
SCRIPT = re.compile(r'<script\b([^>]*)>([\s\S]*?)</script>', re.I)

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True)

def plain(value):
    return ' '.join(html.unescape(re.sub('<[^>]*>', '', value)).split())

def main_html(source):
    return re.search(r'<main\b[^>]*>[\s\S]*?</main>', source).group()

def structured(source):
    return [json.loads(m[2]) for m in SCRIPT.finditer(source)
            if 'application/ld+json' in m[1]]

def nodes(source):
    return [node for data in structured(source) for node in data.get('@graph', [data])]

def faq_pairs(source):
    pairs = []
    for block in re.findall(r'<details class="so-acc">([\s\S]*?)</details>', main_html(source)):
        q = re.search(r'<h3>([\s\S]*?)</h3>', block)
        a = re.search(r'</summary><p>([\s\S]*?)</p>', block)
        if q and a:
            pairs.append((plain(q[1]), plain(a[1])))
    return pairs

def verify_graph(source):
    defs = nodes(source)
    ids = [n['@id'] for n in defs if '@id' in n]
    assert len(ids) == len(set(ids)), 'duplicate schema entity IDs'
    by_type = {n.get('@type'): n for n in defs if isinstance(n.get('@type'), str)}
    page = by_type['WebPage']; service = by_type['Service']; faq = by_type['FAQPage']
    base = 'https://represent.au/commercial-property-management'
    assert page['@id'] == base+'#webpage' and page['url'] == base
    assert page['mainEntity'] == {'@id': base+'#service'}
    assert page['isPartOf'] == {'@id': 'https://represent.au/#website'}
    assert page['hasPart'] == {'@id': base+'#faq'}
    assert service['@id'] == base+'#service' and service['url'] == base
    assert service['provider'] == {'@id': 'https://represent.au/#organisation'}
    assert service['mainEntityOfPage'] == {'@id': base+'#webpage'}
    assert faq['@id'] == base+'#faq' and faq['isPartOf'] == {'@id': page['@id']}
    assert faq_pairs(source) == [(q['name'], q['acceptedAnswer']['text']) for q in faq['mainEntity']], 'FAQ text/schema divergence'
    assert len(faq['mainEntity']) == 6
    for kind in ('WebPage', 'Service', 'FAQPage', 'Person', 'RealEstateAgent', 'WebSite'):
        assert sum(n.get('@type') == kind for n in defs) == 1, kind
    return {'identities': ids, 'faq_pairs': 6, 'parity': True}

def verify_source():
    changed = set(git('diff', '--name-only', BASELINE).splitlines())
    extras = changed - set(CHANGED)
    assert all(n.startswith('releases/property-management-v3/') or n in (
        'scripts/check_management_v3_preview.py', '.github/workflows/management-v3-preview-qa.yml')
        for n in extras), 'unapproved file change: '+repr(extras)
    result = {'baseline': BASELINE, 'head': git('rev-parse', 'HEAD').strip(), 'files': {}}
    for name in CHANGED:
        old = git('show', BASELINE+':'+name); new = (ROOT/name).read_text()
        protected = {
            'forms': r'<form\b[\s\S]*?</form>',
            'styles': r'<style\b[\s\S]*?</style>',
            'header': r'<header\b[\s\S]*?</header>',
            'footer': r'<footer\b[\s\S]*?</footer>',
            'metadata': r'<title>[\s\S]*?</title>|<meta\b[^>]*>|<link\b[^>]*>',
        }
        for label, pattern in protected.items():
            assert re.findall(pattern, old) == re.findall(pattern, new), name+' '+label+' changed'
        executable = lambda s: [m.group() for m in SCRIPT.finditer(s) if 'application/ld+json' not in m[1]]
        assert executable(old) == executable(new), name+' executable scripts changed'
        hero = lambda s: re.search(r'<section\b[\s\S]*?</section>', main_html(s)).group()
        assert hero(old) == hero(new), name+' hero changed'
        old_ids = re.findall(r'\bid="([^"]+)"', old)
        new_ids = re.findall(r'\bid="([^"]+)"', new)
        assert set(old_ids).issubset(new_ids), name+' existing anchor removed'
        assert len(new_ids) == len(set(new_ids)), name+' duplicate IDs'
        result['files'][name] = {'sha256': hashlib.sha256(new.encode()).hexdigest(),
            'protected_markup_unchanged': True, 'existing_anchors_retained': True}
    old = git('show', BASELINE+':commercial-property-management.html')
    current = (ROOT/'commercial-property-management.html').read_text()
    result['graph'] = verify_graph(current)
    for identifier in ('example-owner-report', 'management-owner-side-experience'):
        pattern = r'<section\b[^>]*id="'+identifier+r'"[\s\S]*?</section>'
        expected = re.search(pattern, old).group()
        actual = re.search(pattern, current).group()
        if identifier == 'management-owner-side-experience':
            # Nick requested thumbnails from the same already-published projects.
            tags = re.findall(r'<img class="pm-case-thumb"[^>]* />', actual)
            approved = (('stafford-property-web-500.webp', '334'),
                        ('west-end-property-500.webp', '281'),
                        ('spring-hill-property-500.webp', '375'))
            assert len(tags) == 3, 'three project thumbnails required'
            case_source = (ROOT/'case-studies.html').read_text()
            for tag, (file, height) in zip(tags, approved):
                attrs = dict(re.findall(r'([-\w]+)="([^"]*)"', tag))
                assert set(attrs) == {'class', 'src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding', 'style'}
                assert attrs['src'] == '/assets/'+file and 'assets/'+file in case_source
                assert attrs['width'] == '500' and attrs['height'] == height
                assert attrs['sizes'] == '160px' and attrs['alt']
                assert attrs['loading'] == 'lazy' and attrs['decoding'] == 'async'
                assert attrs['style'] == 'display:block;width:160px;max-width:100%;height:100px;object-fit:contain;object-position:left center;margin-bottom:16px'
                for resource in attrs['srcset'].split(','):
                    path = resource.strip().split()[0].lstrip('/')
                    assert path in case_source and (ROOT/path).is_file(), 'unapproved project image'
            actual = re.sub(r'^[ \t]*<img class="pm-case-thumb"[^>]* />\n', '', actual, flags=re.M)
        assert expected == actual, identifier+' content or unapproved markup altered'
    old_core = [x for x in structured(old) if '@graph' in x]
    new_core = [x for x in structured(current) if '@graph' in x]
    assert old_core == new_core, 'existing organisation/person/website graph changed'
    fees = (ROOT/'commercial-property-management-fees-reddit.html').read_text()
    prior = git('show', BASELINE+':commercial-property-management-fees-reddit.html')
    table = lambda s: re.search(r'<table class="ar-cmp"[\s\S]*?</table>', s).group()
    cells = lambda s: [plain(v) for v in re.findall(r'<t[dh]\b[^>]*>([\s\S]*?)</t[dh]>', table(s))]
    assert cells(fees) == cells(prior), 'fee example values changed'
    assert fees.index('id="compare"') < fees.index('id="forums"')
    assert '<h3 id="fee-comparison-title">Illustrative comparison</h3>' in fees
    assert 'aria-labelledby="fee-comparison-title"' in table(fees)
    assert 'aria-describedby="fee-comparison-assumptions"' in table(fees)
    assert '<li><a href="#compare">Comparing proposals</a></li>' in fees
    assert Decimal('150000')*Decimal('.044') == 6600
    assert Decimal('150000')*Decimal('.033')+1100+880+55*12 == 7590
    assert 1000+12000+2000-14300 == 700
    result['arithmetic'] = {'fees': [6600, 7590], 'difference': 990, 'closing_arrears': 700}
    assert '<a href="/commercial-property-management">' in main_html((ROOT/'why-commercial-property-not-leasing.html').read_text())
    about = (ROOT/'about.html').read_text().split('<h3>Property ownership and management</h3>', 1)[1].split('</ul></div>', 1)[0]
    assert '<a href="/commercial-property-management">' in about
    return result

def wait_for_preview(origin):
    host = urlsplit(origin).hostname or ''
    assert host.endswith('.represent-commercial.pages.dev'), 'preview hostname required'
    deadline = time.monotonic()+180
    while True:
        try:
            for name in CHANGED:
                request = Request(origin+'/'+name[:-5], headers={'User-Agent': 'Represent-Commercial-V3-Preview-QA/1.0'})
                with urlopen(request, timeout=15) as r:
                    source = r.read().decode()
                    assert r.status == 200 and 'noindex' in r.headers.get('X-Robots-Tag', '').lower()
                assert main_html(source) == main_html((ROOT/name).read_text()), name+' preview stale'
                assert structured(source) == structured((ROOT/name).read_text()), name+' schema differs'
            return {'main_and_jsonld_match_checkout': True, 'preview_noindex': True}
        except Exception:
            if time.monotonic() >= deadline:
                raise
            time.sleep(5)

def focus_shots(browser, output, path, width):
    selectors = {
        '/commercial-property-management': ('#management-service-fit-title', '#management-property-types', '#management-appointment', '#example-owner-report', '#management-owner-side-experience', '#management-owner-side-experience .service-fit-grid'),
        '/commercial-property-management-fees-reddit': ('#compare', '#fee-comparison-title', '#forums'),
        '/why-commercial-property-not-leasing': ('#reset', '#reset p:last-child'),
        '/about': ('#articles', '#articles .ab-grp:last-child'),
    }
    for selector in selectors.get(path, ()):
        browser.js("document.querySelector(arguments[0]).scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-96)", selector)
        qa.settled(browser)
        name = re.sub(r'[^a-zA-Z0-9_-]', '-', selector.lstrip('#'))
        qa.shot(browser, output, path.strip('/')+'-'+name+'-'+str(width))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default=ORIGIN)
    parser.add_argument('--source-only', action='store_true')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(); args.output.mkdir(parents=True, exist_ok=True)
    report = {'started_at_utc': datetime.now(timezone.utc).isoformat(), 'preview': args.host,
              'pages': [], 'evidence': [], 'errors': [], 'source': verify_source()}
    browser = None
    try:
        if not args.source_only:
            report['readiness'] = wait_for_preview(args.host)
            qa.PREVIEW = args.host
            # Preserve the host's existing SDK instrumentation; all website writes remain guarded.
            guard = qa.GUARD.replace("const oldFetch=window.fetch;", """const platformRequest=input=>{try{const u=new URL(typeof input==='string'?input:input.url,location.href);return u.origin==='https://bzr.openai.com'&&u.pathname==='/v1/sdk/events'}catch{return false}};
 const oldFetch=window.fetch;""")
            guard = guard.replace("if(!['GET','HEAD','OPTIONS'].includes(method)){", "if(!['GET','HEAD','OPTIONS'].includes(method)&&!platformRequest(input)){")
            browser = qa.HostedBrowser()
            browser.cdp('Network.setBlockedURLs', {'urls': qa.BLOCKED})
            browser.cdp('Page.addScriptToEvaluateOnNewDocument', {'source': guard})
            for origin, widths, baseline in (('https://represent.au', (375, 1440), True), (args.host, WIDTHS, False)):
                for name in CHANGED:
                    path = '/'+name[:-5]
                    for width in widths:
                        try:
                            report['pages'].append(qa.check_page(browser, origin, path, width, args.output, baseline))
                            if not baseline and width in (375, 1440):
                                focus_shots(browser, args.output, path, width)
                            if not baseline and path == '/commercial-property-management':
                                surfaces = browser.js("return Array.from(document.querySelectorAll('main > section.service-surface--white, main > section.service-surface--tint')).map(s=>({id:s.id||s.dataset.screenLabel,colour:getComputedStyle(s).backgroundColor}))")
                                assert len(surfaces) == 7, 'management light-section inventory changed'
                                assert all(a['colour'] != b['colour'] for a, b in zip(surfaces, surfaces[1:])), 'adjacent management sections lack colour separation'
                                report['pages'][-1]['section_surfaces'] = surfaces
                                browser.js("document.querySelector('#management-owner-side-experience .service-fit-grid').scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-96)")
                                qa.settled(browser)
                                thumbs = browser.js("return Array.from(document.querySelectorAll('#management-owner-side-experience .pm-case-thumb')).map(i=>({src:i.currentSrc,alt:i.alt,loaded:i.complete&&i.naturalWidth>0,width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height,fit:getComputedStyle(i).objectFit,lazy:i.loading}))")
                                assert len(thumbs) == 3 and all(t['loaded'] and t['alt'] and t['width'] <= 160.5 and t['height'] <= 100.5 and t['fit'] == 'contain' and t['lazy'] == 'lazy' for t in thumbs), 'thumbnail loading, sizing or full-image preservation failed'
                                report['pages'][-1]['case_thumbnails'] = thumbs
                                report['evidence'].append(evidence.check_evidence(browser, width, args.output))
                        except Exception as exc:
                            report['errors'].append({'path': path, 'width': width, 'baseline': baseline, 'error': str(exc)})
            for path in PROTECTED:
                for width in (375, 390, 768, 1440):
                    try:
                        report['pages'].append(qa.check_page(browser, args.host, path, width, args.output))
                    except Exception as exc:
                        report['errors'].append({'path': path, 'width': width, 'error': str(exc)})
            report['journeys'] = qa.journeys(browser)
            assert all(j['passed'] for j in report['journeys']), 'owner CTA routes changed'
            report['calendar'] = qa.calendar(browser, args.output)
    except Exception as exc:
        report['errors'].append(str(exc))
    finally:
        if browser:
            browser.close()
        report['failures'] = len(report['errors'])+sum(bool(p['errors']) for p in report['pages'])+sum(bool(p['errors']) for p in report['evidence'])+bool(report.get('calendar', {}).get('errors'))
        report['completed_at_utc'] = datetime.now(timezone.utc).isoformat()
        (args.output/'report.json').write_text(json.dumps(report, indent=2)+'\n')
        print(json.dumps({'pages': len(report['pages']), 'evidence': len(report['evidence']), 'failures': report['failures'], 'errors': report['errors']}), flush=True)
    return int(report['failures'] > 0)

if __name__ == '__main__':
    raise SystemExit(main())
