"""Browser QA with the existing isolated runner Chrome harness; never contact a live calendar."""
import json
import time
from http.server import ThreadingHTTPServer
from threading import Thread

from check_markdown_pilot_responsive import (
    Browser, StaticPreview, VIEWPORTS, ENTER, check_page,
)

CALENDAR = "https://api.leadconnectorhq.com/widget/booking/VKQj045GbpNxvyfeCvTr"
DETAILED = """
const section=document.querySelector('#discovery-brief');
const data=JSON.parse(document.querySelector('#rc-discovery-brief').textContent);
const fields=[...section.querySelectorAll('li[data-brief-field]')].map(el=>({
  id:el.dataset.briefField,text:el.innerText.trim()
}));
const rect=sel=>{
 const r=document.querySelector(sel).getBoundingClientRect();
 return [r.x+window.scrollX,r.y+window.scrollY,r.width,r.height].map(n=>Math.round(n*100)/100);
};
const selectors=['.booking-intro','.booking-card','#discovery-load','.booking-aside > h2',
                 '.booking-aside > p:first-of-type'];
const before=selectors.map(rect);
const layout={ width:document.documentElement.scrollWidth, section:rect('#discovery-brief'),
  heading:section.querySelector('h2').innerText.trim(),
  activeElements:section.querySelectorAll('input,textarea,button,form,a,iframe,select').length,
  iframeCount:document.querySelectorAll('iframe').length,
  calendar:document.querySelector('a[data-discovery-call="calendar-fallback"]').href,
  optional:data.brief.optional, auto:data.automatic_submission, readOnly:data.read_only,
  parity:fields.length===7&&fields.every((field,i)=>field.id===data.brief.fields[i].id&&
          field.text===data.brief.fields[i].label+': '+data.brief.fields[i].description&&
          !data.brief.fields[i].required),
  headingParity:section.querySelector('h2').textContent.trim()===data.brief.heading,
  data:!!data, visible:!!section.offsetHeight&&getComputedStyle(section).display!=='none' };
section.remove();
document.querySelector('#rc-discovery-brief').remove();
const after=selectors.map(rect);
layout.bookingGeometryUnchanged=before.every((r,i)=>r.every((v,j)=>Math.abs(v-after[i][j])<=1));
return layout;
"""


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), StaticPreview)
    Thread(target=server.serve_forever, daemon=True).start()
    browser = None
    failures = []
    checks = 0
    try:
        browser = Browser()
        origin = f"http://127.0.0.1:{server.server_address[1]}"
        # The harness denies all non-approved DNS; explicitly block both calendar hosts.
        browser.cdp("Network.setBlockedURLs", {"urls": [
            "*://*.googletagmanager.com/*", "*://*.google-analytics.com/*",
            "*://*.facebook.net/*", "*://*.facebook.com/*", "*://*.clarity.ms/*",
            "*://*.cloudflareinsights.com/*", "*://*.leadconnectorhq.com/*",
            "*://*.msgsndr.com/*", "*://*.web3forms.com/*",
        ]})
        for width, height in VIEWPORTS:
            try:
                # Reuse the existing navigation, font, JS, overflow and CTA assertions.
                assert not check_page(browser, origin, "/book-a-call", width, height)
                browser.js("document.querySelector('#discovery-brief').scrollIntoView({block:'start',behavior:'instant'});")
                browser.evidence(f"discovery-brief-{width}", width, height)
                browser.js("window.scrollTo({top:0,left:0,behavior:'instant'});")
                detail = browser.js(DETAILED)
                assert detail["width"] <= width + 1, detail
                assert detail["visible"] and detail["section"][2] <= width, detail
                assert detail["headingParity"] and detail["parity"] and detail["data"], detail
                assert not detail["activeElements"] and not detail["iframeCount"], detail
                assert detail["calendar"] == CALENDAR, detail
                assert detail["optional"] and not detail["auto"] and detail["readOnly"], detail
                assert detail["bookingGeometryUnchanged"], detail
                checks += 1
                # Reload normal source; exercise keyboard fallback with calendar vendor blocked.
                browser.navigate(origin + "/book-a-call")
                browser.key(browser.element("#discovery-load"), ENTER)
                deadline = time.monotonic() + 8
                while time.monotonic() < deadline:
                    status = browser.js("return document.querySelector('#discovery-status').innerText")
                    if "could not load" in status:
                        break
                    time.sleep(.15)
                assert "could not load" in status, status
                assert browser.js("return !document.querySelector('#discovery-load').disabled && document.activeElement.id==='discovery-status' && !document.querySelector('iframe')")
                assert browser.js("return document.querySelector('a[data-discovery-call=calendar-fallback]').href") == CALENDAR
                checks += 1
                print("DISCOVERY_QA_RESULT " + json.dumps({"width": width, "detail": detail,
                      "keyboardFallback": True, "network": "vendor blocked, no live booking"}), flush=True)
            except Exception as exc:
                failures.append({"width": width, "reason": str(exc)})
        if StaticPreview.attempted_mutations:
            failures.append({"writes": StaticPreview.attempted_mutations})
        if StaticPreview.missing - {"/favicon.ico"}:
            failures.append({"missing": sorted(StaticPreview.missing - {"/favicon.ico"})})
    finally:
        if browser:
            browser.close()
        server.shutdown()
        server.server_close()
    print("DISCOVERY_QA_SUMMARY " + json.dumps({"checks_passed": checks, "expected": 8,
          "failures": failures, "write_requests": len(StaticPreview.attempted_mutations)}), flush=True)
    if failures or checks != 8:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
