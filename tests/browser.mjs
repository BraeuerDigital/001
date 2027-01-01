// Browser-Tests gegen den laufenden Container (Playwright, Chromium).
// Nutzung: BASE=http://localhost:8080 node tests/browser.mjs
// Screenshots landen in tests/screenshots/ (nicht versioniert).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE || "http://localhost:8080";
const PAGES = ["/", "/leistungen.html", "/ueber-mich.html", "/kontakt.html", "/impressum.html", "/datenschutz.html", "/gibt-es-nicht"];
const VIEWPORTS = { mobil: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
mkdirSync("tests/screenshots", { recursive: true });

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log(`  OK     ${m}`); };
const bad = (m) => { fail++; console.log(`  FEHLER ${m}`); };
const check = (cond, m) => (cond ? ok(m) : bad(m));

// Ohne Animation scrollen (die Seite nutzt scroll-behavior: smooth)
const scrollThrough = (page) => page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
    scrollTo({ top: y, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 120));
  }
  scrollTo({ top: 0, behavior: "instant" });
});

// Lokal ohne Playwright-Browser-Download: CHROME_PATH=/pfad/zu/chrome node tests/browser.mjs
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
  console.log(`== ${vpName} ${viewport.width}×${viewport.height}`);
  const ctx = await browser.newContext({ viewport, reducedMotion: "no-preference" });
  for (const path of PAGES) {
    const page = await ctx.newPage();
    const is404 = path === "/gibt-es-nicht";
    const problems = [];
    page.on("console", (m) => {
      if (m.type() !== "error" && m.type() !== "warning") return;
      if (is404 && /status of 404/.test(m.text())) return; // gewollter 404-Status des Dokuments
      problems.push(`console.${m.type()}: ${m.text()}`);
    });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => { if (!r.url().startsWith("mailto:")) problems.push(`requestfailed: ${r.url()}`); });
    page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith(path)) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

    const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
    const label = `${vpName} ${path}`;
    check(res.status() === (is404 ? 404 : 200), `${label} Status ${res.status()}`);

    await scrollThrough(page);
    await page.waitForTimeout(1500);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `${label} kein horizontaler Overflow (${overflow}px)`);

    const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc, alt: i.getAttribute("alt"), expected: !i.closest("[hidden]"), ok: i.complete && i.naturalWidth > 0, w: i.getAttribute("width"), h: i.getAttribute("height") })));
    check(imgs.every((i) => i.alt !== null), `${label} alle Bilder haben alt-Attribut`);
    const broken = imgs.filter((i) => i.expected && !i.ok).map((i) => i.src);
    check(broken.length === 0, `${label} alle sichtbaren Bilder geladen ${broken.join(", ")}`);
    check(imgs.every((i) => i.w && i.h), `${label} alle Bilder mit width/height (kein Layout-Shift)`);

    const h1 = await page.locator("h1").count();
    check(h1 === 1, `${label} genau eine h1 (${h1})`);

    const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv")].filter((e) => getComputedStyle(e).opacity === "0").length);
    check(hidden === 0, `${label} alle Reveal-Elemente nach dem Scrollen sichtbar (${hidden} verborgen)`);

    check(problems.length === 0, `${label} keine Konsolen-/CSP-/Netzwerkfehler${problems.length ? "\n         " + problems.join("\n         ") : ""}`);

    await page.screenshot({ path: `tests/screenshots/${vpName}${path.replace(/[/.]/g, "_").replace(/^_$/, "_index")}.png`, fullPage: true });
    await page.close();
  }

  const page = await ctx.newPage();

  // Tastatur: erster Tab-Stopp ist der Skip-Link und wird sichtbar
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  const skip = await page.evaluate(() => { const a = document.activeElement; return a?.classList.contains("skip") && a.getBoundingClientRect().left >= 0; });
  check(skip, `${vpName} Skip-Link per Tab erreichbar und sichtbar`);
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check(outline !== "none", `${vpName} sichtbarer Fokusrahmen (${outline})`);

  // Navigation: Hamburger-Menü (mobil/tablet) bzw. sichtbare Navigation (desktop)
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const btn = page.locator(".menu-btn");
  if (await btn.isVisible()) {
    await btn.click();
    await page.waitForTimeout(500);
    check((await btn.getAttribute("aria-expanded")) === "true", `${vpName} Menü öffnet (aria-expanded=true)`);
    check(await page.locator("#nav a[href='leistungen.html']").isVisible(), `${vpName} Menülinks sichtbar`);
    check((await page.evaluate(() => document.body.style.overflow)) === "hidden", `${vpName} Scrollen bei offenem Menü gesperrt`);
    await page.screenshot({ path: `tests/screenshots/${vpName}_menu_offen.png` });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    check((await btn.getAttribute("aria-expanded")) === "false", `${vpName} Escape schließt Menü`);
    check(await page.evaluate(() => document.activeElement?.classList.contains("menu-btn")), `${vpName} Fokus kehrt zum Menü-Button zurück`);
  } else {
    check(await page.locator("#nav a[href='leistungen.html']").isVisible(), `${vpName} Desktop-Navigation sichtbar`);
  }

  // Schnellkontakt-Leiste erscheint nach dem Scrollen
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  await page.waitForTimeout(800);
  check(await page.locator(".quick.on").count() === 1, `${vpName} Schnellkontakt-Leiste erscheint nach Scrollen`);
  await page.close();
  await ctx.close();
}

