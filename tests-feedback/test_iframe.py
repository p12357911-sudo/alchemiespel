
import sys
from playwright.sync_api import sync_playwright
BASE="http://127.0.0.1:8931/"
OUT="/workspace/feedback-knoppen-work/screens/"
with sync_playwright() as p:
    for name,launch,dev in [("chrome",lambda: p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--headless=new","--no-sandbox"]),None),("iphone-webkit",lambda: p.webkit.launch(),"iPhone 13")]:
        b=launch(); kw=dict(p.devices[dev]) if dev else dict(viewport={"width":1280,"height":800})
        ctx=b.new_context(**kw); pg=ctx.new_page(); errs=[]; posts=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        pg.route("**/docs.google.com/**", lambda r: (posts.append(r.request.post_data), r.fulfill(status=200,body="ok")))
        pg.goto(BASE+"index.html?test=1"); pg.wait_for_timeout(1500)
        # mixing smoke: klik twee stoffen in lijst naar slot
        pg.click("#zij-tab-dans"); pg.wait_for_timeout(2500)
        fr=[f for f in pg.frames if "dans-proefje" in f.url]
        print(name,"frames",len(fr), "bar in iframe:", fr[0].locator(".fbk-bar").count() if fr else None)
        if fr:
            fr[0].locator(".fbk-bar").scroll_into_view_if_needed(); fr[0].click(".fbk-up"); pg.wait_for_timeout(300)
            print(name,"popup in iframe:", fr[0].locator(".fbk-kaart").count())
            pg.screenshot(path=OUT+"popup-in-spel-overlay-dans-%s.png"%name)
            fr[0].locator(".fbk-chip").first.click(); fr[0].click(".fbk-stuur"); pg.wait_for_timeout(1500)
            print(name,"test modus in iframe: posts", len(posts))
        print(name,"page errors:",errs)
        b.close()
