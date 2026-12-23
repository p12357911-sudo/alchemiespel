/* Alleschemie: anonieme reactieknoppen (duim omhoog, duim omlaag, hartje).
   Eén bestand voor spel, dansproefje en startpagina. Geen namen, geen ID's, geen cookies.
   Verstuurt naar het Google Formulier "Alleschemie reacties (anoniem)", gekoppeld aan het blad
   "Alleschemie reacties (duimpjes en hartjes)". Lukt het versturen niet, dan blijft de reactie
   op het eigen apparaat bewaard (wachtrij) en wordt later opnieuw verstuurd. */
(function(){
"use strict";
if(window.FeedbackKnoppen) return;

/* ===== Instelling: vul in na het maken van het formulier ===== */
var FB_CONFIG={
  url:"https://docs.google.com/forms/d/e/1FAIpQLSfrwVNa9_1CKFxfOfyB5IKM6hxc45ExcQK6vRbpVRSF5KX3xA/formResponse",
  velden:{  /* kolom -> entry.NNNN van het formulier */
    onderdeel:"entry.318716804", reactie:"entry.499215125", keuze:"entry.540064399", tekst:"entry.2066254144",
    taal:"entry.158043472", pagina:"entry.794116396", versie:"entry.457191797", hartjes:"entry.828747466", modus:"entry.1268318984"
  }
};
var MAX_TEKST=72, MAX_HARTJES=40;
var SLEUTEL_SESSIE="alleschemie_fb_sessie_v1", SLEUTEL_WACHTRIJ="alleschemie_fb_wachtrij_v1";

/* ===== Teksten (zelfde sleutels als lang/nl.json en lang/en.json: ui.fb_*) ===== */
var FB_TXT={
 nl:{vraag:"Wat vind je ervan?",up:"Duim omhoog: ik vind dit top",down:"Duim omlaag: ik vind dit niet goed",heart:"Hartje: ik vind dit geweldig (hou ingedrukt voor meer hartjes)",
  kop_up:"Fijn! Wat is er top?",kop_down:"Jammer! Wat gaat er niet goed?",kop_heart:"Wat lief!",
  k_top:"Helemaal top",k_tip:"Tip",k_stom:"Stom",k_snap:"Snap ik niet",k_werkt:"Werkt niet",k_anders:"Anders",k_love:"Love it",
  ph_up:"Jouw complimentje of tip",ph_down:"Wat is er mis? Een paar woorden",ph_heart:"Wil je er iets bij zetten? (niet verplicht)",
  anoniem:"Anoniem. Vul geen naam of andere persoonlijke gegevens in.",
  stuur:"Versturen",annuleer:"Annuleren",sluit:"Sluiten",dank:"Dank je!",al:"Je reactie is al binnen. Dank je!",
  testmodus:"Testmodus: niet verstuurd."},
 en:{vraag:"What do you think?",up:"Thumbs up: I think this is great",down:"Thumbs down: I do not like this",heart:"Heart: I love this (hold down for more hearts)",
  kop_up:"Nice! What is great?",kop_down:"Sorry! What is not working?",kop_heart:"How sweet!",
  k_top:"Totally great",k_tip:"Tip",k_stom:"Dumb",k_snap:"I don't get it",k_werkt:"Doesn't work",k_anders:"Other",k_love:"Love it",
  ph_up:"Your compliment or tip",ph_down:"What is wrong? A few words",ph_heart:"Want to add something? (optional)",
  anoniem:"Anonymous. Do not enter a name or other personal details.",
  stuur:"Send",annuleer:"Cancel",sluit:"Close",dank:"Thanks!",al:"Your reaction is already in. Thanks!",
  testmodus:"Test mode: not sent."}
};
/* Canonieke (taalvrije) waarden voor in het blad */
var KEUZE_NAAM={k_top:"helemaal top",k_tip:"tip",k_stom:"stom",k_snap:"snap ik niet",k_werkt:"werkt niet",k_anders:"anders",k_love:"love it"};
var OPTIES={up:["k_top","k_tip"],down:["k_stom","k_snap","k_werkt","k_anders"],heart:["k_love"]};
var EMOJI={up:"\uD83D\uDC4D",down:"\uD83D\uDC4E",heart:"\u2764\uFE0F"};

function taal(){ var l=(document.documentElement.getAttribute("lang")||"nl").toLowerCase(); return l.indexOf("en")===0?"en":"nl"; }
function tx(k){
  var l=taal();
  try{ var u=window.ALCHEMIE_TEKSTEN&&window.ALCHEMIE_TEKSTEN[l]&&window.ALCHEMIE_TEKSTEN[l].ui; if(u&&u["fb_"+k]!=null) return String(u["fb_"+k]); }catch(e){}
  return (FB_TXT[l]&&FB_TXT[l][k])||FB_TXT.nl[k]||k;
}

/* ===== Testmodus ===== */
function qs(n){ try{ return new URLSearchParams(location.search).get(n); }catch(e){ return null; } }
function testModus(){
  if(qs("test")==="1") return true;
  try{ if(sessionStorage.getItem("alchemie-testmodus")==="1") return true; }catch(e){}
  try{ if(window.parent&&window.parent!==window&&new URLSearchParams(window.parent.location.search).get("test")==="1") return true; }catch(e){}
  return false;
}
/* ?fbtest=1 verstuurt wel, maar markeert de rij als test */
function forceerTest(){ return qs("fbtest")==="1"; }

/* ===== Opslag: sessie (1 reactie per onderdeel) en wachtrij ===== */
function lees(opslag,sl,std){ try{ var s=opslag.getItem(sl); return s?JSON.parse(s):std; }catch(e){ return std; } }
function schrijf(opslag,sl,w){ try{ opslag.setItem(sl,JSON.stringify(w)); }catch(e){} }
var geheugen={};
function gedaan(key){ var s=lees(sessionStorage,SLEUTEL_SESSIE,null); if(s&&s[key]) return s[key]; return geheugen[key]||null; }
function zetGedaan(key,reactie){ geheugen[key]=reactie; var s=lees(sessionStorage,SLEUTEL_SESSIE,{}); s[key]=reactie; schrijf(sessionStorage,SLEUTEL_SESSIE,s); }

function schoon(s){
  s=String(s==null?"":s).replace(/[\u0000-\u001f\u007f<>]/g,"").replace(/\s+/g," ").trim();
  s=s.replace(/^[=+\-@]+/,"").trim();
  return s.slice(0,MAX_TEKST);
}
function formUrlGereed(){
  if(!FB_CONFIG.url) return false;
  for(var k in FB_CONFIG.velden) if(!FB_CONFIG.velden[k]) return false;
  return true;
}
function post(p){
  var body=new URLSearchParams();
  for(var k in FB_CONFIG.velden){ body.set(FB_CONFIG.velden[k], p[k]==null?"":String(p[k])); }
  return fetch(FB_CONFIG.url,{method:"POST",mode:"no-cors",body:body,keepalive:true,credentials:"omit"});
}
function wachtrijZet(p){ var w=lees(localStorage,SLEUTEL_WACHTRIJ,[]); w.push(p); while(w.length>50) w.shift(); schrijf(localStorage,SLEUTEL_WACHTRIJ,w); }
function leegWachtrij(){
  if(!formUrlGereed()||testModus()&&!forceerTest()) return;
  var w=lees(localStorage,SLEUTEL_WACHTRIJ,[]); if(!w.length) return;
  schrijf(localStorage,SLEUTEL_WACHTRIJ,[]);
  w.forEach(function(p){ post(p).catch(function(){ wachtrijZet(p); }); });
}
function verstuur(p){
  /* geeft "testmodus" | "verstuurd" | "bewaard" terug; blokkeert nooit */
  try{
    if(testModus()&&!forceerTest()) return "testmodus";
    if(forceerTest()) p.modus="test";
    if(!formUrlGereed()){ wachtrijZet(p); return "bewaard"; }
    post(p).catch(function(){ wachtrijZet(p); });
    return "verstuurd";
  }catch(e){ try{ wachtrijZet(p); }catch(e2){} return "bewaard"; }
}

/* ===== Stijl ===== */
function voegStijlToe(){
  if(document.getElementById("fbk-stijl")) return;
  var s=document.createElement("style"); s.id="fbk-stijl";
  s.textContent=
".fbk-bar{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 12px;border:1px solid #b9c9d8;border-radius:999px;background:#fff;color:#1b2733;font:600 13px/1.25 system-ui,-apple-system,'Segoe UI',sans-serif;max-width:100%;box-sizing:border-box}"+
".fbk-vraag{margin-right:2px}"+
".fbk-knop{width:44px;height:44px;border-radius:50%;border:2px solid #8aa3bb;background:#f3f7fb;color:#1b2733;font-size:22px;line-height:1;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:transform .12s,background .12s}"+
".fbk-knop:hover{background:#e3eef9}.fbk-knop:focus-visible,.fbk-chip:focus-visible,.fbk-in:focus-visible,.fbk-tw:focus-visible{outline:3px solid #0b4fd1;outline-offset:2px}"+
".fbk-knop.fbk-heart{touch-action:none}.fbk-knop.fbk-vast{transform:scale(1.18);background:#ffe0eb;border-color:#c2185b}"+
".fbk-bar.fbk-klaar{border-color:#2e7d32;background:#f1faf2;padding:8px 14px}.fbk-klaar .fbk-ico{font-size:20px}"+
".fbk-scherm{position:fixed;inset:0;z-index:10000;background:rgba(20,30,45,.45);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}"+
".fbk-kaart{background:#fff;color:#1b2733;border:2px solid #2b5d8a;border-radius:14px;max-width:380px;width:100%;box-sizing:border-box;padding:16px 18px;box-shadow:0 12px 32px rgba(0,0,0,.28);font:16px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif}"+
".fbk-kaart h2{margin:0 0 10px;font-size:18px;color:#12395f;display:flex;align-items:center;gap:8px}"+
".fbk-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}"+
".fbk-chip{min-height:44px;padding:6px 14px;border:2px solid #2b5d8a;border-radius:999px;background:#fff;color:#12395f;font:600 15px system-ui,-apple-system,sans-serif;cursor:pointer;touch-action:manipulation}"+
".fbk-chip[aria-pressed=true]{background:#1d4e89;color:#fff}"+
".fbk-in{display:block;width:100%;box-sizing:border-box;min-height:44px;padding:8px 10px;border:2px solid #5b7a99;border-radius:8px;font-size:16px;font-family:inherit;color:#1b2733;background:#fff}"+
".fbk-tel{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#44566a;margin:4px 0 10px}.fbk-tel b{color:#1b2733}.fbk-tel .fbk-vol{color:#b00020;font-weight:700}"+
".fbk-rij{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}"+
".fbk-tw{min-height:44px;padding:6px 16px;border-radius:8px;border:2px solid #1d4e89;font:700 15px system-ui,-apple-system,sans-serif;cursor:pointer;touch-action:manipulation}"+
".fbk-stuur{background:#1d4e89;color:#fff}.fbk-stuur:disabled{background:#d5dde6;color:#44566a;border-color:#9fb0c1;cursor:default}.fbk-annuleer{background:#fff;color:#1d4e89}"+
".fbk-dank{font-size:20px;font-weight:700;color:#1f6b2a;text-align:center;padding:14px 0}.fbk-dank small{display:block;font-size:13px;font-weight:600;color:#44566a;margin-top:4px}"+
".fbk-anon{font-size:12px;color:#44566a;margin:0 0 8px}"+
".fbk-hartlaag{position:fixed;inset:0;pointer-events:none;z-index:10001;overflow:hidden;-webkit-user-select:none;user-select:none}"+
".fbk-vlieg{position:absolute;line-height:1;animation:fbkOp 1.7s ease-out forwards;will-change:transform,opacity}"+
".fbk-teller{position:absolute;background:#c2185b;color:#fff;font:700 13px system-ui,sans-serif;padding:2px 8px;border-radius:999px;transform:translate(-50%,0)}"+
"@keyframes fbkOp{0%{opacity:0;transform:translate(0,0) scale(.5)}12%{opacity:1}100%{opacity:0;transform:translate(var(--dx,0px),-180px) scale(1.15)}}"+
"@keyframes fbkFade{0%{opacity:0}30%{opacity:1}100%{opacity:0}}"+
"@media(prefers-reduced-motion:reduce){.fbk-vlieg{animation:fbkFade .8s ease-out forwards}.fbk-knop{transition:none}}"+
"@media(max-width:600px){.fbk-scherm{align-items:flex-start;padding:16px 10px 10px}.fbk-kaart{max-width:none;border-radius:14px;padding:14px 14px 12px;max-height:calc(100% - 20px);overflow:auto}}";
  document.head.appendChild(s);
}

/* ===== Balken ===== */
var balken=[]; // {el, onderdeel, opts}
function sleutel(o){ return o.onderdeel+(o.detail?":"+o.detail:""); }
function maakKnop(soort,o){
  var b=document.createElement("button"); b.type="button"; b.className="fbk-knop fbk-"+soort; b.dataset.soort=soort;
  b.textContent=EMOJI[soort];
  b.addEventListener("contextmenu",function(e){ e.preventDefault(); });
  b.addEventListener("selectstart",function(e){ e.preventDefault(); });
  b.addEventListener("dragstart",function(e){ e.preventDefault(); });
  if(soort==="heart") hartGedrag(b,o); else b.addEventListener("click",function(){ openPopup(o,soort,b,null); });
  return b;
}
function tekenBalk(rec){
  var el=rec.el, o=rec.opts; el.innerHTML="";
  var klaar=gedaan(sleutel(o));
  el.className="fbk-bar"+(klaar?" fbk-klaar":"");
  el.setAttribute("role","group");
  el.setAttribute("aria-label",tx("vraag"));
  if(klaar){
    var i=document.createElement("span"); i.className="fbk-ico"; i.setAttribute("aria-hidden","true"); i.textContent=EMOJI[klaar]; el.appendChild(i);
    var t=document.createElement("span"); t.textContent=tx("dank"); t.setAttribute("role","status"); el.appendChild(t);
    return;
  }
  if(o.vraag!==false){ var v=document.createElement("span"); v.className="fbk-vraag"; v.textContent=tx("vraag"); el.appendChild(v); }
  ["up","down","heart"].forEach(function(s){ var b=maakKnop(s,o); b.setAttribute("aria-label",tx(s)); b.title=tx(s); el.appendChild(b); });
}
function maak(el,opts){
  if(!el) return null;
  voegStijlToe();
  var o=opts||{}; o.onderdeel=o.onderdeel||"onbekend";
  for(var i=0;i<balken.length;i++) if(balken[i].el===el){ balken[i].opts=o; tekenBalk(balken[i]); return el; }
  var rec={el:el,opts:o}; balken.push(rec); tekenBalk(rec); return el;
}
function ververs(){
  balken=balken.filter(function(r){ return document.body.contains(r.el); });
  balken.forEach(tekenBalk);
  if(popup&&popup.herteken) popup.herteken();
}

/* ===== Zwevende hartjes ===== */
var laag=null;
function hartLaag(){ if(!laag||!document.body.contains(laag)){ laag=document.createElement("div"); laag.className="fbk-hartlaag"; laag.setAttribute("aria-hidden","true"); document.body.appendChild(laag); } return laag; }
var HARTEN=["\u2764\uFE0F","\uD83D\uDC96","\uD83D\uDC97","\uD83D\uDC95","\uD83D\uDC9D"];
function vlieg(knop){
  var r=knop.getBoundingClientRect(), l=hartLaag(), h=document.createElement("span"); h.className="fbk-vlieg";
  h.textContent=HARTEN[Math.floor(Math.random()*HARTEN.length)];
  h.style.left=(r.left+r.width/2-10+(Math.random()*40-20))+"px"; h.style.top=(r.top+2)+"px";
  h.style.fontSize=(16+Math.floor(Math.random()*16))+"px"; h.style.setProperty("--dx",(Math.random()*90-45).toFixed(0)+"px");
  h.style.animationDuration=(1.3+Math.random()*0.8).toFixed(2)+"s";
  l.appendChild(h); setTimeout(function(){ if(h.parentNode) h.parentNode.removeChild(h); },2300);
}
function hartGedrag(b,o){
  var telling=0, tm=null, iv=null, teller=null, negeer=false, actief=false;
  function stopSpawn(){ clearTimeout(tm); clearTimeout(iv); tm=null; iv=null; }
  function spawn(){
    if(!actief) return;
    if(telling<MAX_HARTJES){ telling++; vlieg(b); if(teller) teller.textContent="\u00D7"+telling+(telling>=MAX_HARTJES?" max":""); }
    if(telling<MAX_HARTJES) iv=setTimeout(spawn,Math.max(60,150-telling*3));
  }
  function einde(e){
    if(!actief) return; actief=false; stopSpawn(); b.classList.remove("fbk-vast");
    try{ if(e&&e.pointerId!=null) b.releasePointerCapture(e.pointerId); }catch(x){}
    if(teller){ var t=teller; teller=null; setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); },300); }
    if(telling>0&&e&&e.type==="pointerup"){ negeer=true; setTimeout(function(){ negeer=false; },500); var n=telling; telling=0; openPopup(o,"heart",b,n); }
    else telling=0;
  }
  b.addEventListener("pointerdown",function(e){
    if(e.button!=null&&e.button!==0) return;
    actief=true; telling=0; b.classList.add("fbk-vast");
    try{ b.setPointerCapture(e.pointerId); }catch(x){}
    tm=setTimeout(function(){
      var r=b.getBoundingClientRect(); teller=document.createElement("div"); teller.className="fbk-teller"; teller.style.left=(r.left+r.width/2)+"px"; teller.style.top=(r.top-30)+"px"; hartLaag().appendChild(teller);
      spawn();
    },280);
  });
  b.addEventListener("pointerup",einde);
  b.addEventListener("pointercancel",einde);
  b.addEventListener("lostpointercapture",function(e){ if(actief) einde({type:"pointercancel"}); });
  b.addEventListener("click",function(){
    if(negeer){ negeer=false; return; }
    for(var i=0;i<3;i++) setTimeout(function(){ vlieg(b); },i*90);
    openPopup(o,"heart",b,1);
  });
}

