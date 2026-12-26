#!/usr/bin/env python3
"""Validate site identity and representative sharing images without network access."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = 'https://represent.au/og-default.v2.jpg'


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.meta, self.canonicals, self.images = {}, [], []
        self.feed(text)
        self.nodes = []
        for raw in re.findall(r'<script\b[^>]*type=[\"\']application/ld\+json[\"\'][^>]*>(.*?)</script>', text, re.S):
            data = json.loads(raw)
            self.nodes.extend(data.get('@graph', [data]) if isinstance(data, dict) else data)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta':
            key = a.get('property', a.get('name', ''))
            self.meta.setdefault(key, []).append(a.get('content', ''))
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonicals.append(a.get('href'))
        if tag == 'img':
            self.images.append(a)

    def value(self, key):
        values = self.meta.get(key, [])
        assert len(values) <= 1, f'duplicate {key}'
        return values[0] if values else None


def dimensions(data):
    if data[:2] == b'\xff\xd8':
        pos = 2
        while pos < len(data):
            assert data[pos] == 255
            while data[pos] == 255:
                pos += 1
            marker = data[pos]
            pos += 1
            size = int.from_bytes(data[pos:pos+2], 'big')
            if marker in (192, 193, 194):
                h, w = struct.unpack('>HH', data[pos+3:pos+7])
                return w, h, 'image/jpeg'
            pos += size
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        kind, chunk = data[12:16], data[20:]
        if kind == b'VP8X':
            return 1 + int.from_bytes(chunk[4:7], 'little'), 1 + int.from_bytes(chunk[7:10], 'little'), 'image/webp'
        if kind == b'VP8 ':
            w, h = struct.unpack('<HH', chunk[6:10])
            return w & 16383, h & 16383, 'image/webp'
        if kind == b'VP8L':
            bits = int.from_bytes(chunk[1:5], 'little')
            return (bits & 16383) + 1, ((bits >> 14) & 16383) + 1, 'image/webp'
    raise AssertionError('unsupported image header')


def main():
    count, errors = 0, []
    home = Page((ROOT / 'index.html').read_text())
    websites = [n for n in home.nodes if n.get('@type') == 'WebSite']
    assert len(websites) == 1, 'homepage must have exactly one WebSite'
    website = websites[0]
    assert website['name'] == 'Represent Commercial'
    assert website['@id'] == 'https://represent.au/#website'
    assert website['url'] == 'https://represent.au/'
    assert website['publisher']['@id'] == 'https://represent.au/#organisation'
    assert home.canonicals == ['https://represent.au/']
    assert home.value('og:site_name') == 'Represent Commercial'
    organisations = [n for n in home.nodes if n.get('@id') == 'https://represent.au/#organisation']
    assert len(organisations) == 1 and organisations[0]['name'] == 'Represent Commercial'
    assert dimensions((ROOT / 'og-default.v2.jpg').read_bytes()) == (1200, 630, 'image/jpeg')
    assert (ROOT / 'og-default.jpg').read_bytes() == (ROOT / 'og-default.v2.jpg').read_bytes()
    for path in sorted(ROOT.glob('*.html')):
        try:
            text = path.read_text()
            page = Page(text)
            image = page.value('og:image')
            if not image:
                continue
            assert len(page.canonicals) == 1, 'one canonical required'
            assert page.value('og:site_name') == 'Represent Commercial'
            assert 'https://represent.au/og-default.jpg' not in text, 'legacy metadata reference'
            assert image.startswith('https://represent.au/'), 'public absolute image URL required'
            assert not urlsplit(image).query, 'unversioned query-string image'
            file = ROOT / unquote(urlsplit(image).path).lstrip('/')
            w, h, mime = dimensions(file.read_bytes())
            assert w >= 600 and h >= 315, 'undersized sharing image'
            twitter = page.value('twitter:image')
            assert twitter in (None, image), 'OG/Twitter image mismatch'
            # The paid business-premises page retains its own approved image implementation.
            if image != 'https://represent.au/assets/buy-business-premises/business-premises-1140.webp':
                assert page.value('og:image:width') == str(w), 'incorrect image width'
                assert page.value('og:image:height') == str(h), 'incorrect image height'
                assert page.value('og:image:type') == mime
                assert page.value('og:image:alt'), 'missing OG image alt'
                if twitter:
                    assert page.value('twitter:image:alt'), 'missing Twitter image alt'
            for node in page.nodes:
                if node.get('@type') == 'Article':
                    assert node.get('image') == image, 'Article/share image mismatch'
                    if image != DEFAULT:
                        matches = [img for img in page.images if img.get('src') == urlsplit(image).path]
                        assert matches and matches[0].get('alt'), 'representative image must be visible HTML with alt'
                        assert all(matches[0].get(k) for k in ('width', 'height'))
            count += 1
        except (AssertionError, ValueError, KeyError, OSError) as exc:
            errors.append(f'{path.name}: {exc}')
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'PASS: homepage site identity; {count} sharing-image pages; image files, dimensions, metadata and Article alignment.')


if __name__ == '__main__':
    main()
