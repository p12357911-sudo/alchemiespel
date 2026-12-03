#!/usr/bin/env python3
"""Lijst stoffen die niet als moleculaire recept-invoer voorkomen (kernreacties tellen niet)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "file:///workspace/alchemiespel/index.html"

def boot(pg):
    pg.goto(URL)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_timeout(300)
    if pg.evaluate("()=>{const e=document.getElementById('toestemming'); return e && getComputedStyle(e).display!=='none'}"):
        pg.click("#toest-nee")
        pg.click("#toest-code-ok")
        pg.wait_for_timeout(200)

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page()
        boot(pg)
        audit = pg.evaluate("()=>auditRecepten()")
        b.close()
    print("moleculaire recepten:", audit["molRecepten"])
    print("\nElementen zonder moleculaire invoer (%d):" % len(audit["elementZonderMol"]))
    print(", ".join(audit["elementZonderMol"]))
    print("\nAlle items zonder moleculaire invoer (%d):" % len(audit["geenMolInput"]))
    print(", ".join(audit["geenMolInput"]))
    print("\nItems die in geen enkel recept als invoer staan (%d):" % len(audit["geenInput"]))
    print(", ".join(audit["geenInput"]) or "(geen)")
    return audit

if __name__ == "__main__":
    main()
