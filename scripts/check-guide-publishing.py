#!/usr/bin/env python3
"""Validate source discovery metadata for the public guide publishing inventory.

No network requests or writes. Run from any directory. Supply new/revised clean
guide paths as extra arguments so missing Insights cards also fail the check.
"""
import argparse
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
import subprocess
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://represent.au"
BOTS = {
    "oai-searchbot", "chatgpt-user", "claude-searchbot", "claude-user",
    "perplexitybot", "perplexity-user",
}
PRIVATE = (
    "api", "functions", "_routing", "admin", "private", "internal", "app",
    "portal", "account", "dashboard", "auth", "login", "oauth", ".git", ".env",
)
SLUG = re.compile(r"/[a-z0-9]+(?:-[a-z0-9]+)*\Z")
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.canonicals = []
        self.titles = []
        self.in_title = False
        self.title_text = []
        self.social_titles = {"og:title": [], "twitter:title": []}
        self.robots = []
        self.resources = set()
        self.guide_cards = []
        self.tool_cards = []
        self.card = None
        self.card_text = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self.in_title = True
            self.title_text = []
        if tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key in self.social_titles:
                self.social_titles[key].append(a.get("content") or "")
        rel = (a.get("rel") or "").lower().split()
        if tag == "a" and {"kc-card", "tool-card"} & set((a.get("class") or "").split()):
            self.card = a.get("href")
            self.card_text = []
        if tag == "meta" and (a.get("name") or "").lower() == "robots":
            self.robots.append(a.get("content") or "")
        if tag == "link" and "canonical" in rel:
            self.canonicals.append(a.get("href"))
        if tag in {"img", "script"} and a.get("src"):
            self.resources.add(a["src"])
        if tag == "link" and set(rel) & {"stylesheet", "icon", "apple-touch-icon", "preload", "modulepreload"} and a.get("href"):
            self.resources.add(a["href"])

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_data(self, data):
        if self.in_title:
            self.title_text.append(data)
        if self.card is not None:
            self.card_text.append(data)

    def handle_endtag(self, tag):
        if tag == "title" and self.in_title:
            self.titles.append("".join(self.title_text).strip())
            self.in_title = False
        if tag == "a" and self.card is not None:
            if re.search(r"\bRead\s+guide\b", " ".join(self.card_text), re.I):
                self.guide_cards.append(self.card)
            if re.search(r"\bOpen\s+tool\b", " ".join(self.card_text), re.I):
                self.tool_cards.append(self.card)
            self.card = None


# Shared, tested matcher handles encoding and repeated managed/origin groups.
from robots_policy import parse_robots, allowed
from guide_metadata import validate as validate_guide_metadata


def title_metadata_errors(page):
    """Public guide titles share the full brand; visible headlines stay separate."""
    errors = []
    if len(page.titles) != 1 or not page.titles[0].removesuffix(" | Represent Commercial").strip():
        errors.append("expected one non-empty, topic-specific SEO title")
    elif not page.titles[0].endswith(" | Represent Commercial"):
        errors.append("SEO title must end with ' | Represent Commercial'")
    if len(page.titles) == 1:
        for key, values in page.social_titles.items():
            if values != page.titles:
                errors.append(f"{key} must occur once and match the decoded SEO title")
    return errors


