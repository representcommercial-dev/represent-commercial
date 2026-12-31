"""Read-only, isolated WebKit/Chromium guide directory filter and layout checks."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("GUIDE_QA_OUTPUT", "/tmp/rc-guide-directory-qa"))
WIDTHS = (320, 375, 390, 393, 430, 768, 1440)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        result = Path(super().translate_path(path))
        if result.is_dir():
            return str(result / "index.html")
        if not result.exists() and result.with_suffix(".html").exists():
            return str(result.with_suffix(".html"))
        return str(result)

    def do_POST(self):
        self.send_error(405)

    do_PUT = do_PATCH = do_DELETE = do_POST


BOUNDS = """() => {
 const errors=[], width=innerWidth;
 if(document.documentElement.scrollWidth>width+2)errors.push('page overflow');
 const visible=e=>e.getClientRects().length>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden';
 for(const e of document.querySelectorAll('#guide-subject-tools button,#guide-search,#guide-results .kc-card:not([hidden]),#guide-subject-count')){
   if(!visible(e))continue;
   const r=e.getBoundingClientRect();
   if(r.left<-2||r.right>width+2||e.scrollWidth>e.clientWidth+2)errors.push('control/card overflow: '+e.textContent.trim().slice(0,70));
   if(e.matches('button,input')&&r.height<44)errors.push('small control: '+e.textContent.trim());
   if(e.matches('button,.kc-card')) {
     const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
     let node;
     while(node=walker.nextNode()){
       if(!node.textContent.trim()||!visible(node.parentElement))continue;
       const range=document.createRange();range.selectNodeContents(node);
       for(const box of range.getClientRects())if(box.width>0&&(box.left<r.left-2||box.right>r.right+2||box.top<r.top-2||box.bottom>r.bottom+2))errors.push('clipped text: '+node.textContent.trim().slice(0,70));
     }
   }
 }
 return [...new Set(errors)];
}"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    fonts = (ROOT / "assets/fonts/rc-local-fonts.v1.css").read_text()
    fonts = fonts.replace("url('/assets/", f"url('{origin}/assets/").replace('url("/assets/', f'url("{origin}/assets/').replace('url(/assets/', f'url({origin}/assets/')
    results = []
    def route(r):
        if r.request.url.startswith(origin + "/") and r.request.method in ("GET", "HEAD"):
            r.continue_()
        elif r.request.url.startswith("https://fonts.googleapis.com/"):
            r.fulfill(status=200, content_type="text/css", body=fonts)
        else:
            r.abort()
    try:
        with sync_playwright() as p:
            for engine in ("webkit", "chromium"):
                browser = getattr(p, engine).launch()
                try:
                    for width in WIDTHS:
                        mobile = width <= 430
                        context = browser.new_context(viewport={"width": width, "height": 844 if mobile else 1000},
                            is_mobile=mobile, has_touch=mobile, device_scale_factor=1, service_workers="block")
                        context.route("**/*", route)
                        page = context.new_page()
                        response = page.goto(origin + "/guides", wait_until="domcontentloaded")
                        assert response and response.ok
                        page.evaluate("document.fonts.ready")
                        cards = page.locator("#guide-results [data-guide-subject]")
                        total = cards.count()
                        assert total >= 59
                        assert page.locator("#guide-subject-count").inner_text() == f"Showing all {total} guides."
                        assert cards.filter(visible=True).count() == total
                        buttons = page.locator("[data-guide-filter]")
                        assert buttons.count() == 8
                        record = {"engine": engine, "width": width, "total": total}
                        for b in buttons.all():
                            subject = b.get_attribute("data-guide-filter")
                            expected = total
                            # CSS selector scoped to the results, independent of the filter implementation.
                            if subject != "all":
                                expected = page.locator(f'#guide-results [data-guide-subject="{subject}"]').count()
                            b.click()
                            assert b.get_attribute("aria-pressed") == "true"
                            assert page.locator('[data-guide-filter][aria-pressed="true"]').count() == 1
                            assert page.locator("#guide-results [data-guide-subject]:not([hidden])").count() == expected
                            label = b.inner_text().strip().lower()
                            if subject != "all":
                                noun = "guide" if expected == 1 else "guides"
                                assert page.locator("#guide-subject-count").inner_text() == f"Showing {expected} {noun} in {label}."
                            assert not page.evaluate(BOUNDS), page.evaluate(BOUNDS)
                            record[subject] = expected
                        management = page.locator('[data-guide-filter="property-management"]')
                        management.click()
                        assert record["property-management"] >= 15
                        assert record["property-ownership"] >= 3
                        assert page.locator('a[href="/managing-retail-property-brisbane"]').filter(visible=True).count() == 1
                        if width in (393, 1440):
                            page.locator("#guide-subject-tools").screenshot(path=str(OUT / f"{engine}-{width}-filters.png"))
                        search = page.locator("#guide-search")
                        search.fill("retail")
                        assert page.locator('a[href="/managing-retail-property-brisbane"]').filter(visible=True).count() == 1
                        assert page.locator("#guide-results [data-guide-subject]:not([hidden]):not([data-guide-subject='property-management'])").count() == 0
                        assert 'matching “retail”' in page.locator("#guide-subject-count").inner_text()
                        search.fill("zzzznonsenseguide")
                        assert page.locator("#guide-empty").is_visible()
                        assert page.locator("#guide-results [data-guide-subject]:not([hidden])").count() == 0
                        search.press("Escape")
                        assert search.input_value() == ""
                        assert management.get_attribute("aria-pressed") == "true"
                        assert page.locator("#guide-results [data-guide-subject]:not([hidden])").count() == record["property-management"]
                        page.locator("#guide-reset").click()
                        assert page.locator('[data-guide-filter="all"]').get_attribute("aria-pressed") == "true"
                        assert page.locator("#guide-subject-count").inner_text() == f"Showing all {total} guides."
                        assert search.evaluate("e=>document.activeElement===e")
                        assert not page.evaluate(BOUNDS), page.evaluate(BOUNDS)
                        results.append(record)
                        print(json.dumps(record), flush=True)
                        context.close()
                    context = browser.new_context(java_script_enabled=False, viewport={"width":393,"height":844})
                    context.route("**/*", route)
                    page = context.new_page()
                    page.goto(origin + "/guides")
                    assert page.locator("#guide-results [data-guide-subject]:not([hidden])").count() == total
                    assert not page.locator("#guide-subject-tools").is_visible()
                    context.close()
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()
        (OUT / "results.json").write_text(json.dumps(results, indent=2))
    print(f"PASS: {len(results)} engine/viewport combinations; all subjects, combined search, no results, keyboard reset, no-JS guide inventory and clipping checks.")


if __name__ == "__main__":
    main()
