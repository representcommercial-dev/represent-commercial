"""RFC 9309-style matching for the site's robots policy. No HTTP requests.

Combine equally specific repeated agent groups, ignore unknown directives for
matching, normalise UTF-8/percent-encoded unreserved octets, use longest-match
precedence and Allow on ties. Query strings remain part of the request target.
This checks preferences, not authentication, WAF or verified-crawler delivery.
"""
import re
from functools import lru_cache
from urllib.parse import quote

UNRESERVED = frozenset('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~')


@lru_cache(maxsize=8192)
def normalise(value):
    value = quote(value, safe="/%*?$&=:+,;@!()'[]-._~")
    def octet(m):
        c = chr(int(m[1], 16))
        return c if c in UNRESERVED else '%' + m[1].upper()
    return re.sub(r'%([0-9a-fA-F]{2})', octet, value)


def parse_robots(text):
    groups, agents, rules = [], [], []
    for line in text.lstrip('\ufeff').splitlines():
        line = line.split('#', 1)[0].strip()
        if ':' not in line:
            continue
        key, value = (x.strip() for x in line.split(':', 1))
        key = key.lower()
        if key == 'user-agent':
            if rules:
                groups.append((agents, rules))
                agents, rules = [], []
            agents.append(value.lower())
        elif agents:
            rules.append((key, value))
    if agents:
        groups.append((agents, rules))
    return groups


def rules_for(groups, token):
    token = token.lower()
    specific = [(max((len(a) for a in agents if a != '*' and a in token), default=0), rules)
                for agents, rules in groups]
    longest = max((n for n, _ in specific), default=0)
    if longest:
        return [r for n, rules in specific if n == longest for r in rules]
    return [r for agents, rules in groups if '*' in agents for r in rules]


def allowed(rules, target):
    return _allowed(tuple(rules), target)


@lru_cache(maxsize=32768)
def _allowed(rules, target):
    matches = []
    target = normalise(target)
    for key, value in rules:
        if key not in ('allow', 'disallow') or not value:
            continue
        raw = normalise(value)
        end = raw.endswith('$')
        raw = raw[:-1] if end else raw
        pattern = re.escape(raw).replace(r'\*', '.*')
        if re.match(pattern + (r'\Z' if end else ''), target):
            # Percent-encoded octets represent a single octet for specificity.
            length = len(re.sub(r'%[0-9A-F]{2}', 'x', raw.replace('*', '')))
            matches.append((length, key == 'allow'))
    return max(matches, default=(0, True))[1]
