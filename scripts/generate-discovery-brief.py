"""Deterministically generate inert Discovery Call guidance from the public checklist."""
import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "book-a-call.html"
URL = "https://represent.au/book-a-call"
FIELDS = ("business_activity", "pathway", "preferred_locations", "property_type_size",
          "timing", "indicative_budget", "operational_requirements")
BLOCK = re.compile(r'(<script type="application/json" id="rc-discovery-brief">)([\s\S]*?)(</script>)')
SECTION = re.compile(r'<section id="discovery-brief" class="booking-aside" aria-labelledby="discovery-brief-heading" style="grid-column:1/-1;max-width:760px;scroll-margin-top:120px">([\s\S]*?)</section>')
ITEM = re.compile(r'<li data-brief-field="([a-z_]+)"><strong>([^<>]+)</strong> ([^<>]+)</li>')
TEXT_IDS = ("discovery-brief-intro", "discovery-brief-privacy", "discovery-brief-handoff")


class Checklist(HTMLParser):
    """Reject executable markup, links, forms and attributes inside the static checklist."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.allowed = {"h2": {"id"}, "p": {"id"}, "ul": set(),
                        "li": {"data-brief-field"}, "strong": set()}
        self.ids = []

    def handle_starttag(self, tag, attrs):
        assert tag in self.allowed and set(k for k, _ in attrs) == self.allowed[tag] and len(attrs) == len(self.allowed[tag]), (tag, attrs)
        self.stack.append(tag)
        self.ids.extend(v for k, v in attrs if k == "id")

    def handle_endtag(self, tag):
        assert self.stack and self.stack.pop() == tag, tag

    def handle_startendtag(self, tag, attrs):
        raise AssertionError("No self-closing or active elements in checklist")

    def handle_comment(self, data):
        raise AssertionError("No comments inside checklist")


def clean(value):
    from html import unescape
    return " ".join(unescape(value).split())


def extract(source):
    assert source.count('id="discovery-brief"') == 1
    matches = SECTION.findall(source)
    assert len(matches) == 1, "Exactly one public checklist required"
    section = matches[0]
    parser = Checklist()
    parser.feed(section)
    parser.close()
    assert not parser.stack
    assert parser.ids == ["discovery-brief-heading", *TEXT_IDS]
    items = ITEM.findall(section)
    assert tuple(key for key, _, _ in items) == FIELDS
    assert section.count("<li ") == len(FIELDS)
    heading = re.search(r'<h2 id="discovery-brief-heading">([^<>]+)</h2>', section)
    assert heading, "Visible heading required"
    texts = {}
    for key in TEXT_IDS:
        match = re.search(r'<p id="' + key + r'">([^<>]+)</p>', section)
        assert match, key
        texts[key] = clean(match.group(1))
    # Derive the call metadata from existing public page text and canonical identity.
    assert source.count('<link rel="canonical" href="' + URL + '" />') == 1
    assert '<p>20 minutes · Telephone · Complimentary</p>' in source
    assert 'Nick will call you at your selected time.' in source
    assert '<a href="/contact">Discuss Your Premises</a>' in source
    assert '<a href="/privacy">Privacy Policy</a>' in source
    assert 'book without preparing a brief' in texts[TEXT_IDS[0]]
    assert 'collects no information' in texts[TEXT_IDS[1]]
    assert 'leave personal details and confidential documents out' in texts[TEXT_IDS[1]]
    assert 'mark unknowns as unknown' in texts[TEXT_IDS[1]]
    assert 'without your explicit permission' in texts[TEXT_IDS[2]]
    assert 'not a booking or an engagement' in texts[TEXT_IDS[2]]
    return {
        "schema_version": "1.0.0",
        "type": "discovery_call_preparation",
        "source_url": URL,
        "booking": {
            "url": URL,
            "duration_minutes": 20,
            "format": "telephone",
            "cost": "complimentary",
            "host": "Nick O’Toole",
            "booking_performed_by_checklist": False,
            "mode": "user_opens_existing_booking_page",
            "alternative_contact_url": "https://represent.au/contact",
            "privacy_url": "https://represent.au/privacy"
        },
        "brief": {
            "heading": clean(heading.group(1)),
            "optional": True,
            "collected_by_checklist": False,
            "instructions": texts[TEXT_IDS[0]],
            "fields": [{"id": key, "label": clean(label).rstrip(":"),
                        "description": clean(description), "type": "text",
                        "required": False} for key, label, description in items],
            "privacy_guidance": texts[TEXT_IDS[1]],
            "handoff_guidance": texts[TEXT_IDS[2]]
        },
        "service_selection_url": "https://represent.au/business-premises",
        "read_only": True,
        "automatic_submission": False
    }


def generate(source):
    assert source.count('id="rc-discovery-brief"') == 1
    assert len(BLOCK.findall(source)) == 1, "Exactly one inert application/json data block required"
    result = extract(source)
    # Escape script delimiters even if later editorial copy contains them.
    payload = json.dumps(result, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    return BLOCK.sub(lambda m: m[1] + payload + m[3], source, count=1), result, len(payload.encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    original = SOURCE.read_text()
    generated, _, size = generate(original)
    if args.check:
        assert generated == original, "Regenerate the embedded JSON after editing the visible checklist"
    else:
        SOURCE.write_text(generated)
    print(f"PASS: {len(FIELDS)} optional checklist fields, {size:,} embedded JSON bytes; no separate route")