/* ===== Popup ===== */
var popup=null;
function sluitPopup(terug){
  if(!popup) return; var p=popup; popup=null;
  document.removeEventListener("keydown",p.toets,true);
  if(p.opruim){ try{ p.opruim(); }catch(e){} }
  if(p.scherm.parentNode) p.scherm.parentNode.removeChild(p.scherm);
  if(terug&&p.opener&&document.body.contains(p.opener)){ try{ p.opener.focus({preventScroll:true}); }catch(e){} }
}
function scriptData(k){ var s=document.querySelector("script[data-fb-pagina]"); if(!s) return ""; return k==="pagina"?s.getAttribute("data-fb-pagina"):s.getAttribute("data-fb-"+k); }
function versie(o){
  if(o.versie) return o.versie;
  var m=document.querySelector('meta[name="versie"]'); if(m&&m.content) return m.content;
  return scriptData("versie")||"";
}
function openPopup(o,soort,opener,hartjes){
  voegStijlToe(); sluitPopup(false);
  var key=sleutel(o);
  if(gedaan(key)){ return; }
  var scherm=document.createElement("div"); scherm.className="fbk-scherm";
  var kaart=document.createElement("div"); kaart.className="fbk-kaart"; kaart.setAttribute("role","dialog"); kaart.setAttribute("aria-modal","true");
  var uid="fbk"+Math.floor(Math.random()*1e6); kaart.setAttribute("aria-labelledby",uid);
  scherm.appendChild(kaart);
  var keuze=soort==="heart"?"k_love":null;
  var els={};
  function bouw(){
    kaart.innerHTML="";
    var h=document.createElement("h2"); h.id=uid;
    var e=document.createElement("span"); e.setAttribute("aria-hidden","true"); e.textContent=EMOJI[soort];
    var tt=document.createElement("span"); tt.textContent=tx("kop_"+soort)+(soort==="heart"&&hartjes>1?" \u00D7"+hartjes:"");
    h.appendChild(e); h.appendChild(tt); kaart.appendChild(h);
    var chips=document.createElement("div"); chips.className="fbk-chips"; chips.setAttribute("role","group");
    OPTIES[soort].forEach(function(k){
      var c=document.createElement("button"); c.type="button"; c.className="fbk-chip"; c.textContent=tx(k); c.setAttribute("aria-pressed",keuze===k?"true":"false");
      c.addEventListener("click",function(){
        keuze=(soort!=="heart"&&keuze===k)?null:k;
        chips.querySelectorAll(".fbk-chip").forEach(function(x,i){ x.setAttribute("aria-pressed",OPTIES[soort][i]===keuze?"true":"false"); });
        stand(); if(k==="k_tip"||k==="k_anders") els.inp.focus();
      });
      chips.appendChild(c);
    });
    kaart.appendChild(chips);
    var oud=els.inp?els.inp.value:"";
    var inp=document.createElement("input"); inp.type="text"; inp.className="fbk-in"; inp.maxLength=MAX_TEKST; inp.value=oud;
    inp.setAttribute("autocomplete","off"); inp.setAttribute("autocapitalize","sentences"); inp.setAttribute("enterkeyhint","send"); inp.setAttribute("aria-label",tx("ph_"+soort));
    inp.placeholder=tx("ph_"+soort); els.inp=inp; kaart.appendChild(inp);
    var tel=document.createElement("div"); tel.className="fbk-tel"; var l1=document.createElement("span"); l1.textContent=tx("anoniem"); var l2=document.createElement("span"); l2.setAttribute("aria-live","polite"); tel.appendChild(l1); tel.appendChild(l2); els.tel=l2; kaart.appendChild(tel);
    var rij=document.createElement("div"); rij.className="fbk-rij";
    var an=document.createElement("button"); an.type="button"; an.className="fbk-tw fbk-annuleer"; an.textContent=tx("annuleer"); an.addEventListener("click",function(){ sluitPopup(true); });
    var st=document.createElement("button"); st.type="button"; st.className="fbk-tw fbk-stuur"; st.textContent=tx("stuur"); st.addEventListener("click",stuur); els.stuur=st;
    rij.appendChild(an); rij.appendChild(st); kaart.appendChild(rij);
    inp.addEventListener("input",stand);
    inp.addEventListener("keydown",function(ev){ if(ev.key==="Enter"){ ev.preventDefault(); if(!st.disabled) stuur(); } });
    stand();
  }
  function stand(){
    var n=els.inp.value.length;
    els.tel.innerHTML=""; var b=document.createElement("b"); b.textContent=n+"/"+MAX_TEKST; if(n>=MAX_TEKST) b.className="fbk-vol"; els.tel.appendChild(b);
    els.stuur.disabled=!(keuze||els.inp.value.trim());
  }
  function stuur(){
    if(els.stuur.disabled) return;
    var p={onderdeel:key,reactie:soort,keuze:keuze?KEUZE_NAAM[keuze]:"",tekst:schoon(els.inp.value),taal:taal(),pagina:o.pagina||scriptData("pagina")||"onbekend",versie:versie(o),
           hartjes:soort==="heart"?Math.min(MAX_HARTJES,Math.max(1,hartjes||1)):"",modus:"live"};
    var uit=verstuur(p);
    zetGedaan(key,soort);
    kaart.innerHTML="";
    var d=document.createElement("div"); d.className="fbk-dank"; d.setAttribute("role","status"); d.textContent=EMOJI[soort]+" "+tx("dank");
    if(uit==="testmodus"){ var s=document.createElement("small"); s.textContent=tx("testmodus"); d.appendChild(s); }
    kaart.appendChild(d);
    setTimeout(function(){ if(popup&&popup.scherm===scherm){ sluitPopup(true); } balken.forEach(function(r){ if(sleutel(r.opts)===key) tekenBalk(r); }); },1100);
    if(uit!=="testmodus") setTimeout(leegWachtrij,300);
  }
  function toets(ev){
    if(ev.key==="Escape"){ ev.stopPropagation(); ev.preventDefault(); sluitPopup(true); return; }
    if(ev.key==="Tab"){
      var f=kaart.querySelectorAll("button:not(:disabled),input"); if(!f.length) return;
      var eerste=f[0], laatste=f[f.length-1];
      if(ev.shiftKey&&document.activeElement===eerste){ ev.preventDefault(); laatste.focus(); }
      else if(!ev.shiftKey&&document.activeElement===laatste){ ev.preventDefault(); eerste.focus(); }
    }
  }
  scherm.addEventListener("pointerdown",function(ev){ if(ev.target===scherm) sluitPopup(true); });
  document.addEventListener("keydown",toets,true);
  bouw();
  document.body.appendChild(scherm);
  /* v2 (Alleschemie v8.28): op mobiel staat de kaart hoog in het zichtbare deel (vlak boven/bij de knop) en blijft hij
     met visualViewport boven het toetsenbord; geen autofocus op touch, zodat het toetsenbord niet direct over de kaart valt. */
  var vv=window.visualViewport||null;
  function plaats(){
    if(!document.body.contains(scherm)) return;
    if(window.innerWidth>600){ scherm.style.paddingTop=""; scherm.style.top=""; scherm.style.height=""; return; }
    var visTop=vv?vv.offsetTop:0, visH=vv?vv.height:window.innerHeight;
    scherm.style.top=visTop+"px"; scherm.style.height=visH+"px"; scherm.style.bottom="auto";
    var h=kaart.offsetHeight||300, top=16;
    if(window.parent!==window && opener && opener.getBoundingClientRect){
      // in een iframe (bijv. powerbraintrainer.com) is het venster vaak langer dan het scherm: zet de kaart bij de knop
      var r=opener.getBoundingClientRect(); top=r.top-visTop-h-10; if(top<8) top=Math.max(8, r.bottom-visTop+10);
    }
    top=Math.max(8, Math.min(top, visH-h-8));
    scherm.style.paddingTop=top+"px";
  }
  function bijVV(){ plaats(); var a=document.activeElement; if(a===els.inp){ try{ kaart.scrollTop=0; }catch(e){} } }
  if(vv){ vv.addEventListener("resize",bijVV); vv.addEventListener("scroll",bijVV); }
  window.addEventListener("resize",bijVV);
  popup={scherm:scherm,opener:opener,toets:toets,herteken:function(){ if(els.stuur&&document.body.contains(scherm)){ bouw(); plaats(); } },
         opruim:function(){ if(vv){ vv.removeEventListener("resize",bijVV); vv.removeEventListener("scroll",bijVV); } window.removeEventListener("resize",bijVV); }};
  plaats();
  var touch=false; try{ touch=window.matchMedia("(pointer:coarse)").matches; }catch(e){}
  var eerste=kaart.querySelector(".fbk-chip");
  if(touch){ kaart.setAttribute("tabindex","-1"); try{ kaart.focus({preventScroll:true}); }catch(e){} }
  else if(eerste&&soort!=="heart") eerste.focus({preventScroll:true}); else els.inp.focus({preventScroll:true});
}

