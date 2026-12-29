#!/usr/bin/env python3
"""Generate private Pages Function data from two canonical HTML guides, offline."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SLUGS = (
    "buying-equipment-hire-premises-brisbane",
    "when-to-appoint-commercial-buyers-agent-brisbane",
)
ORIGIN = "https://represent.au"
OUTPUT = ROOT / "functions/_markdown-pilot/generated.mjs"
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
SKIP = set("script style nav footer noscript input textarea select button iframe svg template".split())
CHROME = {"ar-by", "svc-h1", "dq-tag", "guide-written-heading", "ge-done", "ge-message"}


@dataclass
class Node:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)

    @property
    def classes(self):
        return set(self.attrs.get("class", "").split())

    def descendants(self, tag=None):
        for child in self.children:
            if isinstance(child, Node):
                if tag is None or child.tag == tag:
                    yield child
                yield from child.descendants(tag)

    def text(self):
        return "".join(c if isinstance(c, str) else c.text() for c in self.children)


class Parser(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.root = Node("document")
        self.stack = [self.root]
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        n = Node(tag, dict(attrs))
        self.stack[-1].children.append(n)
        if tag not in VOID:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, dict(attrs)))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def compact(s):
    return re.sub(r"\s+", " ", s).strip()


def escape(s):
    return re.sub(r"([\\\x60*_[\]<>])", r"\\\1", s)


def hidden(n):
    return ("hidden" in n.attrs or n.attrs.get("aria-hidden") == "true"
            or bool(re.search(r"display\s*:\s*none|visibility\s*:\s*hidden",
                              n.attrs.get("style", ""), re.I)))


def destination(url, canonical):
    resolved = urljoin(canonical, url)
    parsed = urlsplit(resolved)
    if parsed.scheme not in {"https", "http", "tel", "mailto"} or not url:
        raise ValueError(f"Unexpected content link: {url!r}")
    if parsed.hostname == "represent.au" and re.match(
        r"^/(api|functions|admin|crm|private)(/|$)", parsed.path, re.I
    ):
        raise ValueError(f"Private content link: {url!r}")
    return resolved.replace(" ", "%20").replace("(", "%28").replace(")", "%29")


class Renderer:
    def __init__(self, canonical):
        self.canonical = canonical
        self.links = []
        self.blocks = []
        self.tables = []
        self.headings = []
        self.faqs = []

    def inline(self, n):
        if isinstance(n, str):
            return escape(re.sub(r"\s+", " ", n))
        if hidden(n) or n.tag in SKIP or n.classes & CHROME:
            return ""
        if n.tag == "br":
            return " "
        if n.tag == "img":
            alt = compact(n.attrs.get("alt", ""))
            return escape(alt) if alt else ""
        body = "".join(self.inline(c) for c in n.children)
        if n.tag == "a":
            label = compact(body)
            if not label:
                return ""
            href = destination(n.attrs.get("href", ""), self.canonical)
            self.links.append((compact(n.text()), href))
            return (" " if body.startswith(" ") else "") + f"[{label}]({href})" + (
                " " if body.endswith(" ") else "")
        if n.tag in {"strong", "b", "em", "i"} and compact(body):
            marker = "**" if n.tag in {"strong", "b"} else "*"
            return (" " if body.startswith(" ") else "") + marker + body.strip() + marker + (
                " " if body.endswith(" ") else "")
        return body

    def line(self, n):
        rendered = compact(self.inline(n))
        if rendered:
            self.blocks.append(compact(n.text()))
        return rendered

    def table(self, n):
        captions = list(n.descendants("caption"))
        rows = []
        for row in n.descendants("tr"):
            cells = [c for c in row.children if isinstance(c, Node) and c.tag in {"th", "td"}]
            if not cells or any(c.attrs.get("rowspan", "1") != "1" or
                                c.attrs.get("colspan", "1") != "1" for c in cells):
                raise ValueError("Unsupported table structure")
            if not rows and not all(c.tag == "th" for c in cells):
                raise ValueError("Table requires column headers")
            rows.append([self.line(c).replace("|", r"\|") for c in cells])
        if not rows or any(len(row) != len(rows[0]) for row in rows):
            raise ValueError("Non-rectangular table")
        self.tables.append(rows)
        lines = [f"| {' | '.join(rows[0])} |", f"| {' | '.join(['---'] * len(rows[0]))} |"]
        lines.extend(f"| {' | '.join(row)} |" for row in rows[1:])
        return "\n\n".join([self.line(c) for c in captions] + ["\n".join(lines)])

    def render_list(self, n, depth=0):
        lines = []
        start = int(n.attrs.get("start", "1"))
        for index, li in enumerate(c for c in n.children if isinstance(c, Node) and c.tag == "li"):
            nested = [c for c in li.children if isinstance(c, Node) and c.tag in {"ul", "ol"}]
            inline = [c for c in li.children if c not in nested]
            line = compact("".join(self.inline(c) for c in inline))
            self.blocks.append(compact("".join(c if isinstance(c, str) else c.text() for c in inline)))
            prefix = f"{start + index}." if n.tag == "ol" else "-"
            lines.append(f"{'    ' * depth}{prefix} {line}")
            lines.extend(self.render_list(c, depth + 1) for c in nested)
        return "\n".join(lines)

    def render(self, n):
        if isinstance(n, str):
            return escape(compact(n))
        if hidden(n) or n.tag in SKIP or n.classes & CHROME:
            return ""
        if n.tag == "form":
            # Retain public scope/privacy qualifications, never form fields or values.
            return "\n\n".join(self.render(c) for c in n.descendants("p")
                               if "ge-note" in c.classes)
        if n.tag == "table":
            return self.table(n)
        if n.tag in {"ul", "ol"}:
            return self.render_list(n)
        if n.tag == "details":
            summary = next(n.descendants("summary"), None)
            if summary is None:
                raise ValueError("FAQ without summary")
            self.faqs.append(compact(summary.text()))
        if n.tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            self.headings.append(compact(n.text()))
            return "#" * int(n.tag[1]) + " " + self.line(n)
        if n.tag in {"p", "figcaption", "blockquote"}:
            result = self.line(n)
            return "> " + result if n.tag == "blockquote" else result
        if n.tag in {"img", "a", "span", "strong", "b", "em", "i"}:
            return self.line(n)
        if n.tag == "hr":
            return ""
        return "\n\n".join(part for c in n.children if (part := self.render(c)))


def generate(path):
    raw = path.read_bytes()
    root = Parser(raw.decode("utf-8")).root
    canonical, = [n.attrs["href"] for n in root.descendants("link")
                  if n.attrs.get("rel") == "canonical"]
    if canonical != ORIGIN + "/" + path.stem:
        raise ValueError("Unexpected canonical")
    main, = root.descendants("main")
    nodes = []
    for script in root.descendants("script"):
        if script.attrs.get("type") == "application/ld+json":
            data = json.loads(script.text())
            nodes.extend(data.get("@graph", [data]))
    article, = [n for n in nodes if n.get("@type") == "Article"]
    author, = [n for n in nodes if n.get("@id") == article["author"]["@id"]]
    byline, = [n for n in main.descendants() if "ar-by" in n.classes]
    author_link, = byline.descendants("a")
    name = compact(author_link.text())
    if name.replace("’", "'") != author["name"].replace("’", "'"):
        raise ValueError("Author mismatch")
    r = Renderer(canonical)
    body = r.render(main)
    first, sep, rest = body.partition("\n\n")
    if not sep or first != "# " + escape(article["headline"]):
        raise ValueError("Title mismatch")
    author_span = next(n for n in byline.children if isinstance(n, Node) and n.tag == "span")
    role = compact("".join(c for c in author_span.children if isinstance(c, str)))
    meta = [
        f"Canonical source: [{canonical}]({canonical})",
        f"Author: [{escape(name)}]({destination(author_link.attrs['href'], canonical)})"
        + (f", {escape(role)}" if role else ""),
    ]
    for field, label in (("datePublished", "Published"), ("dateModified", "Modified")):
        if article.get(field):
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", article[field]):
                raise ValueError("Unexpected article date")
            meta.append(f"{label}: {article[field]}")
    markdown = first + "\n\n" + "\n\n".join(meta) + "\n\n" + rest + "\n"
    return {"source": path.name, "sha256": hashlib.sha256(raw).hexdigest(),
            "markdown": markdown}, r


def build():
    pages = {}
    for slug in SLUGS:
        page, render = generate(ROOT / f"{slug}.html")
        pages["/" + slug] = page
        size = (ROOT / page["source"]).stat().st_size
        md = len(page["markdown"].encode("utf-8"))
        print(f"{slug}: {size:,} -> {md:,} bytes ({100 * (1-md/size):.2f}% reduction); "
              f"{len(render.headings)} headings, {len(render.tables)} tables, "
              f"{len(render.faqs)} FAQs, {len(render.links)} content links")
    return "// Generated by scripts/generate_markdown_pilot.py. Do not edit.\n" + (
        "export const PILOT_PAGES = Object.freeze(" +
        json.dumps(pages, ensure_ascii=False, indent=2) + ");\n")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--check", action="store_true", help="Fail if regeneration differs")
    check = args.parse_args().check
    data = build().encode("utf-8")
    if check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != data:
            raise SystemExit("Stale Markdown pilot manifest; regenerate and review.")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_bytes(data)


if __name__ == "__main__":
    main()
