#!/usr/bin/env python3
"""Read-only property management evidence pilot QA on immutable preview.

Reuses the existing management QA browser and side-effect guards.
No submissions, analytics, calendar slot selections or client information.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess

import check_management_owner_preview as qa

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = "https://4f4d3543.represent-commercial.pages.dev"
PRODUCTION = "https://represent.au"
CONTENT_COMMIT = "15aa62dd7ea878afd67e74cf705b6307dba04c9f"
BASELINE_COMMIT = "ec8b1ebb9aa6e68f5d09aeb50524dad85068e37b"
PATH = "/commercial-property-management"
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440)
PROTECTED = ("/", "/tenant-representation", "/buyers-agency-owner-occupiers",
             "/lease-vs-buy", "/contact", "/book-a-call",
             "/commercial-property-performance-review")
ALLOWED_CONTENT_CHANGES = {"commercial-property-management.html", "llms.txt"}
QA_FILES = {"scripts/check_management_evidence_preview.py",
            ".github/workflows/management-evidence-preview-qa.yml"}

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def verify_source():
    changed = set(git("diff", "--name-only", BASELINE_COMMIT, CONTENT_COMMIT).decode().splitlines())
    if changed != ALLOWED_CONTENT_CHANGES:
        raise RuntimeError("Content changed outside approved pilot: " + repr(changed))
    added = set(git("diff", "--name-only", CONTENT_COMMIT, "HEAD").decode().splitlines())
    if added != QA_FILES:
        raise RuntimeError("Hosted preview differs from checkout outside validation files: " + repr(added))
    for name in git("ls-tree", "-r", "--name-only", CONTENT_COMMIT).decode().splitlines():
        if git("show", CONTENT_COMMIT + ":" + name) != (ROOT / name).read_bytes():
            raise RuntimeError("Hosted preview bytes differ: " + name)

def check_evidence(browser, width, output):
    data = browser.js("""
      const report=document.getElementById('example-owner-report');
      const evidence=document.getElementById('management-owner-side-experience');
      const table=report?.querySelector('table');
      const box=table?.getBoundingClientRect();
      const outside=box ? box.left<0||box.right>innerWidth+1 : true;
      const cards=[...evidence?.querySelectorAll('article')||[]].map(a=>({
        role:a.querySelector('.pm-role')?.innerText.trim(),
        href:a.querySelector('a')?.getAttribute('href'),
        width:a.getBoundingClientRect().width,
        overflow:a.scrollWidth>a.clientWidth+2}));
      return {canonical:document.querySelector('link[rel=canonical]')?.href,
        disclaimer:report?.querySelector('#example-owner-report-disclaimer')?.innerText,
        caption:table?.caption?.innerText,
        values:[...table?.querySelectorAll('tbody td')||[]].map(td=>td.innerText.trim()),
        rowHeadings:table?.querySelectorAll('tbody th[scope=row]').length,
        columnHeadings:table?.querySelectorAll('thead th[scope=col]').length,
        tableOutsideViewport:outside,
        tableCellsClipped:[...table?.querySelectorAll('th,td')||[]].some(e=>e.scrollWidth>e.clientWidth+2),
        expense:report?.querySelector('.pm-report-expense')?.innerText,
        actions:report?.querySelectorAll('.pm-report-actions li').length,
        disclaimerVisible:!!report?.querySelector('#example-owner-report-disclaimer')?.getClientRects().length,
        evidenceText:evidence?.innerText, cards,
        reportLinks:[...report?.querySelectorAll('a')||[]].map(a=>a.getAttribute('href')),
        heading:report?.querySelector('h2')?.innerText,
        ids:[...document.querySelectorAll('[id]')].map(e=>e.id)};
    """)
    errors=[]
    def require(condition, message):
        if not condition:
            errors.append(message)
    require(data.get("canonical") == PRODUCTION+PATH, "incorrect management canonical")
    require(data.get("disclaimerVisible") and "fictional" in (data.get("disclaimer") or ""), "fictional disclaimer missing")
    require("AUD excluding GST" in (data.get("caption") or ""), "money basis unclear")
    require(data.get("values") == ["$1,000", "$12,000", "$2,000", "$14,300", "$700"], "example values changed")
    require(data.get("rowHeadings")==5 and data.get("columnHeadings")==2, "missing accessible table headings")
    require(not data.get("tableOutsideViewport") and not data.get("tableCellsClipped"), "report table clipped")
    require("separate from the tenant ledger" in (data.get("expense") or ""), "expenses conflated with arrears")
    require(data.get("actions")==3, "owner action items missing")
    require("not current Represent Commercial property management client outcomes" in (data.get("evidenceText") or ""), "role disclaimer missing")
    require([c.get("href") for c in data["cards"]] == ["/case-studies#stafford", "/case-studies#west-end", "/case-studies#spring-hill"], "incorrect evidence anchors")
    require([c.get("role") for c in data["cards"]] == ["Owner-side project personally led by Nick", "Prior owner-side role", "Prior owner-side role"], "public role labels inaccurate")
    require(not any(c["overflow"] for c in data["cards"]), "evidence cards overflow")
    require(data.get("reportLinks") == ["/commercial-property-performance-review"], "report review route altered")
    require(len(data["ids"])==len(set(data["ids"])), "duplicate HTML IDs")
    if width in (375,1440):
        for identifier in ("example-owner-report", "management-owner-side-experience"):
            browser.js("document.getElementById(arguments[0]).scrollIntoView({block:'start',behavior:'instant'})",identifier)
            qa.settled(browser)
            qa.shot(browser, output, identifier+"-"+str(width))
    return {"width": width, "data": data, "errors": errors}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    verify_source()
    qa.PREVIEW=PREVIEW
    report={"preview":PREVIEW,"content_commit":CONTENT_COMMIT,"baseline_commit":BASELINE_COMMIT,
            "pages":[],"evidence":[],"errors":[]}
    browser=None
    try:
        browser=qa.HostedBrowser()
        browser.cdp("Network.setBlockedURLs",{"urls":qa.BLOCKED})
        browser.cdp("Page.addScriptToEvaluateOnNewDocument",{"source":qa.GUARD})
        for width in (375,1440):
            report["pages"].append(qa.check_page(browser,PRODUCTION,PATH,width,args.output,True))
        for width in WIDTHS:
            report["pages"].append(qa.check_page(browser,PREVIEW,PATH,width,args.output))
            result=check_evidence(browser,width,args.output)
            report["evidence"].append(result)
            print(json.dumps({"evidence_width":width,"errors":result["errors"]}),flush=True)
        for path in PROTECTED:
            for width in (375,390,768,1440):
                report["pages"].append(qa.check_page(browser,PREVIEW,path,width,args.output))
        report["journeys"]=qa.journeys(browser)
        if not all(j["passed"] for j in report["journeys"]):
            report["errors"].append("existing review or booking route mismatch")
        report["calendar"]=qa.calendar(browser,args.output)
    except Exception as exc:
        report["errors"].append(str(exc))
    finally:
        if browser:
            browser.close()
        report["failures"]=len(report["errors"])+sum(bool(p["errors"]) for p in report["pages"])+sum(bool(e["errors"]) for e in report["evidence"])+bool(report.get("calendar",{}).get("errors"))
        (args.output/"report.json").write_text(json.dumps(report,indent=2))
        print("SUMMARY",json.dumps({"pages":len(report["pages"]),"evidence":len(report["evidence"]),"failures":report["failures"],"errors":report["errors"]}),flush=True)
    return int(report["failures"]>0)

if __name__=="__main__":
    raise SystemExit(main())