/* ===== Automatisch plaatsen (voor pagina's met alleen een scripttag) ===== */
function automatisch(){
  var s=document.querySelector("script[data-fb-pagina][data-fb-plek]"); if(!s) return;
  var doel=document.querySelector(s.getAttribute("data-fb-plek")); if(!doel||doel.querySelector(".fbk-bar")) return;
  var d=document.createElement("div"); d.className="fbk-plek"; d.style.cssText="margin:12px 0;text-align:center";
  var bar=document.createElement("div"); d.appendChild(bar);
  var wijze=s.getAttribute("data-fb-wijze")||"na";
  if(wijze==="voor") doel.parentNode.insertBefore(d,doel); else if(wijze==="in") doel.appendChild(d); else doel.parentNode.insertBefore(d,doel.nextSibling);
  maak(bar,{onderdeel:s.getAttribute("data-fb-onderdeel")||"pagina"});
}
function start(){
  voegStijlToe(); automatisch(); leegWachtrij();
  try{ new MutationObserver(ververs).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]}); }catch(e){}
  window.addEventListener("online",leegWachtrij);
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();

window.FeedbackKnoppen={maak:maak,ververs:ververs,config:FB_CONFIG,tekst:FB_TXT,_wachtrij:function(){ return lees(localStorage,SLEUTEL_WACHTRIJ,[]); }};
})();
