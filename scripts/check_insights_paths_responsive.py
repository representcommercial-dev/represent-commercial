"""Read-only Chromium and WebKit checks for the Insights decision shortlists."""
import json
import os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from check_guide_directory_responsive import Handler, WIDTHS
from test_insights_paths import EXPECTED, ROOT

OUT = Path(os.environ.get("INSIGHTS_QA_OUTPUT", "/tmp/rc-insights-paths-qa"))
CHECK = """() => {
 const errors=[], width=innerWidth, groups=[...document.querySelectorAll('[data-insights-path]')];
 if(document.documentElement.scrollWidth>width+2) errors.push('Page overflows viewport');
 for(const group of groups) {
   const g=group.getBoundingClientRect();
   const links=[...group.querySelectorAll('li a')];
   let previous=null;
   for(const a of links) {
     const r=a.getBoundingClientRect(), range=document.createRange();range.selectNodeContents(a);
     if(r.left<g.left-1||r.right>g.right+1||r.right>width+1||r.height<43.9||r.width<=0) errors.push('Link target bounds: '+a.textContent);
     for(const b of range.getClientRects()) if(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1)errors.push('Clipped text: '+a.textContent);
     if(width<=620&&previous&&r.top<previous.bottom-1)errors.push('Mobile row overlap: '+a.textContent);
     previous=r;
   }
   for(let i=0;i<links.length;i++) for(let j=i+1;j<links.length;j++){
      const a=links[i].getBoundingClientRect(),b=links[j].getBoundingClientRect();
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)errors.push('Overlapping links');
   }
 }
 return errors;
}"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    fonts = (ROOT / "assets/fonts/rc-local-fonts.v1.css").read_text()
    def route(r):
        if r.request.url.startswith(origin + "/") and r.request.method in ("GET", "HEAD"):
            r.continue_()
        elif r.request.url.startswith("https://fonts.googleapis.com/"):
            r.fulfill(status=200, content_type="text/css", body=fonts)
        else:
            r.abort()
    results = []
    try:
        with sync_playwright() as pw:
            for engine in os.environ.get("INSIGHTS_QA_ENGINES", "chromium,webkit").split(","):
                executable = os.environ.get("INSIGHTS_" + engine.upper() + "_EXECUTABLE")
                browser = getattr(pw, engine).launch(**({"executable_path": executable} if executable else {}))
                try:
                    for width in WIDTHS:
                        mobile = width <= 430
                        context = browser.new_context(viewport={"width": width, "height": 844 if mobile else 1000},
                            is_mobile=mobile, has_touch=mobile, device_scale_factor=1, service_workers="block")
                        context.route("**/*", route)
                        page = context.new_page()
                        assert page.goto(origin + "/insights", wait_until="domcontentloaded").ok
                        page.evaluate("document.fonts.ready")
                        assert not page.evaluate(CHECK), page.evaluate(CHECK)
                        for key, expected in EXPECTED.items():
                            group = page.locator(f'[data-insights-path="{key}"]')
                            links = group.locator("li a")
                            assert [(a.get_attribute("href"), a.inner_text()) for a in links.all()] == expected
                            # Keyboard focus and tab order across every shortlist.
                            links.first.focus()
                            for i, a in enumerate(links.all()):
                                assert a.evaluate("e => document.activeElement === e"), (key, i)
                                assert a.evaluate("e => getComputedStyle(e).outlineStyle !== 'none' && parseFloat(getComputedStyle(e).outlineWidth) >= 2"), (key, i)
                                if i < len(expected) - 1:
                                    page.keyboard.press("Tab")
                        if width in [393, 1440]:
                            page.locator("#start").screenshot(path=str(OUT / f"{engine}-{width}-decisions.png"))
                            page.locator("#owners").screenshot(path=str(OUT / f"{engine}-{width}-owners.png"))
                        results.append({"engine":engine,"width":width,"links":sum(map(len, EXPECTED.values())),"status":"PASS"})
                        print(json.dumps(results[-1]),flush=True)
                        context.close()
                    context = browser.new_context(java_script_enabled=False, viewport={"width":393,"height":844})
                    context.route("**/*", route)
                    page = context.new_page()
                    page.goto(origin + "/insights")
                    assert page.locator("[data-insights-path] li a").count() == sum(map(len, EXPECTED.values()))
                    assert page.locator("[data-insights-path] li a").filter(visible=True).count() == sum(map(len, EXPECTED.values()))
                    context.close()
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()
        (OUT / "results.json").write_text(json.dumps(results,indent=2))
    print(f"PASS: {len(results)} browser/viewport combinations, keyboard focus, 23 links, and no-JavaScript fallback.")


if __name__ == "__main__":
    main()
