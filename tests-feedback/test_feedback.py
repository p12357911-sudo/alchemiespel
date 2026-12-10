import sys, os, json
from urllib.parse import parse_qs
from playwright.sync_api import sync_playwright
BASE="http://127.0.0.1:8931/"
OUT="/workspace/feedback-knoppen-work/screens/"; os.makedirs(OUT,exist_ok=True)
VELDEN={k:"entry.%d"%(100+i) for i,k in enumerate("onderdeel reactie keuze tekst taal pagina versie hartjes modus".split())}
fails=[]
def check(c,msg):
    print(("ok   " if c else "FAIL ")+msg)
    if not c: fails.append(msg)

def setup(ctx, lang, log):
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(route):
        req=route.request
        if "docs.google.com/forms" in req.url:
            log.append(parse_qs(req.post_data or "")); route.fulfill(status=200, body="ok", content_type="text/html")
        else: route.continue_()
    pg.route("**/*", h)
    pg.add_init_script("localStorage.setItem('alchemie-taal','%s');"%lang)
    return pg, errs

def conf(pg):
    pg.evaluate("(v)=>{const c=window.FeedbackKnoppen.config; c.url='https://docs.google.com/forms/d/e/TEST/formResponse'; Object.assign(c.velden,v)}", VELDEN)

def rij(l):
    return {k:(l[VELDEN[k]][0] if VELDEN[k] in l else None) for k in VELDEN}

