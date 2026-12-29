#!/usr/bin/env python3
"""Read-only responsive QA for the preview pilot using runner Chrome/ChromeDriver.

Serve the exact branch's existing public HTML and assets on a loopback origin.
The only HTML transform is the existing preview Clarity removal. Restrict browser
network to loopback and the site's Google Fonts hosts; never submit any forms,
open a live calendar, or request a live private/API endpoint. No dependencies
beyond Python's stdlib and the GitHub-hosted runner's installed ChromeDriver.
"""
from __future__ import annotations

import contextlib
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import Request, build_opener, ProxyHandler


ROOT = Path(__file__).resolve().parents[1]
PILOT = (
    "/buying-equipment-hire-premises-brisbane",
    "/when-to-appoint-commercial-buyers-agent-brisbane",
)
PAGES = (*PILOT, "/", "/buyers-agency-owner-occupiers", "/guides",
         "/lease-vs-buy", "/contact", "/book-a-call")
VIEWPORTS = ((375, 812), (390, 844), (768, 1024), (1440, 900))
CLARITY = re.compile(rb"<!-- Microsoft Clarity -->\s*<script\b[^>]*>[\s\S]*?</script>", re.I)
ASSET_SUFFIXES = {".css", ".js", ".svg", ".jpg", ".jpeg", ".png", ".webp",
                  ".ico", ".woff", ".woff2", ".gif", ".avif", ".ttf"}
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"
ENTER, ESCAPE = "\ue007", "\ue00c"


class StaticPreview(BaseHTTPRequestHandler):
    """Private test mirror, never a deployed endpoint."""
    attempted_mutations = []
    missing = set()

    def log_message(self, *_args):
        pass

    def do_POST(self):
        self.attempted_mutations.append(self.path)
        self.send_error(405)

    do_PUT = do_PATCH = do_DELETE = do_POST

    def do_GET(self):
        self.serve(True)

    def do_HEAD(self):
        self.serve(False)

    def serve(self, body):
        path = unquote(urlsplit(self.path).path)
        if path in PAGES:
            file = ROOT / ("index.html" if path == "/" else path[1:] + ".html")
        else:
            file = (ROOT / path.lstrip("/")).resolve()
            if (not file.is_relative_to(ROOT) or file.suffix.lower() not in ASSET_SUFFIXES
                    or any(part.startswith(".") for part in file.relative_to(ROOT).parts)
                    or file.relative_to(ROOT).parts[0] in {"functions", "scripts", "releases", "api"}):
                self.send_error(404)
                return
        if not file.is_file():
            self.missing.add(path)
            self.send_error(404)
            return
        data = file.read_bytes()
        if file.suffix == ".html":
            data = CLARITY.sub(b"", data, count=1)
        mime = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", mime + ("; charset=utf-8" if mime.startswith("text/") else ""))
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Robots-Tag", "noindex")
        self.end_headers()
        if body:
            with contextlib.suppress(BrokenPipeError, ConnectionResetError):
                self.wfile.write(data)


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