def booking_markup_errors(source):
    """Reject the legacy paragraph wrapper around a booking note paragraph."""
    nested_note = re.search(
        r'<p\b[^>]*>\s*(?:<!--[\s\S]*?-->\s*)*<p\b[^>]*\bclass\s*=\s*'
        r'([\"\'])[^\"\']*\bguide-booking-option__note\b[^\"\']*\1',
        source, re.I,
    )
    return (["booking note paragraph must not be nested in another paragraph; use sibling paragraphs"]
            if nested_note else [])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("guides", nargs="*", help="Additional expected /guide-slug paths")
    cli.add_argument("--changed-from", help="Git base ref to include changed standard guide templates")
    args = cli.parse_args()
    if args.changed_from:
        changed = subprocess.check_output(
            ["git", "diff", "--name-only", "-z", "--diff-filter=AMR", args.changed_from, "HEAD", "--"],
            cwd=ROOT,
        ).decode("utf-8").split("\0")
        for name in changed:
            path = Path(name)
            if path.parent != Path(".") or path.suffix != ".html" or not (ROOT / path).is_file():
                continue
            source = (ROOT / path).read_text(encoding="utf-8")
            if re.search(r'"@type"\s*:\s*"(?:Article|BlogPosting)"', source) and re.search(r'href=["\'](?:/insights#guides|/guides)["\']', source):
                args.guides.append("/" + path.stem)
    errors = []
    groups = parse_robots((ROOT / "robots.txt").read_text(encoding="utf-8"))
    matching = [(agents, rules) for agents, rules in groups if set(agents) & BOTS]
    if len(matching) != 1 or set(matching[0][0]) != BOTS:
        print("FAIL: expected one shared, exact search/user-fetcher group", file=sys.stderr)
        return 1
    rules = matching[0][1]
    if ("disallow", "/") not in rules:
        errors.append("Search/fetcher group must default to Disallow: /")
    if ("content-signal", "search=yes,ai-input=yes,ai-train=no,use=full") not in rules:
        errors.append("Search/fetcher content-signal must preserve ai-train=no")
    for prefix in PRIVATE:
        for path in (f"/{prefix}", f"/{prefix}?x=1", f"/{prefix}/example"):
            if allowed(rules, path):
                errors.append(f"Search/fetcher group allows protected path {path}")
    if allowed(rules, "/unlisted-guide-publishing-check"):
        errors.append("Search/fetcher group permits an unlisted URL")
    exact_allows = {value for key, value in rules if key == "allow"}
    sitemap_root = ET.parse(ROOT / "sitemap.xml").getroot()
    if sitemap_root.tag != "{http://www.sitemaps.org/schemas/sitemap/0.9}urlset":
        errors.append("sitemap.xml must contain a sitemap urlset")
    sitemap = Counter(x.text for x in sitemap_root.findall("s:url/s:loc", NS))
    inventory = (ROOT / "llms.txt").read_text(encoding="utf-8")
    guide_section = re.search(r"^## Guides\s*\n(.*?)(?=^## |\Z)", inventory, re.M | re.S)
    if not guide_section:
        errors.append("llms.txt is missing the ## Guides section")
    section = guide_section.group(1) if guide_section else ""
    llms_links = Counter(re.findall(r"\]\((https://represent\.au/[^)\s]*)\)", inventory))
    described = Counter(re.findall(r"^-\s+\[[^\]]+\]\((https://represent\.au/[^)\s]+)\):\s+\S.+$", section, re.M))
    library_file = ROOT / "guides.html"
    if not library_file.is_file():
        print("FAIL: guides.html directory is missing", file=sys.stderr)
        return 1
    library = Page(library_file.read_text(encoding="utf-8"))
    directory_url = ORIGIN + "/guides"
    if library.canonicals != [directory_url]:
        errors.append("Guides directory must have one self-canonical /guides URL")
    directory_directives = {token.strip().lower() for r in library.robots for token in r.split(",")}
    if "index" not in directory_directives or directory_directives & {"noindex", "none"}:
        errors.append("Guides directory must be indexable")
    if sitemap[directory_url] != 1 or llms_links[directory_url] != 1:
        errors.append("Guides directory requires one sitemap and one AI Pages entry")
    pages_section = re.search(r"^## Pages\s*\n(.*?)(?=^## |\Z)", inventory, re.M | re.S)
    if not pages_section or "](https://represent.au/guides)" not in pages_section.group(1):
        errors.append("Guides directory must be listed under llms.txt Pages")
    for variant in ("/guides", "/guides.html", "/guides/"):
        if variant + "$" not in exact_allows or not allowed(rules, variant):
            errors.append(f"Guides directory lacks exact retrieval Allow: {variant}")
        if allowed(rules, variant + "?q=test"):
            errors.append(f"Guides directory query variant unexpectedly allowed: {variant}")
    for resource in sorted(library.resources):
        target = urlsplit(urljoin(directory_url, resource))
        if target.netloc == "represent.au" and target.scheme == "https":
            path = target.path + ("?" + target.query if target.query else "")
            if path + "$" not in exact_allows or not allowed(rules, path):
                errors.append(f"Guides directory: review exact Allow for public rendering asset {path}")
    cards = Counter(library.guide_cards)
    insights_source = (ROOT / "insights.html").read_text(encoding="utf-8")
    featured = Counter(Page(insights_source).guide_cards)
    selected = re.search(r'<div\b[^>]*id="guides"[^>]*>(.*?)(?=<div\b[^>]*id="tools")', insights_source, re.S)
    selected_cards = Page(selected.group(0)).guide_cards if selected else []
    if len(selected_cards) != 6 or len(set(selected_cards)) != 6:
        errors.append("Insights must retain exactly six distinct selected guide cards")
    if not selected or 'href="/guides"' not in selected.group(0) or "View all guides" not in selected.group(0):
        errors.append("Insights selected guides require a View all guides directory link")
    calculators = re.search(r'<div\b[^>]*id="tools"[^>]*>(.*?)(?=<div\b[^>]*id="services")', insights_source, re.S)
    selected_tools = Page(calculators.group(0)).tool_cards if calculators else []
    if len(selected_tools) != 3 or len(set(selected_tools)) != 3:
        errors.append("Insights must retain exactly three distinct selected calculators")
    if not calculators or 'href="/tools"' not in calculators.group(0) or "View all calculators" not in calculators.group(0):
        errors.append("Insights selected calculators require a View all calculators link")
    tools_source = (ROOT / "tools.html").read_text(encoding="utf-8")
    tool_inventory = Counter(Page(tools_source).tool_cards)
    for path in selected_tools:
        if tool_inventory[path] != 1:
            errors.append(f"{path}: featured calculator must have one Tools directory card")
    if not cards:
        errors.append("No Read guide cards found in Guides directory")
    for path, count in featured.items():
        if count != 1 or cards[path] != 1:
            errors.append(f"{path}: Insights card must have exactly one corresponding directory card")
    for url in described:
        if url.startswith(ORIGIN) and url[len(ORIGIN):] not in cards:
            errors.append(f"{url}: AI guide entry lacks a corresponding Guides directory card")

    indexed, excluded = 0, 0
    for path in sorted((set(cards) | set(args.guides)) - {"/guides"}):
        if not SLUG.fullmatch(path):
            errors.append(f"{path}: expected clean canonical guide path")
            continue
        file = ROOT / (path.lstrip("/") + ".html")
        if not file.is_file():
            errors.append(f"{path}: HTML source missing")
            continue
        source = file.read_text(encoding="utf-8")
        page = Page(source)
        errors.extend(f"{path}: {message}" for message in booking_markup_errors(source))
        url = ORIGIN + path
        if page.canonicals != [url]:
            errors.append(f"{path}: expected one self-canonical {url}")
        directives = {token.strip().lower() for r in page.robots for token in r.split(",")}
        if "noindex" in directives or "none" in directives:
            excluded += 1
            # A changed, intentionally excluded article need not be promoted into
            # the public directory. Still check its canonical and exclusions.
            if cards[path] > 1:
                errors.append(f"{path}: duplicate noindex guide cards")
            if sitemap[url] or llms_links[url]:
                errors.append(f"{path}: noindex guide appears in sitemap or llms.txt")
            continue
        indexed += 1
        errors.extend(f"{path}: {message}" for message in title_metadata_errors(page))
        try:
            validate_guide_metadata(source)
        except ValueError as error:
            errors.append(f"{path}: guide date/reading-time metadata: {error}")
        if cards[path] != 1:
            errors.append(f"{path}: expected one Guides directory card, found {cards[path]}")
        if not page.robots or "index" not in directives:
            errors.append(f"{path}: explicit indexable robots metadata required")
        if sitemap[url] != 1:
            errors.append(f"{path}: expected one canonical sitemap entry, found {sitemap[url]}")
        if llms_links[url] != 1 or described[url] != 1:
            errors.append(f"{path}: expected one described canonical link under llms.txt Guides")
        for variant in (path, path + ".html", path + "/"):
            if variant + "$" not in exact_allows or not allowed(rules, variant):
                errors.append(f"{path}: missing effective exact Allow for {variant}")
            if allowed(rules, variant + "?guide-check=1"):
                errors.append(f"{path}: query variant unexpectedly allowed: {variant}")
            if variant != path and (sitemap[ORIGIN + variant] or llms_links[ORIGIN + variant]):
                errors.append(f"{path}: redirect/alternate variant in sitemap or llms.txt")
        for resource in sorted(page.resources):
            target = urlsplit(urljoin(url, resource))
            if target.netloc != "represent.au" or target.scheme != "https":
                continue
            target_path = target.path + ("?" + target.query if target.query else "")
            if target_path + "$" not in exact_allows or not allowed(rules, target_path):
                errors.append(f"{path}: review exact Allow for public rendering asset {target_path}")
    if errors:
        print("\n".join("FAIL: " + e for e in errors), file=sys.stderr)
        return 1
    print(f"PASS: {indexed} indexable directory guides; {excluded} noindex guides correctly excluded.")
    print("Guide title branding/alignment, dates and reading time, directory, featured Insights cards, crawler paths/assets, sitemap and AI inventory checked.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