def run(name, launch, device, lang):
    with sync_playwright() as p:
        b=launch(p)
        kw=dict(p.devices[device]) if device else dict(viewport={"width":1280,"height":800})
        kw["locale"]="nl-NL" if lang=="nl" else "en-US"
        ctx=b.new_context(**kw)
        tag="%s-%s"%(name,lang); mob=bool(device)
        # --- welkom
        log=[]; pg,errs=setup(ctx,lang,log)
        pg.goto(BASE+"welkom.html"); pg.wait_for_timeout(600)
        if pg.evaluate("document.documentElement.lang")!=lang:
            pg.click('.taal-keuze button[data-taal="%s"]'%lang); pg.wait_for_timeout(200)
        conf(pg)
        bar=pg.locator(".fbk-bar"); check(bar.count()==1, tag+" welkom: een balk")
        bar.scroll_into_view_if_needed()
        check(pg.locator(".fbk-knop").count()==3, tag+" welkom: 3 knoppen")
        sz=pg.evaluate("[...document.querySelectorAll('.fbk-knop')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height)})")
        check(min(sz)>=44, tag+" knoppen >=44px %s"%sz)
        st=pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.fbk-heart'));return [s.userSelect||s.webkitUserSelect,s.webkitTouchCallout,s.touchAction]})()")
        print("   stijl hart",st)
        check(st[0]=="none", tag+" hart user-select none")
        pg.click(".fbk-up"); pg.wait_for_timeout(200)
        check(pg.locator(".fbk-kaart").count()==1, tag+" popup open na klik")
        labels=[x for x in pg.locator(".fbk-chip").all_inner_texts()]
        exp=["Helemaal top","Tip"] if lang=="nl" else ["Totally great","Tip"]
        check(labels==exp, tag+" up chips %s"%labels)
        pg.screenshot(path=OUT+"popup-welkom-up-%s.png"%tag)
        pg.fill(".fbk-in","x"*72); 
        pg.evaluate("document.querySelector('.fbk-in').value='y'.repeat(90)")  # simulate; maxlength stops typing only
        pg.fill(".fbk-in","a"*80)
        v=pg.input_value(".fbk-in"); check(len(v)<=72, tag+" max 72 tekens (%d)"%len(v))
        check("72/72" in pg.locator(".fbk-tel").inner_text(), tag+" teller 72/72")
        pg.fill(".fbk-in","=SUM(1) top spel")
        pg.locator(".fbk-chip").nth(1).click()
        pg.click(".fbk-stuur"); pg.wait_for_timeout(300)
        check(pg.locator(".fbk-dank").count()==1, tag+" dank-je getoond")
        pg.wait_for_timeout(1500)
        check(pg.locator(".fbk-kaart").count()==0, tag+" popup sluit")
        check(len(log)==1, tag+" 1 post (%d)"%len(log))
        r=rij(log[0]) if log else {}
        print("   rij",r)
        check(r.get("reactie")=="up" and r.get("keuze")=="tip" and r.get("onderdeel")=="welkom" and r.get("taal")==lang and r.get("pagina")=="welkom" and r.get("modus")=="live", tag+" velden kloppen")
        check(not (r.get("tekst") or "").startswith("="), tag+" formule-teken weggehaald: %r"%r.get("tekst"))
        check(pg.locator(".fbk-bar.fbk-klaar").count()==1 and pg.locator(".fbk-knop").count()==0, tag+" balk blijft op bedankt (rate limit)")
        check(not errs, tag+" welkom geen JS-fouten %s"%errs)
        # --- test modus
        log2=[]; pg2,errs2=setup(ctx,lang,log2)
        pg2.goto(BASE+"welkom.html?test=1"); pg2.wait_for_timeout(500); conf(pg2)
        pg2.click(".fbk-down"); pg2.wait_for_timeout(150)
        check(pg2.locator(".fbk-chip").count()==4, tag+" down 4 chips")
        pg2.locator(".fbk-chip").nth(2).click(); pg2.click(".fbk-stuur"); pg2.wait_for_timeout(1500)
        check(len(log2)==0, tag+" testmodus: niets verstuurd")
        pg2.close()
        # fbtest -> verstuurd als test
        log3=[]; pg3,_=setup(ctx,lang,log3)
        pg3.goto(BASE+"welkom.html?test=1&fbtest=1"); pg3.wait_for_timeout(500); conf(pg3)
        pg3.click(".fbk-down"); pg3.locator(".fbk-chip").nth(1).click(); pg3.click(".fbk-stuur"); pg3.wait_for_timeout(600)
        check(len(log3)==1 and rij(log3[0])["modus"]=="test", tag+" fbtest: rij gemarkeerd test")
        pg3.close()
        # wachtrij zonder config
        pg4,_=setup(ctx,lang,[]); pg4.goto(BASE+"welkom.html"); pg4.wait_for_timeout(400); pg4.evaluate("()=>{window.FeedbackKnoppen.config.url=String()}")
        pg4.click(".fbk-up"); pg4.locator(".fbk-chip").first.click(); pg4.click(".fbk-stuur"); pg4.wait_for_timeout(500)
        check(pg4.evaluate("window.FeedbackKnoppen._wachtrij().length")==1, tag+" zonder formulier: bewaard in wachtrij")
        pg4.close()
        # --- hart vasthouden (welkom, nieuwe pagina)
        log5=[]; pg5,e5=setup(ctx,lang,log5); pg5.add_init_script("try{sessionStorage.clear()}catch(e){}"); pg5.goto(BASE+"welkom.html"); pg5.wait_for_timeout(500); conf(pg5)
        hb=pg5.locator(".fbk-heart"); hb.scroll_into_view_if_needed(); bb=hb.bounding_box()
        # contextmenu mag niet doorgaan
        prevented=pg5.evaluate("(()=>{const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});document.querySelector('.fbk-heart').dispatchEvent(e);return e.defaultPrevented})()")
        check(prevented, tag+" contextmenu op hart geblokkeerd")
        if mob:
            ptype="touch"
            pg5.evaluate("""()=>{const b=document.querySelector('.fbk-heart');const r=b.getBoundingClientRect();window.__pe=(t)=>b.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));window.__pe('pointerdown')}""")
            pg5.wait_for_timeout(1400)
            n_mid=pg5.locator(".fbk-vlieg").count()
            pg5.evaluate("window.__pe('pointerup')")
        else:
            pg5.mouse.move(bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2); pg5.mouse.down(); pg5.wait_for_timeout(1400)
            n_mid=pg5.locator(".fbk-vlieg").count(); pg5.screenshot(path=OUT+"hartjes-vasthouden-%s.png"%tag)
            pg5.mouse.up()
        pg5.wait_for_timeout(250)
        check(n_mid>=3, tag+" hartjes zweven tijdens vasthouden (%d)"%n_mid)
        check(pg5.locator(".fbk-kaart").count()==1, tag+" popup na loslaten hart")
        title=pg5.locator(".fbk-kaart h2").inner_text(); print("   titel",title)
        check("×" in title, tag+" titel toont aantal")
        pg5.click(".fbk-stuur"); pg5.wait_for_timeout(500)
        r=rij(log5[0]) if log5 else {}
        print("   rij",r)
        check(r.get("reactie")=="heart" and 3<=int(r.get("hartjes") or 0)<=40 and r.get("keuze")=="love it", tag+" hart: aantal %s"%r.get("hartjes"))
        # cap
        pg6,_=setup(ctx,lang,[]); pg6.goto(BASE+"welkom.html"); pg6.wait_for_timeout(400)
        pg6.evaluate("""()=>{const b=document.querySelector('.fbk-heart');const r=b.getBoundingClientRect();window.__pe=(t)=>b.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',isPrimary:true,button:0,clientX:r.left+5,clientY:r.top+5}));window.__pe('pointerdown')}""")
        pg6.wait_for_timeout(7000); pg6.evaluate("window.__pe('pointerup')"); pg6.wait_for_timeout(200)
        check("×40" in pg6.locator(".fbk-kaart h2").inner_text(), tag+" maximum 40 hartjes: %s"%pg6.locator(".fbk-kaart h2").inner_text())
        pg6.close()
        # korte tik
        log7=[]; pg7,_=setup(ctx,lang,log7); pg7.goto(BASE+"welkom.html"); pg7.wait_for_timeout(400); conf(pg7)
        pg7.click(".fbk-heart"); pg7.wait_for_timeout(200); check(pg7.locator(".fbk-kaart").count()==1, tag+" tik op hart opent popup")
        pg7.keyboard.press("Escape"); pg7.wait_for_timeout(100); check(pg7.locator(".fbk-kaart").count()==0, tag+" Escape sluit"); pg7.close()
        # --- spel
        log8=[]; pg8,e8=setup(ctx,lang,log8)
        pg8.goto(BASE+"index.html?test=1&fbtest=1"); pg8.wait_for_timeout(1800)
        for sel in ["#profiel-kies button","#start-knop"]: pass
        conf(pg8)
        n=pg8.locator("#stoffen .fbk-bar").count(); check(n==1, tag+" spel: balk in ontdekte stoffen (%d)"%n)
        try:
            pg8.locator("#stoffen .fbk-bar").scroll_into_view_if_needed(timeout=3000)
        except Exception as ex: print("   scroll:",str(ex)[:80])
        vis=pg8.locator("#stoffen .fbk-up").is_visible(); check(vis, tag+" spel: knoppen zichtbaar")
        if vis:
            pg8.click("#stoffen .fbk-up"); pg8.wait_for_timeout(250)
            pg8.screenshot(path=OUT+"popup-spel-up-%s.png"%tag)
            pg8.locator(".fbk-chip").first.click(); pg8.click(".fbk-stuur"); pg8.wait_for_timeout(500)
            r=rij(log8[0]) if log8 else {}; print("   rij",r)
            check(r.get("pagina")=="spel" and r.get("onderdeel")=="ontdekte-stoffen" and r.get("versie")=="8.25" and r.get("modus")=="test", tag+" spel: velden (modus test)")
        check(not [e for e in e8 if "feedback" in e.lower() or "fbk" in e.lower()], tag+" spel: geen feedback-fouten %s"%e8[:2])
        pg8.close()
        # --- dans
        log9=[]; pg9,e9=setup(ctx,lang,log9); pg9.goto(BASE+"dans-proefje.html"); pg9.wait_for_timeout(1200); conf(pg9)
        check(pg9.locator(".fbk-bar").count()==1, tag+" dans: balk")
        pg9.locator(".fbk-bar").scroll_into_view_if_needed()
        pg9.click(".fbk-heart"); pg9.wait_for_timeout(200)
        pg9.screenshot(path=OUT+"popup-dans-hart-%s.png"%tag)
        pg9.click(".fbk-stuur"); pg9.wait_for_timeout(400)
        r=rij(log9[0]) if log9 else {}; print("   rij",r)
        check(r.get("pagina")=="dans" and r.get("onderdeel")=="dans", tag+" dans: velden")
        pg9.close()
        ctx.close(); b.close()

for name,launch,device in [
  ("chrome", lambda p: p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--headless=new","--no-sandbox"]), None),
  ("iphone-webkit", lambda p: p.webkit.launch(), "iPhone 13")]:
    for lang in ["nl","en"]:
        print("=====",name,lang); run(name,launch,device,lang)
print("FAILS:",fails)
sys.exit(1 if fails else 0)
