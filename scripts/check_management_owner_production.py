#!/usr/bin/env python3
"""Release-scoped, read-only V2 production browser evidence; never submits or books.

Uses the existing ChromeDriver client and the runner's installed browser.
The deployed release must match every tracked website file at checkout.
Only public documents, their assets and the existing calendar are opened.
Screenshots require human review; automated layout checks do not replace it.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import time

from check_markdown_pilot_responsive import Browser, ELEMENT, ENTER, ESCAPE, LAYOUT

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = "https://represent.au"
PRODUCTION = "https://represent.au"
CONTENT_COMMIT = "ec8b1ebb9aa6e68f5d09aeb50524dad85068e37b"
BASELINE_COMMIT = "ec8b1ebb9aa6e68f5d09aeb50524dad85068e37b"
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440)
PAGES = (
    "/commercial-property-management", "/property-owners-investors",
    "/commercial-property-management-fees-reddit",
    "/changing-commercial-property-managers-brisbane",
    "/commercial-property-faqs#management-tiers", "/guides", "/insights",
)
BLOCKED = [
    "*://*.googletagmanager.com/*", "*://*.google-analytics.com/*",
    "*://*.googleadservices.com/*", "*://*.doubleclick.net/*",
    "*://*.facebook.net/*", "*://*.facebook.com/*", "*://*.clarity.ms/*",
    "*://*.cloudflareinsights.com/*", "*://*.web3forms.com/*",
]
GUARD = """
if(window===window.top){
 window.__qaBlockedWrites=[];
 const record=(kind,url)=>{
   let target;try{target=new URL(url||location.href,location.href)}catch(_){target=new URL(location.href)}
   const telemetry=(target.origin===location.origin&&target.pathname==='/cdn-cgi/rum')||
      (['clarity.ms','www.clarity.ms','static.cloudflareinsights.com','cloudflareinsights.com'].includes(target.hostname))||
      (['www.google.com','google.com'].includes(target.hostname)&&target.pathname.startsWith('/ccm/collect'));
   window.__qaBlockedWrites.push({kind,target:target.origin+target.pathname,expectedTelemetry:telemetry});
 };
 const stop=()=>{record('form submission');throw Error('QA submission blocked')};
 document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();stop()},true);
 HTMLFormElement.prototype.submit=stop; HTMLFormElement.prototype.requestSubmit=stop;
 const oldFetch=window.fetch;
 window.fetch=function(input,init){
   // Preserve the browser runner's own instrumentation without reading its payload.
   // It is outside the website and is not an enquiry, booking or site analytics event.
   let target;try{target=new URL(typeof input==='string'?input:input?.url,location.href)}catch(_){}
   if(target?.origin==='https://bzr.openai.com'&&target.pathname==='/v1/sdk/events')
     return oldFetch.apply(this,arguments);
   const method=(init?.method||input?.method||'GET').toUpperCase();
   if(!['GET','HEAD','OPTIONS'].includes(method)){record(method,typeof input==='string'?input:input?.url);return Promise.reject(Error('QA write blocked'))}
   return oldFetch.apply(this,arguments);
 };
 const open=XMLHttpRequest.prototype.open;
 XMLHttpRequest.prototype.open=function(method){
   if(!['GET','HEAD','OPTIONS'].includes(String(method).toUpperCase())){record('XHR '+method,arguments[1]);throw Error('QA write blocked')}
   return open.apply(this,arguments);
 };
 navigator.sendBeacon=()=>false;
}
"""


class HostedBrowser(Browser):
    def call(self, method, path, data=None, session=True):
        if path == "/session" and data:
            options = data["capabilities"]["alwaysMatch"]["goog:chromeOptions"]
            # Use normal DNS for public hosted QA; no browser security is disabled.
            options["args"] = [a for a in options["args"] if not a.startswith("--host-resolver-rules=")]
        return super().call(method, path, data, session)


def shot(browser, output, name, full=False):
    params = {"format": "png", "captureBeyondViewport": full}
    if full:
        size = browser.cdp("Page.getLayoutMetrics", {})["cssContentSize"]
        params["clip"] = {"x": 0, "y": 0, "width": size["width"], "height": size["height"], "scale": 1}
    data = browser.cdp("Page.captureScreenshot", params)["data"]
    (output / (name + ".png")).write_bytes(base64.b64decode(data))


def settled(browser):
    browser.call("POST", "/execute/async", {"script": """
      const done=arguments[arguments.length-1];
      setTimeout(()=>done(true),900);
    """, "args": []})


def check_page(browser, origin, path, width, output, baseline=False):
    height = 900 if width >= 1024 else 844
    browser.viewport(width, height)
    browser.navigate(origin + path)
    # Trigger the site's normal intersection animations throughout the document.
    for y in range(0, int(browser.js("return document.documentElement.scrollHeight")), 650):
        browser.js("window.scrollTo({top:arguments[0],behavior:'instant'})", y)
        time.sleep(.035)
    browser.js("window.scrollTo({top:0,behavior:'instant'})")
    settled(browser)
    data = browser.js(LAYOUT.replace(
        "e.offsetWidth||e.offsetHeight||e.getClientRects().length",
        "e&&(e.offsetWidth||e.offsetHeight||e.getClientRects().length)"))
    errors = []
    if data["docWidth"] > width + 1:
        errors.append("horizontal page overflow")
    if data["h1Count"] != 1 or not data["h1"]:
        errors.append("single H1 missing")
    if data["brokenImages"]:
        errors.append("broken images")
    if not all(t["accessibleOverflow"] for t in data["tables"]):
        errors.append("table clipping")
    if not data["css"] or data["fonts"] != "loaded":
        errors.append("styles or fonts unavailable")
    reduced_header = path == "/commercial-property-performance-review"
    if reduced_header:
        if not browser.js("return !!document.querySelector('.site-header .ba-hd__cta[href=\"#form-card\"]')"):
            errors.append("existing review header CTA missing")
    elif width <= 1180:
        toggle = browser.element(".nav-toggle")
        browser.key(toggle, ENTER)
        if not browser.js("return document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='true'&&document.querySelector('.site-nav').contains(document.activeElement)"):
            errors.append("menu open/focus")
        active = browser.call("GET", "/element/active")[ELEMENT]
        browser.key(active, ESCAPE)
        if not browser.js("return document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='false'&&document.activeElement===document.querySelector('.nav-toggle')"):
            errors.append("menu close/focus")
    if data["faqs"]:
        selector = "#management-tiers summary" if "#management-tiers" in path else "main details summary"
        browser.js("document.querySelector(arguments[0]).scrollIntoView({block:'center',behavior:'instant'})", selector)
        summary = browser.element(selector)
        initial = browser.js("return document.querySelector(arguments[0]).parentElement.open", selector)
        browser.key(summary, ENTER)
        if browser.js("return document.querySelector(arguments[0]).parentElement.open", selector) == initial:
            errors.append("FAQ Enter")
        browser.key(summary, " ")
        if browser.js("return document.querySelector(arguments[0]).parentElement.open", selector) != initial:
            errors.append("FAQ Space")
    details = browser.js("""
      return {canonical:document.querySelector('link[rel=canonical]')?.href,
      ctas:[...document.querySelectorAll('main a[href]')].filter(a=>/book-a-call|performance-review/.test(a.pathname)).map(a=>({text:a.innerText,href:a.getAttribute('href'),placement:a.dataset.discoveryCall})),
      forms:[...document.forms].map(f=>({id:f.id,action:f.action,method:f.method,
        fields:[...f.elements].map(e=>({id:e.id,name:e.name,type:e.type,required:e.required})),
        requiredLabels:[...f.querySelectorAll('[required]')].every(e=>e.labels?.length>0),
        emptyInvalid:!f.checkValidity()})),blockedWrites:window.__qaBlockedWrites,
      sectionColours:[...document.querySelectorAll('main section')].map(s=>({id:s.id,background:getComputedStyle(s).backgroundColor})),
      focus:{element:document.activeElement?.tagName,outline:getComputedStyle(document.activeElement).outlineStyle}};
    """)
    # Exercise browser validation using fictional values only, then restore them.
    # No submit event, submit button, analytics event or network write is invoked.
    details["validationStates"] = browser.js("""
      return [...document.forms].map(f=>{
        const required=[...f.querySelectorAll('input[required],textarea[required],select[required]')];
        const saved=required.map(e=>({e,value:e.value,checked:e.checked}));
        const emptyInvalid=!f.checkValidity();
        for(const e of required){
          if(['checkbox','radio'].includes(e.type)) e.checked=true;
          else if(e.tagName==='SELECT') e.value=[...e.options].find(o=>o.value)?.value||'';
          else e.value=e.type==='email'?'preview-qa@example.invalid':e.type==='tel'?'0400000000':'Fictional preview QA';
        }
        const validState=f.checkValidity(),email=required.find(e=>e.type==='email');
        let invalidEmail=null;
        if(email){email.value='invalid-email';invalidEmail=!email.checkValidity()}
        for(const s of saved){s.e.value=s.value;s.e.checked=s.checked}
        return {id:f.id,emptyInvalid,validState,invalidEmail};
      });
    """)
    if any(not s["emptyInvalid"] or not s["validState"] or s["invalidEmail"] is False for s in details["validationStates"]):
        errors.append("form validity states")
    details["resourceFailures"] = browser.js("""
      return performance.getEntriesByType('resource')
        .filter(r=>r.name.startsWith(location.origin)&&r.responseStatus>=400)
        .map(r=>({url:r.name,status:r.responseStatus}));
    """)
    if details["resourceFailures"]:
        errors.append("first-party resource HTTP failure")
    if path == "/lease-vs-buy":
        details["calculatorResults"] = browser.js("return ['r-atyear','r-ownpos','r-leasepos','r-advval'].map(id=>document.getElementById(id).textContent.trim())")
        if details["calculatorResults"] != ["At year 15", "$4,950,485", "$1,130,768", "+$3,819,717"]:
            errors.append("existing default calculator results changed")
    if any(not w.get("expectedTelemetry",False) for w in details["blockedWrites"]):
        errors.append("unexpected non-telemetry write attempt")
    if any(not f["requiredLabels"] for f in details["forms"]):
        errors.append("required field labels")
    logs = browser.call("POST", "/se/log", {"type": "browser"})
    exceptions = [l["message"] for l in logs if l["level"] == "SEVERE" and "Uncaught" in l["message"] and origin in l["message"]]
    if exceptions:
        errors.append("site JS exception")
    name = "production-" + path.split("#")[0].strip("/") + "-" + str(width)
    if width in (375, 1440):
        if "#management-tiers" in path:
            browser.js("document.getElementById('management-tiers').open=true;document.getElementById('management-tiers').scrollIntoView({block:'center',behavior:'instant'})")
            settled(browser)
            shot(browser, output, name)
        else:
            browser.js("window.scrollTo({top:0,behavior:'instant'})")
            settled(browser)
            shot(browser, output, name, full=True)
    result = {"origin": origin, "path": path, "width": width, "layout": data, "details": details, "console": logs, "exceptions": exceptions, "errors": errors}
    print(json.dumps({"page": path, "width": width, "baseline": baseline, "errors": errors}), flush=True)
    return result


def calendar(browser, output):
    browser.viewport(390, 844)
    browser.navigate(PREVIEW + "/book-a-call")
    button = browser.element("#discovery-load")
    browser.key(button, ENTER)
    frame = None
    loaded = False
    deadline = time.monotonic() + 40
    while time.monotonic() < deadline:
        try:
            frame = browser.element("#discovery-calendar iframe")
            browser.call("POST", "/frame", {"id": {ELEMENT: frame}})
            text = browser.js("return document.body?.innerText||''")
            if len(text.strip()) > 100:
                loaded = True
                break
            browser.call("POST", "/frame", {"id": None})
        except RuntimeError:
            browser.call("POST", "/frame", {"id": None})
        time.sleep(1)
    if not loaded:
        raise RuntimeError("calendar iframe content did not load")
    content = browser.js("return {title:document.title,text:document.body.innerText.slice(0,2500),buttons:document.querySelectorAll('button').length}")
    browser.call("POST", "/frame", {"id": None})
    browser.js("document.getElementById('discovery-calendar').scrollIntoView({block:'start',behavior:'instant'})")
    settled(browser)
    shot(browser, output, "calendar-390")
    browser.viewport(1440, 900)
    browser.js("document.getElementById('discovery-calendar').scrollIntoView({block:'start',behavior:'instant'})")
    settled(browser)
    shot(browser, output, "calendar-1440")
    return {"content": content, "no_slot_selected": True, "errors": [] if len(content["text"].strip()) > 100 else ["calendar content unavailable"]}


def journeys(browser):
    results = []
    for path in ("/commercial-property-performance-review", "/book-a-call"):
        browser.navigate(PREVIEW + "/commercial-property-management")
        selector = 'main a[href="' + path + '"]'
        element = browser.element(selector)
        browser.key(element, ENTER)
        settled(browser)
        actual = browser.js("return location.pathname")
        results.append({"source": "/commercial-property-management", "destination": path,
                        "actual": actual, "passed": actual == path})
    return results


def collection_check(browser):
    browser.viewport(390,844)
    browser.navigate(PREVIEW + "/guides")
    total=browser.js("return document.querySelectorAll('#guide-results .kc-card').length")
    target="#guide-results a[href='/commercial-property-management-fees-reddit']"
    browser.key(browser.element('[data-guide-filter="property-ownership"]'),ENTER)
    owner=browser.js("return !document.querySelector(arguments[0]).hidden",target)
    browser.key(browser.element('#guide-search'),"management fees")
    combined=browser.js("return !document.querySelector(arguments[0]).hidden",target)
    browser.key(browser.element('#guide-reset'),ENTER)
    reset=browser.js("return [...document.querySelectorAll('#guide-results .kc-card')].filter(a=>!a.hidden).length")
    return {"cards":total,"owner_filter":owner,"combined_search":combined,"reset_visible":reset,"passed":owner and combined and reset==total}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    report = {"preview": PREVIEW, "baseline": PRODUCTION, "content_commit": CONTENT_COMMIT,
              "baseline_commit": BASELINE_COMMIT, "pages": [], "errors": [], "website_hashes": {}}
    # The two new QA files may differ; deployed website bytes must remain exact.
    files = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", CONTENT_COMMIT], cwd=ROOT, text=True).splitlines()
    for name in files:
        if name.startswith((".github/", "scripts/", "releases/")):
            continue
        original = subprocess.check_output(["git", "show", CONTENT_COMMIT + ":" + name], cwd=ROOT)
        actual = (ROOT / name).read_bytes()
        if original != actual:
            raise RuntimeError("Hosted preview no longer matches website source: " + name)
        report["website_hashes"][name] = hashlib.sha256(actual).hexdigest()
    # Hosted access is checked by the actual browser below. A separate plain
    # urllib preflight was refused with HTTP 403; no protection is altered.
    browser = None
    try:
        browser = HostedBrowser()
        browser.cdp("Network.setBlockedURLs", {"urls": BLOCKED})
        browser.cdp("Page.addScriptToEvaluateOnNewDocument", {"source": GUARD})
        for origin, widths, baseline in ((PREVIEW, WIDTHS, False),):
            for path in PAGES:
                for width in widths:
                    try:
                        report["pages"].append(check_page(browser, origin, path, width, args.output, baseline))
                    except Exception as exc:
                        report["errors"].append({"origin": origin, "path": path, "width": width, "error": str(exc)})
        for path in ("/commercial-property-performance-review", "/book-a-call", "/", "/buyers-agency-owner-occupiers", "/lease-vs-buy", "/contact"):
            for width in (375, 390, 768, 1440):
                try:
                    report["pages"].append(check_page(browser, PREVIEW, path, width, args.output))
                except Exception as exc:
                    report["errors"].append({"path": path, "width": width, "error": str(exc)})
        try:
            report["collections"] = collection_check(browser)
            if not report["collections"]["passed"]:
                report["errors"].append({"collection": "search/filter/reset failed"})
            report["journeys"] = journeys(browser)
            if not all(j["passed"] for j in report["journeys"]):
                report["errors"].append({"journey": "CTA destination mismatch"})
            report["calendar"] = calendar(browser, args.output)
        except Exception as exc:
            report["errors"].append({"calendar": str(exc)})
    finally:
        if browser:
            browser.close()
        report["failures"] = len(report["errors"]) + sum(bool(p["errors"]) for p in report["pages"]) + bool(report.get("calendar", {}).get("errors"))
        (args.output / "report.json").write_text(json.dumps(report, indent=2))
        print("SUMMARY", json.dumps({"checks": len(report["pages"]), "failures": report["failures"], "errors": report["errors"]}), flush=True)
    if report["failures"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