// Kontaktformular: Pflichtfelder, Labels, Absenden ohne Datenübertragung
{
  console.log("== Kontaktformular");
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(BASE + "/kontakt.html");
  for (const id of ["name", "email", "message"]) {
    check(await page.locator(`label[for='${id}']`).count() === 1, `Label für #${id}`);
    check(await page.locator(`#${id}[required]`).count() === 1, `#${id} ist Pflichtfeld`);
  }
  await page.click("button[type=submit]");
  check(await page.evaluate(() => !document.querySelector("#contact-form").checkValidity()), "leeres Formular wird nicht abgeschickt");
  await page.fill("#name", "Test Person");
  await page.fill("#email", "test@example.org");
  await page.fill("#message", "Hallo – Testnachricht");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.click("button[type=submit]");
  await page.waitForTimeout(800);
  // Ohne JS-Handler würde das Formular per GET an /kontakt.html?name=… gesendet.
  check(!page.url().includes("name="), `Formular wird per JS als mailto vorbereitet, keine Daten in der URL (${page.url()})`);
  check(errors.length === 0, `kein JS-Fehler beim Absenden ${errors.join("; ")}`);
  await ctx.close();
}

// prefers-reduced-motion: Inhalte sofort sichtbar, keine Animationen
{
  console.log("== prefers-reduced-motion");
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv,.hero .in")].filter((e) => getComputedStyle(e).opacity !== "1").length);
  check(hidden === 0, `bei reduzierter Bewegung sofort alles sichtbar (${hidden} verborgen)`);
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector(".hero-img img")).animationName);
  check(anim === "none", `Hero-Animation deaktiviert (${anim})`);
  await ctx.close();
}

