"""Deterministic reader-facing guide date and full-reading-time metadata.

No network, no writes. The estimate describes the article, including expanded
FAQs, not measured attention. Publication-date provenance remains an editorial
release check; an automated test cannot establish historical truth.
"""
import json
import re
from datetime import date, datetime
from html import unescape
from html.parser import HTMLParser
from math import ceil
from zoneinfo import ZoneInfo

WORDS_PER_MINUTE = 200
_VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
_EXCLUDED_TAGS = {'script','style','nav','form','button','svg','noscript','figure'}
_EXCLUDED_CLASSES = {'ar-by','expiry-author','fees-author','guide-reading-meta','guide-guidance-meta','guide-enquiry-invite','guide-discovery-invite','guide-owner-review-invite','guide-owner-hero-cta','ar-cta','ar-invite','ar-toc','ar-sidebar','svc-h1','dq-tag','guide-cta','sr-only','visually-hidden'}
_EXCLUDED_IDS = {'related-guides','guide-enquiry','guide-form','related-guides-heading'}
_BREAKS = {'h1','h2','h3','h4','h5','h6','p','li','th','td','section','div','br','dt','dd','blockquote','summary'}
_MONTHS = ('January','February','March','April','May','June','July','August','September','October','November','December')

class _ArticleWords(HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.parts = []
        self.feed(page)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        css = set(a.get('class','').split())
        parent = self.stack[-1][1] if self.stack else False
        skip = (parent or tag in _EXCLUDED_TAGS or bool(css & _EXCLUDED_CLASSES)
                or a.get('id') in _EXCLUDED_IDS or 'hidden' in a
                or 'display:none' in a.get('style','').replace(' ','').lower())
        if tag not in _VOID:
            self.stack.append((tag,skip))
        if not skip and tag in _BREAKS:
            self.parts.append(' ')

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in _VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0] == tag:
                skip = self.stack[i][1]
                del self.stack[i:]
                if not skip and tag in _BREAKS:
                    self.parts.append(' ')
                break

    def handle_data(self, data):
        if not self.stack or not self.stack[-1][1]:
            self.parts.append(data)


def count_words(page):
    """Count opening, direct answer and article (incl. FAQ); exclude chrome."""
    fragment = re.search(r'<main\b.*?</article>', page, re.I|re.S)
    if not fragment:
        raise ValueError('Guide requires the standard main and article content')
    parsed = _ArticleWords(fragment[0])
    words = re.findall(r"[^\W_]+(?:[’'\-][^\W_]+)*", ''.join(parsed.parts), re.UNICODE)
    if not words:
        raise ValueError('Guide has no countable article content')
    return len(words)


def minutes(words):
    if type(words) is not int or words < 1:
        raise ValueError('wordCount must be a positive integer')
    return ceil(words/WORDS_PER_MINUTE)


def format_date(value):
    d = date.fromisoformat(value)
    return f'{d.day} {_MONTHS[d.month-1]} {d.year}'


def dates(article, today=None):
    today = today or datetime.now(ZoneInfo('Australia/Brisbane')).date()
    values = []
    for key in ('datePublished','dateModified'):
        raw = article.get(key)
        if not isinstance(raw,str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',raw):
            raise ValueError(f'{key} must be a genuine ISO calendar date')
        try:
            value = date.fromisoformat(raw)
        except ValueError as error:
            raise ValueError(f'{key} is not a valid calendar date') from error
        if value > today:
            raise ValueError(f'{key} must not be in the future')
        values.append(value)
    if values[1] < values[0]:
        raise ValueError('dateModified precedes datePublished')
    return values


def byline_markup(article, words):
    published, modified = dates(article)
    label = 'Published' if published == modified else 'Last updated'
    value = (published if published == modified else modified).isoformat()
    return (f'<span class="guide-reading-meta">{label} <time datetime="{value}">'
            f'{format_date(value)}</time> · {minutes(words)} min read</span>')


def article_node(page):
    nodes = []
    for raw in re.findall(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',page,re.I|re.S):
        obj=json.loads(raw)
        nodes.extend(obj.get('@graph',[obj]) if isinstance(obj,dict) else obj)
    articles=[n for n in nodes if isinstance(n,dict) and n.get('@type') in ('Article','BlogPosting','NewsArticle')]
    if len(articles)!=1:
        raise ValueError('Guide requires exactly one Article node')
    return articles[0]


def validate(page, *, today=None):
    """Assert one initial-HTML byline, current word count and exact schema parity."""
    article = article_node(page)
    published, modified = dates(article,today)
    count = count_words(page)
    if type(article.get('wordCount')) is not int or article['wordCount'] != count:
        raise ValueError(f'Article wordCount must be {count}')
    expected_minutes = minutes(count)
    if article.get('timeRequired') != f'PT{expected_minutes}M':
        raise ValueError(f'Article timeRequired must be PT{expected_minutes}M')
    header = re.search(r'<main\b.*?</section>',page,re.I|re.S)
    if not header:
        raise ValueError('Guide requires an article header')
    # The existing shared author block is simple: image/picture plus span.
    block = re.search(r'<div\s+class="[^\"]*\bar-by\b[^\"]*"[^>]*>.*?</div>',header[0],re.S|re.I)
    if not block:
        raise ValueError('Guide requires the existing author byline')
    labels = re.findall(r'<span\s+class="guide-reading-meta"[^>]*>(.*?)</span>',page,re.S|re.I)
    byline_labels = re.findall(r'<span class="guide-reading-meta">(.*?)</span>',block[0],re.S)
    if len(labels)!=1 or len(byline_labels)!=1:
        raise ValueError('Exactly one visible date/reading-time label must be in the author byline')
    label = 'Published' if published==modified else 'Last updated'
    value = (published if published==modified else modified).isoformat()
    expected = f'{label} <time datetime="{value}">{format_date(value)}</time> · {expected_minutes} min read'
    if ' '.join(unescape(byline_labels[0]).split()) != expected:
        raise ValueError('Visible date and reading time must match the Article fields and calculation')
    return {'wordCount':count,'minutes':expected_minutes,'datePublished':published.isoformat(),'dateModified':modified.isoformat()}
