"""Offline source parity and crawler permissions; no live private requests."""
import json
import re
import unittest
from urllib.parse import urljoin

from generate_markdown_pilot import (
    ROOT, SLUGS, OUTPUT, Parser, generate, compact, build
)
from robots_policy import allowed, parse_robots, rules_for

AGENTS = ("OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User",
          "PerplexityBot", "Perplexity-User")


def visible(node):
    """Independent content projection; exclude only documented non-article regions."""
    if isinstance(node, str):
        return node
    if node.tag in ("script", "style", "nav", "footer", "noscript", "svg", "input",
                    "textarea", "select", "button", "iframe", "template"):
        return ""
    if node.classes & {"ar-by", "svc-h1", "dq-tag", "guide-written-heading",
                       "ge-done", "ge-message"}:
        return ""
    if ("hidden" in node.attrs or node.attrs.get("aria-hidden") == "true"
            or re.search(r"display\s*:\s*none|visibility\s*:\s*hidden",
                         node.attrs.get("style", ""), re.I)):
        return ""
    if node.tag == "form":
        return " ".join(visible(p) for p in node.descendants("p") if "ge-note" in p.classes)
    if node.tag == "img":
        return node.attrs.get("alt", "")
    if node.tag == "br":
        return " "
    body = "".join(visible(c) for c in node.children)
    if node.tag in {"p", "h1", "h2", "h3", "h4", "h5", "h6", "li",
                     "caption", "th", "td", "section", "div", "article",
                     "blockquote", "figure", "figcaption"}:
        return " " + body + " "
    return body


def content_links(node):
    if isinstance(node, str) or not compact(visible(node)):
        return []
    if node.tag == "form":
        return [a for p in node.descendants("p") if "ge-note" in p.classes
                for a in content_links(p)]
    if node.tag == "a":
        return [node]
    return [a for child in node.children for a in content_links(child)]


def markdown_plain(markdown):
    markdown = re.sub(r"\[([^\]]+)\]\([^\n)]+\)", r"\1", markdown)
    markdown = re.sub(r"(?m)^\s*(?:#{1,6} |[-+] |\d+\. | > )", "", markdown)
    markdown = re.sub(r"(?m)^\|(?:\s*---\s*\|)+$", "", markdown)
    markdown = markdown.replace("|", " ").replace("**", "").replace("*", "")
    markdown = re.sub(r"\\([\\`*_[\]<>])", r"\1", markdown)
    return compact(markdown)


class MarkdownPilot(unittest.TestCase):
    def test_deterministic_manifest(self):
        self.assertEqual(OUTPUT.read_bytes(), build().encode("utf-8"))
        self.assertEqual(OUTPUT.read_bytes(), build().encode("utf-8"))

    def test_content_parity(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                source = ROOT / (slug + ".html")
                doc = Parser(source.read_text()).root
                main, = doc.descendants("main")
                page, report = generate(source)
                md = page["markdown"]
                # Remove metadata added from the source's JSON-LD/byline.
                blocks = md.split("\n\n")
                content = "\n\n".join([blocks[0], *blocks[5:]])
                self.assertEqual(markdown_plain(content), compact(visible(main)))
                self.assertEqual(len(re.findall(r"(?m)^# ", md)), 1)
                self.assertEqual(len(report.tables), len(list(main.descendants("table"))))
                self.assertEqual(len(report.faqs), len(list(main.descendants("details"))))
                self.assertEqual(len(report.tables), 5)
                self.assertEqual(len(report.faqs), 10)
                expected_links = [urljoin("https://represent.au/" + slug, a.attrs["href"])
                                  for a in content_links(main)]
                self.assertEqual(expected_links, [href for _, href in report.links])
                for href in expected_links:
                    self.assertIn(f"]({href})", md)
                for link in ("/book-a-call", "/privacy#website-enquiries"):
                    self.assertIn("https://represent.au" + link, md)
                self.assertIn("Scope and fees are agreed before appointment.", md)
                self.assertNotRegex(md, r"(?i)<(?:script|form|input|iframe)|access_key|api\.web3forms|utm_source|fbq\(|gtag\(")
                self.assertNotIn("Thank you. Your enquiry has been received.", md)
                self.assertIn("Author: [Nick O’Toole](https://represent.au/about)", md)
                self.assertIn("Published: 2026-12-28", md)
                articles = [node for script in doc.descendants("script")
                            if script.attrs.get("type") == "application/ld+json"
                            for payload in [json.loads(script.text())]
                            for node in payload.get("@graph", [payload])
                            if node.get("@type") == "Article"]
                self.assertEqual(len(articles), 1)
                self.assertIn(f"Modified: {articles[0]['dateModified']}", md)
                self.assertIn(f"Canonical source: [https://represent.au/{slug}]", md)
                self.assertLess(len(md.encode()), source.stat().st_size)

    def test_permissions(self):
        groups = parse_robots((ROOT / "robots.txt").read_text())
        for slug in SLUGS:
            canonical = "/" + slug
            for path in [canonical, canonical + ".html", canonical + "/"]:
                for agent in AGENTS:
                    with self.subTest(agent=agent, path=path):
                        self.assertTrue(allowed(rules_for(groups, agent), path))
                        self.assertFalse(allowed(rules_for(groups, agent), path + "?utm_source=test"))
                for agent in ("Google-Extended", "GPTBot", "ClaudeBot"):
                    with self.subTest(agent=agent, path=path):
                        self.assertFalse(allowed(rules_for(groups, agent), path))
                        self.assertFalse(allowed(rules_for(groups, agent), path + "?utm_source=test"))
        for agent in (*AGENTS, "Google-Extended", "GPTBot", "ClaudeBot"):
            for path in ("/api/website-lead", "/functions/_markdown-pilot/generated.mjs",
                         "/admin", "/private", "/api/enquiry-context"):
                with self.subTest(agent=agent, path=path):
                    self.assertFalse(allowed(rules_for(groups, agent), path))


if __name__ == "__main__":
    unittest.main()
