"""Compare local public-page browser evidence; no network or website writes."""
import json
import os
from pathlib import Path
import re
import statistics
import sys
from urllib.parse import unquote, urlsplit

CHANGED = (
    'tenant-representation', 'commercial-lease-negotiation-brisbane',
    'commercial-buyer-advisory', 'commercial-property-management',
    'commercial-property-leasing', 'commercial-asset-management', 'buyers-agency',
)


def without_hero_sources(source):
    matches = list(re.finditer(r'<picture>\s*<source\b[^>]*>\s*<source\b[^>]*>\s*<img\b[^>]*fetchpriority="high"[^>]*>\s*</picture>', source))
    assert len(matches) == 1, 'Expected one existing two-source hero picture'
    block = matches[0]
    masked = re.sub(r'<source\b[^>]*>', '[HERO SOURCE]', block[0])
    return source[:block.start()] + masked + source[block.end():]


def image_bytes(root, image):
    return (root / unquote(urlsplit(image['currentSrc']).path).lstrip('/')).stat().st_size


def cls(sample):
    # Session-window CLS, excluding recent-input shifts, matching the observer.
    maximum = total = 0
    start = previous = None
    for shift in sample['metrics']['shifts']:
        time = shift['time']
        if start is None or time - previous >= 1000 or time - start >= 5000:
            start = time
            total = 0
        total += shift['value']
        maximum = max(maximum, total)
        previous = time
    return maximum


def main():
    baseline, candidate = map(Path, sys.argv[1:3])
    out = Path(os.environ['RC_MOBILE_QA_OUTPUT_DIR'])
    before = json.loads((out / 'before/report.json').read_text())
    after = json.loads((out / 'after/report.json').read_text())
    for slug in CHANGED:
        name = slug + '.html'
        assert without_hero_sources((baseline / name).read_text()) == without_hero_sources((candidate / name).read_text()), name
    for name in ('robots.txt', 'sitemap.xml', 'llms.txt', 'GUIDE-AUTHORING.md',
                 'scripts/publication-baseline.json', 'discovery-booking.v1.js',
                 'rc-attribution.v1.js', 'rc-measurement.v1.js', 'book-a-call.html',
                 'service-presentation.v5.css', 'assets/routing/boot.js'):
        assert (baseline / name).read_bytes() == (candidate / name).read_bytes(), name
    assert not before['writes'] and not after['writes']
    assert len(before['layouts']) == len(after['layouts']) == 60
    a = {(r['path'], r['width']): r for r in before['layouts']}
    b = {(r['path'], r['width']): r for r in after['layouts']}
    savings = []
    for key, old in a.items():
        new = b[key]
        assert old['forms'] == new['forms'], ('form parity', key)
        assert old['bookingLinks'] == new['bookingLinks'], ('booking geometry/tracking parity', key)
        assert new['documentWidth'] <= max(new['width'] + 1, old['documentWidth']), ('new overflow', key)
        assert new['brokenImages'] == old['brokenImages'] == [], ('broken image', key)
        assert new['unnamedControls'] == old['unnamedControls'], ('control naming parity', key)
        assert old['h1'] == new['h1'] and new['h1Count'] == 1, key
        if old['heroImage']:
            for field in ('x', 'y', 'width', 'height', 'bottom', 'loading', 'priority'):
                assert old['heroImage'][field] == new['heroImage'][field], ('hero geometry', key, field)
        if key[0].lstrip('/') in CHANGED:
            original = image_bytes(baseline, old['heroImage'])
            updated = image_bytes(candidate, new['heroImage'])
            assert updated <= original, ('image transfer regression', key, original, updated)
            savings.append({'path': key[0], 'width': key[1], 'before_bytes': original,
                            'after_bytes': updated, 'saved_bytes': original-updated,
                            'saved_percent': round((original-updated)/original*100, 1),
                            'before_image': old['heroImage']['currentSrc'],
                            'after_image': new['heroImage']['currentSrc']})
    assert any(r['saved_bytes'] > 0 for r in savings)
    for old, new in zip(before['density'], after['density']):
        assert (old['path'], old['width'], old['dpr']) == (new['path'], new['width'], new['dpr'])
        assert image_bytes(candidate, new['heroImage']) <= image_bytes(baseline, old['heroImage'])
    assert after['exceptions'] == before['exceptions'], 'New JavaScript exception'
    timings = []
    for target in ('/tenant-representation', '/commercial-property-management'):
        pair = []
        for report in (before, after):
            samples = [r for r in report['performance'] if r['path'] == target]
            pair.append({'median_lcp_ms': round(statistics.median(r['metrics']['lcp']['time'] for r in samples), 1),
                         'median_cls': round(statistics.median(cls(r) for r in samples), 4),
                         'samples': len(samples)})
        timings.append({'path': target, 'before': pair[0], 'after': pair[1]})
    result = {'baseline': before['baseline'], 'source_preservation': True,
              'layouts_per_phase': len(a), 'dpr_checks_per_phase': len(after['density']),
              'savings': savings, 'cold_mobile_lab': timings,
              'interactions': after['interactions'], 'writes': 0,
              'existing_overflow': before['summary']['overflow'],
              'existing_unnamed_controls': before['summary']['unnamedControls'],
              'existing_exceptions': before['exceptions'],
              'note': 'DPR 1 layout checks; DPR 2/3 for two mobile services. Three cold-cache samples per selected page, 4x CPU, 150ms latency, 1.6Mbps download. Isolated loopback HTML is uncompressed; timings exclude real CDN/server latency and third-party integrations. No field INP, Lighthouse score or conversion uplift claimed.'}
    (out / 'comparison.json').write_text(json.dumps(result, indent=2) + '\n')
    print('MOBILE_SERVICE_COMPARISON ' + json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