class Browser:
    """Tiny W3C WebDriver client for the installed runner browser."""
    def __init__(self):
        self.port = free_port()
        self.opener = build_opener(ProxyHandler({}))
        self.session = None
        driver = shutil.which("chromedriver")
        if not driver and os.getenv("CHROMEWEBDRIVER"):
            driver = str(Path(os.environ["CHROMEWEBDRIVER"]) / "chromedriver")
        if not driver or not Path(driver).is_file():
            raise RuntimeError("ChromeDriver is not preinstalled on runner")
        self.output = tempfile.TemporaryFile()
        self.process = subprocess.Popen(
            [driver, f"--port={self.port}"], stdout=self.output, stderr=subprocess.STDOUT
        )
        try:
            deadline = time.monotonic() + 10
            while True:
                try:
                    self.call("GET", "/status", session=False)
                    break
                except (URLError, OSError):
                    if self.process.poll() is not None or time.monotonic() > deadline:
                        raise RuntimeError("ChromeDriver did not start")
                    time.sleep(.1)
            binary = shutil.which("google-chrome") or shutil.which("chromium")
            if not binary:
                raise RuntimeError("Chrome binary is not preinstalled on runner")
            result = self.call("POST", "/session", {
                "capabilities": {"alwaysMatch": {
                    "browserName": "chrome", "pageLoadStrategy": "normal",
                    "goog:loggingPrefs": {"browser": "ALL"},
                    "goog:chromeOptions": {"binary": binary, "args": [
                        "--headless=new", "--disable-dev-shm-usage", "--no-first-run",
                        "--no-default-browser-check", "--disable-background-networking",
                        "--disable-renderer-backgrounding",
                        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, "
                        "EXCLUDE 127.0.0.1, EXCLUDE fonts.googleapis.com, EXCLUDE fonts.gstatic.com",
                    ]},
                }},
            }, session=False)
            self.session = result["sessionId"]
            print("Runner Chrome", result.get("capabilities", {}).get("browserVersion"), flush=True)
            self.call("POST", "/timeouts", {"pageLoad": 30000, "script": 15000})
            self.cdp("Network.enable", {})
            self.cdp("Network.setBlockedURLs", {"urls": [
                "*://*.googletagmanager.com/*", "*://*.google-analytics.com/*",
                "*://*.facebook.net/*", "*://*.facebook.com/*",
                "*://*.clarity.ms/*", "*://*.cloudflareinsights.com/*",
                "*://*.leadconnectorhq.com/*", "*://*.web3forms.com/*",
            ]})
        except Exception:
            self.close()
            raise

    def call(self, method, path, data=None, session=True):
        prefix = f"/session/{self.session}" if session else ""
        r = Request(f"http://127.0.0.1:{self.port}{prefix}{path}",
                    data=None if data is None else json.dumps(data).encode(),
                    headers={"Content-Type": "application/json"}, method=method)
        try:
            with self.opener.open(r, timeout=40) as response:
                value = json.load(response).get("value")
        except HTTPError as error:
            value = json.loads(error.read()).get("value", {})
            raise RuntimeError(f"WebDriver {path}: {value.get('message', value.get('error'))}") from error
        return value

    def cdp(self, command, params):
        return self.call("POST", "/goog/cdp/execute", {"cmd": command, "params": params})

    def js(self, script, *args):
        return self.call("POST", "/execute/sync", {"script": script, "args": args})

    def element(self, selector):
        return self.call("POST", "/element", {"using": "css selector", "value": selector})[ELEMENT]

    def key(self, element, key):
        self.call("POST", f"/element/{element}/value", {"text": key})

    def viewport(self, width, height):
        self.cdp("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 1,
            "mobile": False, "screenWidth": width, "screenHeight": height,
        })

    def navigate(self, url):
        self.call("POST", "/url", {"url": url})
        # Wait for the site's real font loading (external tracking is blocked).
        self.call("POST", "/execute/async", {"script":
            "const done=arguments[arguments.length-1]; "
            "Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,5000))]).then(()=>done(true));",
            "args": []})

    def evidence(self, name, width, height):
        # Compact screenshots of public pages only, for visual review in job log.
        y = self.js("return window.scrollY")
        data = self.cdp("Page.captureScreenshot", {
            "format": "jpeg", "quality": 42, "captureBeyondViewport": False,
            "clip": {"x": 0, "y": y, "width": width, "height": height,
                     "scale": min(1, 560 / width)},
        })["data"]
        print(f"RC_QA_IMAGE {name} {data}", flush=True)

    def close(self):
        if self.session:
            with contextlib.suppress(Exception):
                self.call("DELETE", "")
        self.process.terminate()
        try:
            self.process.wait(timeout=4)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.output.close()


LAYOUT = """
const main=document.querySelector('main');
const rect=e=>e.getBoundingClientRect();
const visible=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
const tables=[...main.querySelectorAll('table')].map(t=>{
  const wrap=t.closest('.tr-table-wrap')||t.parentElement;
  const b=rect(t),w=rect(wrap);
  const ox=getComputedStyle(wrap).overflowX;
  return {columns:t.querySelector('tr')?.cells.length,
          width:Math.round(b.width),container:Math.round(w.width),
          accessibleOverflow:wrap.scrollWidth<=wrap.clientWidth+2||['auto','scroll'].includes(ox),
          visible:visible(t)};
});
return {viewport:innerWidth, height:innerHeight, docWidth:document.documentElement.scrollWidth,
        h1:document.querySelector('h1')?.innerText.trim(),
        h1Count:main.querySelectorAll('h1').length,
        tables, faqs:main.querySelectorAll('details').length,
        bookingLinks:main.querySelectorAll('a[href="/book-a-call"]').length,
        forms:main.querySelectorAll('form').length,
        brokenImages:[...main.querySelectorAll('img')].filter(i=>i.complete&&!i.naturalWidth&&visible(i)).map(i=>i.getAttribute('src')),
        fonts:document.fonts.status,
        fontFaces:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),
        css:[...document.styleSheets].filter(s=>s.href&&s.href.startsWith(location.origin)).length,
        nav:visible(document.querySelector('.site-nav'))};
"""