// Der Designwechsel ist bewusst: alte Schmuck-Selektoren durch die bestätigten
// Webdesign-Szenen ersetzen. Allgemeine Browser-, Kontakt- und Sicherheitschecks bleiben oben.
const wait = (ms)=>new Promise(r=>setTimeout(r,ms));
const consentless=['kompakt','praesenz','dynamik','erlebnis-3d'];
for(const width of [320,390,768,1024,1440]){
 const mobile=width<600,ctx=await browser.newContext({viewport:{width,height:820},hasTouch:mobile,isMobile:mobile,reducedMotion:"no-preference"});
 const p=await ctx.newPage(),errors=[],outside=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(BASE))outside.push(r.url())});
 const go=async(hash='')=>{await p.goto(BASE+'/leistungen.html'+hash,{waitUntil:'domcontentloaded'});await p.evaluate(()=>document.fonts.ready)};
 await go();
 const hero=p.locator('.hero'),logo=hero.locator('.logo-light');
 check(await hero.locator('.silk-field').evaluate(e=>e.decode().then(()=>e.naturalWidth>0,()=>false)),width+'px: lokales Hero-Bild geladen');
 check(await logo.isVisible()&&await logo.getAttribute('aria-pressed')==='false',width+'px: Original-B interaktiv');
 await logo.click();check(await logo.getAttribute('aria-pressed')==='true',width+'px: B reagiert auf Klick');
 await logo.click();check(await logo.getAttribute('aria-pressed')==='false',width+'px: Licht wieder lösbar');
 check(!await p.locator('.eclipse-theatre,.eclipse-comet,.finale-orbit,.offer-folio,.copper-veil').count(),width+'px: keine verworfenen Motive');
 check(await p.locator('.mini-head a[href="kontakt.html#contact-form"]').isVisible(),width+'px: echte Kontaktseite in Navigation');
 check(await p.locator('.bd-site-links a[href="impressum.html"]').isVisible()&&await p.locator('.bd-site-links a[href="datenschutz.html"]').isVisible(),width+'px: Impressum und Datenschutz vorhanden');
 // Flow, four chapters and labels.
 for(const [i,key] of consentless.entries()){
  const offer=p.locator('#'+key);
  await offer.locator('.facts').scrollIntoViewIfNeeded();
  await p.waitForTimeout(100);
  const a=await offer.locator('.story').boundingBox(),d=await offer.locator('.facts').boundingBox();
  check(a&&d&&(width<=850?d.y>a.y:(i%2?d.x<a.x:a.x<d.x)),width+'px: '+key+' alternierende Desktop-/Text-zuerst-Mobilansicht');
  check(await offer.locator('.feature-stage').isVisible(),width+'px: '+key+' lokale Demo sichtbar');
  check(await offer.locator('a.bd-contact-cta').isVisible()&&await offer.locator('button[data-pick-web]').isVisible(),width+'px: '+key+' echte Anfrage und Vormerkung getrennt');
 }
 // Presence and Dynamik remain functional.
 await p.locator('button[data-mini-page="last"]').click();
 check(await p.locator('.presence-stage').getAttribute('data-mini-page')==='last'&&await p.locator('button[data-mini-page="last"]').getAttribute('aria-pressed')==='true',width+'px: Präsenz startet Kontakt-Unterseite in Demo');
 await p.locator('#impuls').click();
 check(await p.locator('#pulse-stage').evaluate(e=>e.classList.contains('feature-on')),width+'px: Dynamik Lichtimpuls ausgelöst');
 // Actual flight route follows scroll in either direction, without wheel hijack.
 const move=async id=>{await p.locator(id).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(130)};
 await move('#kompakt');
 const y=()=>p.locator('.universe').evaluate(e=>parseFloat(e.style.getPropertyValue('--flight-y')));
 let first=await y();await move('#faq');let last=await y();await move('#dynamik');let mid=await y();
 check(Number.isFinite(first)&&last>mid&&mid>first,width+'px: Flugbahn folgt Vorwärts-/Rückwärtsscroll');
 check(await p.locator('.universe').evaluate(e=>JSON.parse(e.dataset.flightStops).length>=9),width+'px: Flugbahn verbindet Kapitel');
 // Three layers: both entry points, state and geometric anchor checks.
 const stage=p.locator('#depth-stage'),toggle=p.locator('#hc-open'),turn=p.locator('#turn'),zoom=p.locator('#depth-zoom'),pause=p.locator('#depth-pause');
 await stage.scrollIntoViewIfNeeded();await pause.click();await stage.scrollIntoViewIfNeeded();
 const selection=()=>p.locator('#bd-site-choice').inputValue();
 await p.locator('#hc-client').click();check(await toggle.getAttribute('aria-expanded')==='true'&&(await selection())==='',width+'px: Miniatur öffnet nur Demo, keine Paketwahl');
 await p.waitForTimeout(1350);
 const geometry=await stage.evaluate(e=>{const ps=[...e.querySelectorAll('[data-hc-plane]')].sort((a,b)=>a.dataset.hcPlane-b.dataset.hcPlane).map(x=>new DOMMatrix(getComputedStyle(x).transform));return [...e.querySelectorAll('.hc-beam')].every((x,i)=>{const a=ps[i],b=ps[i+1],m=new DOMMatrix(getComputedStyle(x).transform);return Math.max(Math.abs(m.m41-(a.m41+b.m41)/2),Math.abs(m.m42-(a.m42+b.m42)/2),Math.abs(m.m43-(a.m43+b.m43)/2))<.02})});
 check(geometry,width+'px: Lichtachsen teilen Modellkoordinaten');
 for(const k of ['0','1','2']){await p.locator('[data-hc-select="'+k+'"]').click();await p.waitForTimeout(500);check(await p.locator('.hc-world').getAttribute('data-focus')===k,width+'px: Ebene '+k+' auswählbar')}
 await p.locator('[data-hc-select="all"]').click();
 await p.waitForTimeout(500);
 for(const a of [-62,62]){
  await turn.fill(String(a));await zoom.fill('132');
  const fit=await stage.evaluate(s=>{const r=s.getBoundingClientRect();return [...s.querySelectorAll('.hc-plane')].every(e=>{const q=e.getBoundingClientRect();return q.left>=r.left-2&&q.right<=r.right+2&&q.top>=r.top-2&&q.bottom<=r.bottom+2})});
  check(fit,width+'px: max. Zoom / Winkel '+a+' innerhalb der Bühne');
 }
 await toggle.click();await p.waitForTimeout(850);check(await toggle.getAttribute('aria-expanded')==='false'&&await turn.inputValue()==='62',width+'px: Schließen erhält Drehung');
 await p.locator('#turn-reset').click();await p.waitForTimeout(530);check(await turn.inputValue()==='-28'&&await zoom.inputValue()==='100'&&await pause.getAttribute('aria-pressed')==='true',width+'px: Reset erhält Nutzerpause');
 // Direct real contact of each service. Only allowlisted package parameter, no outgoing mail.
 for(const [key,param,want] of [['kompakt','kompakt','Kompakt'],['praesenz','praesenz','Präsenz'],['dynamik','dynamik','Dynamik'],['erlebnis-3d','3d','3D-Erlebnis']]){
  await go('#'+key);await p.locator('#'+key+' .bd-contact-cta').click();
  check(new URL(p.url()).pathname==='/kontakt.html'&&new URL(p.url()).searchParams.get('paket')===param&&(await p.locator('#message').inputValue()).includes(want),width+'px: '+key+' zur Kontaktseite mit Vorauswahl');
 }
 await go('#betreuung');
 const cards=p.locator('.bd-care__card');
 const row=await cards.evaluateAll(a=>a.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right,r.top,e.scrollWidth<=e.clientWidth]}));
 check(row.length===3&&row.every((r,i)=>Math.abs(r[2]-row[0][2])<2&&r[0]>=-1&&r[1]<=width+1&&r[3]&&(!i||r[0]>=row[i-1][1]-1)),width+'px: drei Monatskarten auf einer Zeile');
 for(const [id,price] of [['core','27'],['service','73'],['focus','137']]){
  if((await p.locator('#'+id).getAttribute('aria-expanded'))!=='true')await p.locator('#'+id).click();
  check(await p.locator('#umfang-'+id).isVisible()&&await p.locator('.bd-care__panel:visible').count()===1,width+'px: '+id+' Details exklusiv geöffnet');
  check((await p.locator('#'+id).innerText()).includes(price),width+'px: '+id+' Preis korrekt');
 }
 const table=p.locator('#vergleich table');check((await table.boundingBox()).width<=width&&await table.evaluate(e=>e.scrollWidth<=e.clientWidth+1),width+'px: Vergleich ohne horizontalen Überlauf');
 await p.locator('#umfang-focus .bd-contact-cta').click();
 check((await p.locator('#message').inputValue()).includes('Focus'),width+'px: Monatsanfrage leitet mit Auswahl weiter');
 // Explicit note transfer in same tab; no query contains the note and storage is consumed.
 await go('#erlebnis-3d');
 await p.locator('#erlebnis-3d button[data-pick-web]').click();
 await p.locator('#individuell [data-brief-next]').click();
 await p.locator('#bd-brief-extra').fill('TEST – keine echte Anfrage');
 await p.locator('#individuell [data-brief-next]').click();
 let note=await p.locator('#bd-brief-output').inputValue();
 check(await p.evaluate(()=>sessionStorage.getItem('bd-project-note-v1'))===null,width+'px: ohne Klick keine Notiz gespeichert');
 await p.locator('[data-note-contact]').click();
 check(note===await p.locator('#message').inputValue()&&!p.url().includes('notiz=')&&await p.evaluate(()=>sessionStorage.getItem('bd-project-note-v1'))===null,width+'px: Notiz genau einmal lokal übernommen, URL sauber');
 await p.goto(BASE+'/kontakt.html?paket=constructor');check((await p.locator('#message').inputValue())==='',width+'px: nicht erlaubter Paketparameter ignoriert');
 check(errors.length===0&&outside.length===0,width+'px: keine JS/CSP-Fehler und keine externen Requests '+errors.join('; '));
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px: kein Seitenüberlauf');
 await ctx.close();
}
{
 const ctx=await browser.newContext({viewport:{width:390,height:820},reducedMotion:'reduce'}),p=await ctx.newPage();
 for(const [hash,id] of [['websites','willkommen'],['dynamik-demo','dynamik'],['immersive-3d','erlebnis-3d'],['kapitel-3d','erlebnis-3d'],['auftritt','service'],['umfang-wirkung','umfang-focus']]){
  await p.goto(BASE+'/leistungen.html#'+hash);await p.waitForTimeout(180);
  check(await p.locator('#'+id).isVisible()&&await p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}),'alte Sprungmarke '+hash+' zeigt '+id);
 }
 await p.goto(BASE+'/leistungen.html#erlebnis-3d');
 check(await p.locator('.depth-stage .depth-float').evaluate(e=>getComputedStyle(e).animationName)==='none','Reduzierte Bewegung: kein Schweben');
 await p.locator('#hc-open').press('Enter');
 await p.locator('[data-hc-select="1"]').press('Space');
 check(await p.locator('.hc-world').getAttribute('data-focus')==='1','Reduzierte Bewegung und Tastatur: vollständige Direktansichten');
 await p.locator('[data-hc-select="all"]').press('Enter');
 check(await p.locator('.hc-world').getAttribute('data-focus')==='all','Ebenenübersicht per Tastatur');
 await p.evaluate(()=>sessionStorage.setItem('bd-project-note-v1',JSON.stringify({note:'alte Notiz',at:Date.now()-960000})));
 await p.goto(BASE+'/kontakt.html?notiz=1');check((await p.locator('#message').inputValue())===''&&await p.evaluate(()=>sessionStorage.getItem('bd-project-note-v1'))===null,'Abgelaufene Notiz wird verworfen');
 await ctx.close();
}
{
 const ctx=await browser.newContext({viewport:{width:375,height:820},javaScriptEnabled:false}),p=await ctx.newPage();
 await p.goto(BASE+'/leistungen.html#betreuung');
 await p.locator('#core').click();
 check(await p.locator('.bd-care__panel:visible').count()===3&&await p.locator('#umfang-core .bd-contact-cta').isVisible(),'Ohne JavaScript: Karten verlinken auf sichtbare Details und direkte Anfrage');
 await p.locator('#umfang-core .bd-contact-cta').click();
 check(new URL(p.url()).pathname==='/kontakt.html'&&await p.locator('#contact-form button[type=submit]').isDisabled(),'Ohne JavaScript: Kontakt erreichbar, kein ungewolltes Formular');
 await ctx.close();
}
{
 const ctx=await browser.newContext(),p=await ctx.newPage();await p.goto(BASE+'/leistungen.html');await p.evaluate(()=>document.fonts.ready);
 const fonts=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/fonts/')));
 check(fonts.length>=4&&fonts.every(n=>n.endsWith('.woff2')),'Vier lokale WOFF2-Schriften geladen');
 await ctx.close();
}
// Real touch events: vertical scrolling is not interpreted as an order or opening gesture.
{
 const c=await browser.newContext({viewport:{width:390,height:700},isMobile:true,hasTouch:true}),p=await c.newPage();
 await p.goto(BASE+'/leistungen.html#erlebnis-3d');await p.locator('#depth-stage').scrollIntoViewIfNeeded();
 await p.waitForTimeout(300);
 const box=await p.locator('#depth-stage').boundingBox(), before=await p.evaluate(()=>scrollY),cdp=await c.newCDPSession(p);
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*15}]});await p.waitForTimeout(20)}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
 check(await p.evaluate(()=>scrollY)>before+20&&await p.locator('#hc-open').getAttribute('aria-expanded')==='false','Touch: vertikales Wischen scrollt ohne versehentliche Öffnung');
 await p.locator('#hc-open').tap();check(await p.locator('#hc-open').getAttribute('aria-expanded')==='true','Touch: Ebenen gezielt antippen');
 await p.locator('[data-hc-select="1"]').tap();check(await p.locator('.hc-world').getAttribute('data-focus')==='1','Touch: Anfrageweg fokussieren');
 await c.close();
}
await browser.close();
console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail?1:0);
