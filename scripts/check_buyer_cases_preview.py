#!/usr/bin/env python3
"""Bounded buyer-case and management-thumbnail QA; never submits or books."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
import sys
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

sys.dont_write_bytecode = True

import check_management_owner_preview as qa
import check_management_v3_preview as management

ROOT = Path(__file__).resolve().parents[1]
CLOUDFLARE_HTML = runpy.run_path(str(ROOT/'scripts/check-publication.py'))['cloudflare_html']
BASELINE = '2b8cae3058c229fd813be9d95f86da3048c635cf'
BUYER = '/buyers-agency-owner-occupiers'
PM = '/commercial-property-management'
PREVIEW = 'https://fix-case-study-project-labels.represent-commercial.pages.dev'
PRODUCTION = 'https://represent.au'
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440)
PROTECTED = ('/', '/tenant-representation', '/commercial-lease-negotiation-brisbane',
             '/business-premises', '/lease-vs-buy', '/contact', '/book-a-call', '/case-studies')
REMOVED = '<p class="rc-adv-close">The appointment starts from your current stage. Legal, financial, tax, valuation and technical advice remains with your separately appointed specialists.</p>'
OLD_STYLE = 'display:block;width:160px;max-width:100%;height:100px;object-fit:contain;object-position:left center;margin-bottom:16px'
NEW_STYLE = 'display:block;width:160px;max-width:100%;height:100px;object-fit:cover;object-position:right bottom;border-radius:8px;margin-bottom:16px'
OLD_LINKS = '<p class="pr-p" style="margin-top:20px">Read about <a href="/changing-commercial-property-managers-brisbane">changing commercial property managers in Brisbane</a>. <a href="/commercial-property-leasing">Commercial leasing</a> can be scoped separately where required.</p>'
NEW_LINKS = '<p class="pr-p" style="margin-top:20px;margin-bottom:8px">Read about <a href="/changing-commercial-property-managers-brisbane">changing commercial property managers in Brisbane</a>.</p>\n      <p class="pr-p"><a href="/commercial-property-leasing">Commercial leasing</a> can be scoped separately where required.</p>'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def old(name):
    return git('show', BASELINE+':'+name).decode()


def source_checks():
    allowed = {'buyers-agency-owner-occupiers.html', 'commercial-property-management.html',
               'sitemap.xml', 'scripts/check_buyer_cases_preview.py',
               '.github/workflows/buyer-cases-qa.yml', 'releases/buyer-case-studies/README.md'}
    changed = set(git('diff', '--name-only', BASELINE).decode().splitlines())
    changed.update(git('ls-files', '--others', '--exclude-standard').decode().splitlines())
    assert changed <= allowed, 'unapproved files: '+repr(changed-allowed)
    buyer = (ROOT/'buyers-agency-owner-occupiers.html').read_text()
    block = re.search(r'      <section id="buyer-case-studies"[\s\S]*?</section>\n', buyer).group()
    assert buyer.replace(block, '') == old('buyers-agency-owner-occupiers.html').replace(REMOVED, '')
    assert 'not Represent Commercial buyer’s agency client outcomes' in block
    assert REMOVED not in buyer
    assert '$' not in block and not re.search(r'\bon\w+=', block), 'unapproved result/handler'
    pm = (ROOT/'commercial-property-management.html').read_text()
    expected = old('commercial-property-management.html').replace(OLD_LINKS, NEW_LINKS).replace(OLD_STYLE, NEW_STYLE).replace('Prior owner-side role', 'Owner-side project personally led by Nick')
    assert pm == expected, 'unapproved management change'
    assert pm.count('$250 plus GST per property per month') == 3
    management.verify_graph(pm)
    images = []
    case_source = (ROOT/'case-studies.html').read_text()
    for name in ('buyers-agency-owner-occupiers.html', 'commercial-property-management.html'):
        before = old(name); after = (ROOT/name).read_text()
        for pattern in (r'<form\b[\s\S]*?</form>', r'<script\b[\s\S]*?</script>',
                        r'<style\b[\s\S]*?</style>', r'<header\b[\s\S]*?</header>',
                        r'<footer\b[\s\S]*?</footer>', r'<title>[\s\S]*?</title>|<meta\b[^>]*>|<link\b[^>]*>'):
            assert re.findall(pattern, before) == re.findall(pattern, after), name+' protected content changed'
        ids = re.findall(r'\bid="([^"]+)"', after)
        assert len(ids) == len(set(ids)) and set(re.findall(r'\bid="([^"]+)"', before)) <= set(ids)
        cls = 'buyer-case-thumb' if name.startswith('buyers-') else 'pm-case-thumb'
        tags = re.findall(r'<img class="'+cls+r'"[^>]* />', after)
        assert len(tags) == 3
        for tag, file, height in zip(tags, ('stafford-property-web-500.webp', 'west-end-property-500.webp', 'spring-hill-property-500.webp'), ('334', '281', '375')):
            attrs = dict(re.findall(r'([-\w]+)="([^"]*)"', tag))
            assert attrs['src'] == '/assets/'+file and attrs['width'] == '500' and attrs['height'] == height
            assert attrs['alt'] and attrs['loading'] == 'lazy' and attrs['decoding'] == 'async'
            assert attrs['sizes'] == '160px' and attrs['style'] == NEW_STYLE
            for entry in attrs['srcset'].split(','):
                path = entry.strip().split()[0].lstrip('/')
                raw = (ROOT/path).read_bytes()
                assert path in case_source and raw == git('show', BASELINE+':'+path)
                images.append({'path': path, 'sha256': hashlib.sha256(raw).hexdigest()})
    sitemap = old('sitemap.xml')
    expected = re.sub(r'(<loc>https://represent\.au/buyers-agency-owner-occupiers</loc>\s*<lastmod>)[^<]+',
                      r'\g<1>2026-12-30', sitemap, count=1)
    assert (ROOT/'sitemap.xml').read_text() == expected
    return {'baseline': BASELINE, 'head': git('rev-parse', 'HEAD').decode().strip(),
            'only_approved_changes': True, 'forms_scripts_schema_metadata_preserved': True,
            'management_minimum_preserved': 250, 'existing_images': images}


def ready(host, production):
    if production:
        assert host == PRODUCTION
    else:
        assert (urlsplit(host).hostname or '').endswith('.represent-commercial.pages.dev')
    deadline = time.monotonic()+180
    while True:
        try:
            for path in (BUYER, PM):
                with urlopen(Request(host+path, headers={'User-Agent': 'Represent-Commercial-Release-QA/1.0'}), timeout=15) as r:
                    text = r.read().decode()
                    assert r.status == 200
                    assert ('noindex' in r.headers.get('X-Robots-Tag', '').lower()) != production
                local = (ROOT/(path[1:]+'.html')).read_text()
                assert management.main_html(CLOUDFLARE_HTML(text)) == management.main_html(local)
                assert management.structured(text) == management.structured(local)
            return {'served_main_and_schema_match_checkout': True, 'production': production}
        except Exception:
            if time.monotonic() >= deadline:
                raise
            time.sleep(5)


def cards(browser, selector, rounded=True):
    browser.js("document.querySelector(arguments[0]).scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-96)", selector)
    qa.settled(browser)
    result = browser.js("""
      return Array.from(document.querySelectorAll(arguments[0]+' img')).map(i=>({
        src:i.currentSrc,alt:i.alt,loaded:i.complete&&i.naturalWidth>0,
        width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height,
        fit:getComputedStyle(i).objectFit,radius:getComputedStyle(i).borderRadius,
        position:getComputedStyle(i).objectPosition,lazy:i.loading}));
    """, selector)
    assert len(result) == 3
    assert all(i['loaded'] and i['alt'] and abs(i['width']-160)<.5 and abs(i['height']-100)<.5 and i['lazy']=='lazy' for i in result)
    if rounded:
        assert all(i['fit']=='cover' and i['radius']=='8px' and i['position']=='100% 100%' for i in result)
    else:
        assert all(i['fit']=='contain' for i in result)
    return result


def focus(browser, output, selector, name):
    browser.js("document.querySelector(arguments[0]).scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-96)", selector)
    qa.settled(browser)
    qa.shot(browser, output, name)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--host', default=PREVIEW)
    p.add_argument('--production', action='store_true')
    p.add_argument('--source-only', action='store_true')
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args(); args.output.mkdir(parents=True, exist_ok=True)
    report = {'source': source_checks(), 'phase': 'production' if args.production else 'preview',
              'host': args.host, 'started_at_utc': datetime.now(timezone.utc).isoformat(),
              'pages': [], 'cases': [], 'management': [], 'errors': []}
    browser = None
    try:
        if not args.source_only:
            report['readiness'] = ready(args.host, args.production)
            qa.PREVIEW = args.host
            guard = qa.GUARD.replace('const oldFetch=window.fetch;', """const platformRequest=input=>{try{const u=new URL(typeof input==='string'?input:input.url,location.href);return u.origin==='https://bzr.openai.com'&&u.pathname==='/v1/sdk/events'}catch{return false}};
 const oldFetch=window.fetch;""")
            guard = guard.replace("if(!['GET','HEAD','OPTIONS'].includes(method)){", "if(!['GET','HEAD','OPTIONS'].includes(method)&&!platformRequest(input)){")
            browser = qa.HostedBrowser()
            browser.cdp('Network.setBlockedURLs', {'urls': qa.BLOCKED})
            browser.cdp('Page.addScriptToEvaluateOnNewDocument', {'source': guard})
            if not args.production:
                for width in (375, 1440):
                    report['pages'].append(qa.check_page(browser, PRODUCTION, BUYER, width, args.output, True))
            for width in WIDTHS:
                report['pages'].append(qa.check_page(browser, args.host, BUYER, width, args.output))
                photos = cards(browser, '#buyer-case-studies .service-fit-grid')
                data = browser.js("return {text:document.querySelector('#buyer-case-studies').innerText,links:Array.from(document.querySelectorAll('#buyer-case-studies a')).map(a=>a.getAttribute('href')),roles:Array.from(document.querySelectorAll('.buyer-case-role')).map(p=>p.innerText)}")
                assert 'not Represent Commercial buyer’s agency client outcomes' in data['text']
                assert data['links'] == ['/case-studies#stafford', '/case-studies#west-end', '/case-studies#spring-hill']
                assert data['roles'] == ['Owner-side project personally led by Nick'] * 3
                report['cases'].append({'width': width, 'photos': photos, 'labels_and_links': data})
                if width in (375, 1440):
                    focus(browser, args.output, '#buyer-case-studies', 'buyer-case-context-'+str(width))
                    focus(browser, args.output, '#buyer-case-studies .service-fit-grid', 'buyer-case-thumbnails-'+str(width))
                    focus(browser, args.output, '#buyer-acquisition-process', 'buyer-process-'+str(width))
            for path in PROTECTED:
                for width in (375, 390, 768, 1440):
                    report['pages'].append(qa.check_page(browser, args.host, path, width, args.output))
            pm_targets = [(PRODUCTION, not args.production)]
            if not args.production:
                pm_targets.append((args.host, False))
            for host, baseline in pm_targets:
                for width in (375, 1440):
                    report['pages'].append(qa.check_page(browser, host, PM, width, args.output, baseline))
                    photos = cards(browser, '#management-owner-side-experience .service-fit-grid')
                    assert browser.js("return document.querySelector('#management-appointment').innerText.replace(/\\s+/g,' ').includes('$250 plus GST per property per month')")
                    assert not browser.js("return document.querySelector('main').innerText.includes('Grade · Manage · Improve · Report')")
                    if not baseline:
                        assert browser.js("return Array.from(document.querySelectorAll('#management-owner-side-experience .pm-role')).map(p=>p.innerText)") == ['Owner-side project personally led by Nick'] * 3
                        assert browser.js("""const p=document.querySelector('#management-service-fit a[href="/changing-commercial-property-managers-brisbane"]').closest('p');return !!p.nextElementSibling?.querySelector('a[href="/commercial-property-leasing"]');""")
                    report['management'].append({'host': host, 'width': width, 'baseline': baseline, 'photos': photos, 'minimum': 250})
                    if not baseline:
                        focus(browser, args.output, '#management-owner-side-experience .service-fit-grid', 'management-thumbnails-'+str(width))
                        focus(browser, args.output, '#management-service-fit', 'management-resource-lines-'+str(width))
            report['journeys'] = []
            for selector, expected in (('#buyer-acquisition-options a.btn', '#enquiry'), ('main a[data-discovery-call]', '/book-a-call')):
                browser.navigate(args.host+BUYER)
                browser.js("document.querySelector(arguments[0]).scrollIntoView({block:'center',behavior:'instant'})", selector)
                qa.settled(browser)
                element = browser.element(selector); browser.key(element, qa.ENTER); qa.settled(browser)
                actual = browser.js('return location.hash||location.pathname')
                assert actual == expected
                report['journeys'].append({'selector': selector, 'destination': actual, 'passed': True})
            report['calendar'] = qa.calendar(browser, args.output)
    except Exception as exc:
        report['errors'].append(str(exc))
    finally:
        if browser:
            browser.close()
        report['failures'] = len(report['errors'])+sum(bool(v['errors']) for v in report['pages'])+bool(report.get('calendar', {}).get('errors'))
        report['completed_at_utc'] = datetime.now(timezone.utc).isoformat()
        (args.output/'report.json').write_text(json.dumps(report, indent=2)+'\n')
        print(json.dumps({'pages': len(report['pages']), 'cases': len(report['cases']), 'management': len(report['management']), 'failures': report['failures'], 'errors': report['errors']}), flush=True)
    return int(report['failures']>0)


if __name__ == '__main__':
    raise SystemExit(main())