def check_page(browser, origin, path, width, height):
    browser.viewport(width, height)
    browser.navigate(origin + path)
    # Wait for the original reveal-on-scroll transition, without overriding site CSS.
    # A snapshot taken while the heading is fading in is not a valid visual reference.
    visible_heading = browser.call("POST", "/execute/async", {"script": """
        const done=arguments[arguments.length-1], start=performance.now();
        function check() {
          const heading=document.querySelector('main h1');
          let opacity=1;
          for(let el=heading;el;el=el.parentElement) opacity*=Number(getComputedStyle(el).opacity);
          if(heading && opacity>=0.99) done(true);
          else if(performance.now()-start>=5500) done(false);
          else setTimeout(check,100);
        }
        check();
        """, "args": []})
    data = browser.js(LAYOUT)
    failures = []
    def require(condition, reason):
        if not condition:
            failures.append(reason)
    require(data["viewport"] == width and data["height"] == height, "viewport mismatch")
    require(data["docWidth"] <= width + 1, "document horizontal overflow")
    require(bool(data["h1"]) and data["h1Count"] == 1, "main heading missing or ambiguous")
    require(visible_heading, "main heading did not finish reveal transition")
    require(data["css"] > 0, "local CSS not loaded")
    require(not data["brokenImages"], "broken main images")
    require(all(t["accessibleOverflow"] for t in data["tables"]), "clipped table wrapper")
    if path in PILOT:
        require(len(data["tables"]) == 5 and data["faqs"] == 10, "guide structures missing")
        require(data["bookingLinks"] == 2 and data["forms"] == 1, "guide conversion paths missing")
        browser.evidence(f"{path[1:]}-{width}-hero", width, height)
    elif width == 390:
        browser.evidence(f"{path.strip('/') or 'home'}-{width}-hero", width, height)

    if width <= 1180:
        toggle = browser.element(".nav-toggle")
        require(browser.js("return document.querySelector('.nav-toggle').offsetWidth>0"), "mobile toggle hidden")
        browser.key(toggle, ENTER)
        require(browser.js("return document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='true' && document.querySelector('.site-nav').contains(document.activeElement)"), "mobile menu did not open/focus")
        active = browser.call("GET", "/element/active")[ELEMENT]
        browser.key(active, ESCAPE)
        require(browser.js("return document.querySelector('.nav-toggle').getAttribute('aria-expanded')==='false' && document.activeElement===document.querySelector('.nav-toggle')"), "menu Escape/focus regression")
    else:
        require(data["nav"], "desktop nav hidden")

    if path in PILOT:
        faq = browser.element("main details summary")
        browser.key(faq, ENTER)
        require(browser.js("return document.querySelector('main details').open"), "FAQ keyboard did not open")
        browser.key(faq, ENTER)
        require(not browser.js("return document.querySelector('main details').open"), "FAQ keyboard did not close")
        # Inspect a representative table in its column at every viewport.
        browser.js("document.querySelector('main table').scrollIntoView({block:'center',behavior:'instant'});")
        browser.evidence(f"{path[1:]}-{width}-table", width, height)
    if path == "/lease-vs-buy":
        results = browser.js("return ['r-atyear','r-ownpos','r-leasepos','r-advval'].map(id=>document.getElementById(id).textContent.trim())")
        require(results == ["At year 15", "$4,950,485", "$1,130,768", "+$3,819,717"],
                f"default calculator output differs: {results}")
    if path == "/book-a-call":
        require(browser.js("return [...document.querySelectorAll('main button')].some(b=>b.textContent.includes('Show available times'))"), "calendar load control missing")
    try:
        logs = browser.call("POST", "/se/log", {"type": "browser"})
    except RuntimeError:
        logs = browser.call("POST", "/log", {"type": "browser"})
    # External telemetry is deliberately blocked; record only local JS errors.
    local_errors = [l["message"][:300] for l in logs if l["level"] == "SEVERE"
                    and origin in l["message"] and "Uncaught" in l["message"]]
    require(not local_errors, f"local JS exceptions: {local_errors}")
    summary = {"page": path, "width": width, "height": height,
               "document_width": data["docWidth"], "tables": len(data["tables"]),
               "faqs": data["faqs"], "forms": data["forms"], "fonts": data["fontFaces"],
               "overflow": max(0, data["docWidth"] - width), "failures": failures}
    print("RC_QA_RESULT " + json.dumps(summary, ensure_ascii=False), flush=True)
    return failures


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), StaticPreview)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    browser = None
    failed = []
    try:
        browser = Browser()
        origin = f"http://127.0.0.1:{server.server_address[1]}"
        for width, height in VIEWPORTS:
            for path in PAGES:
                try:
                    failures = check_page(browser, origin, path, width, height)
                except Exception as exc:
                    failures = [str(exc)]
                    print("RC_QA_RESULT " + json.dumps({"page":path,"width":width,"height":height,"failures":failures}), flush=True)
                if failures:
                    failed.append((path, width, failures))
        if StaticPreview.attempted_mutations:
            failed.append(("unexpected local write requests", 0, StaticPreview.attempted_mutations))
        if StaticPreview.missing - {"/favicon.ico"}:
            failed.append(("missing local assets", 0, sorted(StaticPreview.missing - {"/favicon.ico"})))
        print("RC_QA_SUMMARY " + json.dumps({"checks": len(PAGES)*len(VIEWPORTS),
              "failures": failed, "write_requests": len(StaticPreview.attempted_mutations)}, ensure_ascii=False), flush=True)
    finally:
        if browser:
            browser.close()
        server.shutdown()
        server.server_close()
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
