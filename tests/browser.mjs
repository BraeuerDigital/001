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

// Sternenhimmel ohne Finsternis oder Kometen: scrollgekoppelt und pausierbar.
for (const width of [320,390,1440]) {
  const life = await browser.newContext({viewport:{width,height:width<600?720:900},reducedMotion:"no-preference"});
  const p = await life.newPage();
  await p.goto(BASE+"/leistungen.html",{waitUntil:"domcontentloaded"});
  const hero = p.locator(".atelier-hero--eclipse");
  const stars = hero.locator(".eclipse-stars");
  check(await stars.isVisible() && await stars.locator("circle").count() > 50, width+"px: Sternenhimmel im Einstieg sichtbar");
  check(await hero.locator(".eclipse-theatre,.eclipse-sun,.eclipse-moon,.eclipse-comet").count() === 0 && !/KUPFERFINSTERNIS/.test(await hero.textContent()), width+"px: Keine Finsternis oder Kometen im Einstieg");
  check(await hero.evaluate(e => getComputedStyle(e).backgroundImage.includes("rgba(165, 91, 61")), width+"px: Weicher Kupferschein bleibt sichtbar");
  check(await stars.evaluate(e=>e.getAnimations().some(a=>a.animationName==="eclipse-drift" && a.effect.getTiming().iterations===Infinity)), width+"px: Sterne bewegen sich sanft im Stand");
  const veil = hero.locator(".hero-jewel");
  const fold = veil.locator(".hero-jewel-photo");
  check(await veil.isVisible() && await fold.evaluate(e=>e.decode().then(()=>e.naturalWidth>0,()=>false)), width+"px: Schmuckmotiv sichtbar");
  const firstFold = await fold.evaluate(e => getComputedStyle(e).transform);
  const runs = await fold.evaluate(e => e.getAnimations().some(a => a.effect.getTiming().iterations === Infinity));
  check(runs && await p.waitForFunction(before => getComputedStyle(document.querySelector(".hero-jewel-photo")).transform !== before, firstFold,{timeout:3500}).then(()=>true,()=>false), width+"px: Schmuckmotiv bewegt sich im Stand");
  check(await hero.locator(".atelier-actions a").first().isVisible() && await p.locator("video").count()===0, width+"px: Anfragewege sichtbar, kein Autoplay-Medium");
  await p.evaluate(()=>scrollTo({top:185,behavior:"instant"}));
  check(await p.waitForFunction(()=>parseFloat(document.querySelector(".atelier-hero--eclipse").style.getPropertyValue("--eclipse-drift"))<-16,null,{timeout:3500}).then(()=>true,()=>false), width+"px: Sterne bewegen sich beim ersten Scrollen mit");
  await p.evaluate(()=>scrollTo({top:0,behavior:"instant"}));
  await hero.locator(".eclipse-toggle").click();
  check(await p.locator(".atelier").getAttribute("data-universe-motion")==="off" && await stars.evaluate(e=>e.getAnimations().length===0) && await fold.evaluate(e=>e.getAnimations().length===0), width+"px: Sterne und Schmuckmotiv pausierbar");
  await hero.getByRole("button",{name:"Bewegung fortsetzen"}).click();
  check(await stars.evaluate(e=>e.getAnimations().length===1), width+"px: Bewegung fortsetzbar");
  await p.evaluate(()=>scrollTo({top:document.querySelector("#faq").offsetTop,behavior:"instant"}));
  check(await p.waitForFunction(()=>document.querySelector("#faq").style.getPropertyValue("--universe-stretch") && document.querySelector(".atelier").dataset.eclipseAway==="true",null,{timeout:3500}).then(()=>true,()=>false), width+"px: Die FAQ bewegt sich beim Scrollen, der ferne Einstieg pausiert");
  for (const id of ["#bereitstellung","#monatlich","#faq"]) {
    check(await p.locator(id).evaluate(e=>getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)"), width+"px: "+id+" bleibt Teil des Sternenhimmels");
  }
  await life.close();
}
{
  const c=await browser.newContext({viewport:{width:390,height:720},reducedMotion:"reduce"});
  const p=await c.newPage();
  await p.goto(BASE+"/leistungen.html",{waitUntil:"domcontentloaded"});
  check(await p.locator(".eclipse-stars").isVisible() && await p.locator(".eclipse-stars").evaluate(e=>e.getAnimations().length===0) && await p.locator(".hero-jewel-photo").evaluate(e=>e.getAnimations().length===0) && !await p.locator(".eclipse-toggle").isVisible(), "Bei reduzierter Bewegung bleiben Sterne und Schmuckmotiv ruhig");
  await p.locator(".orbit-cue").click();
  check(new URL(p.url()).hash==="#websites", "Scroll-Hinweis führt zu den Angeboten");
  check(await p.locator(".plan-sigil").count()===3, "Drei Monatsangebote mit je eigenem Orbit-Symbol");
  await c.close();
}

// Paketwahl: Die entscheidenden Unterschiede sind auf schmalen Geräten direkt lesbar.
for (const width of [320,390]) {
  const c=await browser.newContext({viewport:{width,height:760},reducedMotion:"reduce",isMobile:true,hasTouch:true});
  const p=await c.newPage();
  await p.goto(BASE+"/leistungen.html#websites",{waitUntil:"domcontentloaded"});
  const nav=p.locator(".chapter-nav");
  const sectionLabels=p.locator(".chapter-nav a,.chapter-index,.chapter-details figcaption,.story-pages span,.atelier .eyebrow");
  check(!((await sectionLabels.allTextContents()).some(text=>/\b0[1-9]\b|\b[1-9]\s*\/\s*[1-9]\b/.test(text))), width+"px: Paketwahl, Kapitel und Demos ohne Gliederungsnummern");
  const clues = {"kompakt":"Alles auf einer Seite","praesenz":"Eigene Unterseiten","dynamik":"Animation & Interaktion","erlebnis-3d":"Drehbares 3D-Modell"};
  for (const [id,label] of Object.entries(clues)){
    const el=nav.locator(`[href="#${id}"] small`);
    check(await el.isVisible() && (await el.textContent())===label && await el.evaluate(e=> e.scrollWidth<=e.clientWidth+1), width+"px: Paketunterschied lesbar: "+label);
  }
  await nav.locator('[href="#praesenz"]').tap();
  check(new URL(p.url()).hash==="#praesenz" && (await p.locator('#praesenz .chapter-scope').textContent()).includes("eigene Seite für Workshops"), width+"px: Präsenz führt zur eigenen Unterseite");
  await nav.locator('[href="#erlebnis-3d"]').tap();
  check(new URL(p.url()).hash==="#erlebnis-3d" && await p.locator('#erlebnis-3d .chapter-scope').isVisible(), width+"px: 3D-Erlebnis führt zum beschriebenen 3D-Angebot");
  await c.close();
}

// Die entfernten Motive werden weder gerendert noch geladen.
for (const width of [390,1440]) {
  const c=await browser.newContext({viewport:{width,height:820}});
  const p=await c.newPage();
  const old = [];
  p.on("request", r => {if (/assets\/img\/kosmos|atelier-model\.js/.test(r.url())) old.push(r.url());});
  await p.goto(BASE+"/leistungen.html",{waitUntil:"domcontentloaded"});
  for(const id of ["#kompakt","#praesenz","#dynamik","#erlebnis-3d","#projektstart"]){
    await p.locator(id).scrollIntoViewIfNeeded();
    check(await p.locator(id).isVisible(), width+"px: Abschnitt bleibt erreichbar: "+id);
  }
  check(await p.locator(".finale-orbit,.chapter-media,.motion-panel,.d3-start,.copper-veil,.copper-fan").count()===0, width+"px: Keine alten Planeten, Lichtschleier oder Abschlusskugel");
  check(old.length===0, width+"px: Keine entfernten Bild- oder 3D-Ressourcen geladen");
  check(await p.locator('#projektstart a[href="kontakt.html#contact-form"]').isVisible(), width+"px: Projektanfrage bleibt erhalten");
  await c.close();
}

// The route crosses the whole page and follows both scroll directions.
for (const width of [390,1440]) {
  const ctx=await browser.newContext({viewport:{width,height:820}});
  const p=await ctx.newPage();
  await p.goto(BASE+"/leistungen.html",{waitUntil:"domcontentloaded"});
  await p.locator('[data-flight-ready="true"]').waitFor();
  const route=p.locator(".flight-route");
  const count=await route.locator(".flight-stations circle").count();
  check(count===9, width+"px: Kupferbahn verbindet neun Stationen bis zum Kontakt");
  const center=async id=>p.evaluate(id=>scrollTo({top:document.querySelector(id).getBoundingClientRect().top+scrollY-220,behavior:"instant"}),id);
  const marker=async()=>route.evaluate(e=>parseFloat(e.style.getPropertyValue("--flight-y")));
  await center("#kompakt");
  await p.waitForFunction(()=>getComputedStyle(document.querySelector(".flight-probe")).opacity==="1");
  const first=await marker();
  await center("#faq");
  await p.waitForFunction(a=>parseFloat(document.querySelector(".flight-route").style.getPropertyValue("--flight-y"))>a+500,first);
  const last=await marker();
  await center("#dynamik");
  await p.waitForFunction(a=>parseFloat(document.querySelector(".flight-route").style.getPropertyValue("--flight-y"))<a-500,last);
  check(last>await marker() && await marker()>first,width+"px: Flugpunkt folgt nativem Scrollen vorwärts und rückwärts");
  if (width===390) {
    check(await route.evaluate(e=>parseFloat(e.style.getPropertyValue("--flight-x"))<18),"Mobil: Kupferfaden bleibt außerhalb des Texts");
    await p.emulateMedia({reducedMotion:"reduce"});
    check(!await route.locator(".flight-map--lit").isVisible() && !await route.locator(".flight-probe").isVisible(),"Reduzierte Bewegung: nur die statische Flugbahn bleibt sichtbar");
  }
  await ctx.close();
}

// Leistungsseite: Angebotswahl, Details, alte Sprungmarken und Kontaktübergabe
{
  console.log("== Leistungsseite");
  const errorsOf = (page) => { const e = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error") e.push(m.text()); }); return e; };

  // Desktop: Angebote und Details mit Maus und Tastatur
  const desk = await browser.newContext({ viewport: VIEWPORTS.desktop });
  let page = await desk.newPage();
  let errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check(await page.locator(".chapter:visible").count() === 4, "Vier eigenständige Website-Angebote im Lesefluss");
  for (const [index, key] of ["kompakt", "praesenz", "dynamik", "erlebnis-3d"].entries()) {
    const offer = page.locator("#" + key);
    const copy = await offer.locator(".chapter-copy").boundingBox();
    const media = await offer.locator(".chapter-details").boundingBox();
    check(copy && media && (index % 2 ? media.x < copy.x : copy.x < media.x), `Desktop: ${key} hat die richtige Detailseite`);
    const picture = offer.locator(".offer-folio img");
    await picture.scrollIntoViewIfNeeded();
    check(await picture.isVisible() && await picture.evaluate(e=>e.decode().then(()=>e.naturalWidth>0,()=>false)), `${key}: Schmuckstudie sichtbar und geladen`);
    check(await offer.locator(".chapter-details .chapter-cta").isVisible(), `${key}: Anfrageweg im Leistungsumfang sichtbar`);
  }
  await page.locator('.chapter-nav a[href="#kompakt"]').press("Enter");
  await page.waitForURL(/#kompakt$/);
  check(await page.locator("#kompakt .chapter-copy").isVisible(), "Kompakt per Tastatur-Sprungmarke erreichbar");
  const det = page.locator("#dynamik .o-more > summary");
  await det.focus(); await page.keyboard.press("Enter");
  check(await page.locator("#dynamik .o-more").evaluate((d) => d.open), "Details eines Angebots per Tastatur aufklappbar");

  check(errs.length === 0, `Leistungsseite ohne Konsolenfehler ${errs.join(" | ")}`);
  await page.close();

  // Alte Sprungmarken und direkte Links zu den Demos.
  page = await desk.newPage();
  for (const [hash, selector] of [["dynamik-demo", "#dynamik"], ["immersive-3d", "#erlebnis-3d"], ["kapitel-3d", "#erlebnis-3d"], ["offer-preview", "#pakete"]]) {
    await page.goto(BASE + "/leistungen.html#" + hash, { waitUntil: "networkidle" });
    const inView = await page.waitForFunction((target) => {
      const r = document.querySelector(target).getBoundingClientRect();
      return r.bottom > 72 && r.top < innerHeight;
    }, selector, {timeout:3000}).then(() => true, () => false);
    check(inView, `Sprungmarke #${hash} zeigt ihr Ziel`);
  }
  await page.goto(BASE + "/leistungen.html#auftritt", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  const top = await page.locator("#service").evaluate((e) => e.getBoundingClientRect().top);
  check(top >= -10 && top < 400, `alte Sprungmarke #auftritt landet bei Service (${Math.round(top)}px)`);
  await page.goto(BASE + "/leistungen.html#umfang-wirkung", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
  check(await page.locator("#umfang-focus").isVisible(), "alte Sprungmarke #umfang-wirkung öffnet den Umfang von Focus");
  await page.goto(BASE + "/leistungen.html#umfang-core", { waitUntil: "networkidle" });
  check(await page.locator("#umfang-core").isVisible(), "Sprungmarke #umfang-core öffnet den Umfang");

  // Kontaktübergabe (ohne echte Nachricht)
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await scrollThrough(page);
  await page.click('#service button.plan-tile');
  await page.click('#umfang-service a.btn');
  await page.waitForURL(/kontakt\.html\?paket=service/);
  check((await page.inputValue("#message")).startsWith("Ich interessiere mich für das Monatsangebot Service."), "„Service anfragen“ belegt das Kontaktformular vor");
  for (const [p, want] of [["praesenz", "das Website-Angebot Präsenz"], ["selbst", "die eigene Bereitstellung"], ["auftritt", "das Monatsangebot Service"], ["constructor", null]]) {
    await page.goto(BASE + `/kontakt.html?paket=${p}`, { waitUntil: "networkidle" });
    const v = await page.inputValue("#message");
    check(want ? v.includes(want) : v === "", `Kontakt ?paket=${p}: ${want ? "vorbelegt" : "ignoriert"}`);
  }
  await page.close();
  await desk.close();

  // Mobil mit Touch: Angebote und Details direkt erreichbar
  const mob = await browser.newContext({ viewport: VIEWPORTS.mobil, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  page = await mob.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  for (const key of ["kompakt", "praesenz", "dynamik", "erlebnis-3d"]) {
    const link = page.locator(`.chapter-nav a[href="#${key}"]`);
    await link.scrollIntoViewIfNeeded(); await link.tap();
    await page.waitForURL(new RegExp(`#${key}$`));
    const text = await page.locator(`#${key} .chapter-copy`).boundingBox();
    const media = await page.locator(`#${key} .chapter-details`).boundingBox();
    check(text && media && media.y > text.y && Math.abs(media.x - text.x) < 3, `Mobil: ${key} per Tap erreichbar, Details folgen dem Text`);
  }
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(900);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 0, `Mobil: alle Details offen ohne horizontalen Overflow (${ov}px)`);
  await page.screenshot({ path: "tests/screenshots/mobil_leistungen_alles_offen.png", fullPage: true });
  check(errs.length === 0, `Mobil ohne Konsolenfehler ${errs.join(" | ")}`);
  await mob.close();


}

// Ohne JavaScript: alle Inhalte sichtbar; Schriften werden als WOFF2 geladen
{
  console.log("== Ohne JavaScript / Schriften");
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, javaScriptEnabled: false });
  for (const path of ["/", "/leistungen.html", "/kontakt.html"]) {
    const page = await ctx.newPage();
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv")].filter((e) => getComputedStyle(e).opacity !== "1").length);
    check(hidden === 0, `ohne JavaScript ${path}: alle Inhalte sichtbar (${hidden} verborgen)`);
    await page.close();
  }
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx2.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /\/fonts\//.test(n)));
  check(fonts.length > 0 && fonts.every((n) => n.endsWith(".woff2")), `Schriften als WOFF2 geladen (${fonts.map((n) => n.split("/").pop()).join(", ")})`);
  await ctx2.close();
}

// Scroll-Erzählung: Browser behält Scroll-Steuerung; beide Leserichtungen funktionieren.
{
  console.log("== Scroll-Erzählung");
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  const cues = ["kompakt", "praesenz", "dynamik", "erlebnis-3d"];
  const homeStyle = await ctx.newPage();
  await homeStyle.goto(BASE + "/", {waitUntil:"networkidle"});
  const buttonStyle = (node) => {
    const s = getComputedStyle(node);
    return [s.borderRadius,s.borderColor,s.color,s.backgroundImage,s.boxShadow];
  };
  const buttonBase = await homeStyle.locator(".hero .btn").first().evaluate(buttonStyle);
  await homeStyle.close();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await page.locator('#core button.plan-tile').click();
  const planButton = page.locator('#umfang-core .btn');
  const serviceStyle = await planButton.evaluate(buttonStyle);
  check(JSON.stringify(buttonBase) === JSON.stringify(serviceStyle) && serviceStyle[0] === "18px", "Originaler Startseiten-Button im Monatsangebot, inklusive Kupfer-Glow");
  await planButton.hover();
  check(await page.waitForFunction(oldShadow => getComputedStyle(document.querySelector('#umfang-core .btn')).boxShadow !== oldShadow, serviceStyle[4], {timeout:3000}).then(() => true, () => false), "Monatsbutton leuchtet auf Hover sichtbar stärker");
  await page.evaluate(() => scrollTo({top:240,behavior:"instant"}));
  check(await page.waitForFunction(() => parseFloat(document.querySelector(".atelier-hero").style.getPropertyValue("--hero-copy-offset")) < -10,null,{timeout:3000}).then(() => true, () => false), "Der Einstiegstext bewegt sich schon vor dem ersten Kapitel");
  check(await page.locator(".atelier-finale img").count() === 0, "Kein Sockel- oder B-Motiv im Abschluss");
  const center = async (target, ratio) => target.evaluate((el, y) => {
    document.activeElement?.blur();
    const desired = el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight * y;
    scrollTo({top: desired, behavior:"instant"});
    return Math.abs(scrollY - desired) < 3;
  }, ratio);
  const twoFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  for (const key of [...cues, ...cues.slice(0, -1).reverse()]) {
    const passed = await center(page.locator("#" + key), .53);
    const current = await page.waitForFunction((id) => document.querySelector(".chapter-nav [aria-current=location]")?.hash === "#" + id, key, {timeout:3000}).then(() => true, () => false);
    check(passed && current, "Scroll synchronisiert in beide Richtungen: " + key);
  }
  for (const key of ["kompakt","praesenz","dynamik","erlebnis-3d","bereitstellung","monatlich","vergleich","faq"]) {
    const target = page.locator(`#${key}.flow-grid, #${key} .flow-grid`).first();
    await center(target,.75); await page.evaluate(twoFrames);
    const before = await target.locator(".flow-copy").evaluate(e => getComputedStyle(e).transform);
    await center(target,.31); await page.evaluate(twoFrames);
    const after = await target.locator(".flow-copy").evaluate(e => getComputedStyle(e).transform);
    check(before !== "none" && after !== "none" && before !== after, `Text bewegt sich tatsächlich mit dem Scrollen: ${key}`);
  }
  await ctx.close();

  for (const [name, options] of [["reduzierte Bewegung", { reducedMotion:"reduce" }], ["ohne JavaScript", {javaScriptEnabled:false}]]) {
    const still = await browser.newContext({viewport:VIEWPORTS.desktop,...options});
    const p = await still.newPage();
    await p.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
    check(await p.locator(".chapter-copy").first().evaluate(e => getComputedStyle(e).transform) === "none" || !options.reducedMotion && await p.locator(".chapter-copy").first().evaluate(e => new DOMMatrix(getComputedStyle(e).transform).m42 === 0), name + ": Text bleibt statisch");
    check(await p.locator(".chapter-details:visible").count() === 4 && await p.locator(".chapter:visible").count() === 4, name + ": alle Kapitel und Angebotsdetails normal erreichbar");
    await still.close();
  }

  const mobile = await browser.newContext({viewport:VIEWPORTS.mobil,hasTouch:true,isMobile:true});
  const m = await mobile.newPage();
  await m.goto(BASE + "/leistungen.html#websites", { waitUntil: "networkidle" });
  check(await m.locator(".chapter-details:visible").count() === 4, "Mobil: vier Angebotsdetails im Lesefluss");
  check(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Mobil: kein horizontaler Überlauf in der Erzählung");
  await mobile.close();
}

// Monthly prices: touch and keyboard use the same accessible disclosure buttons.
{
  console.log("== Drei Karten und Vergleich");
  const widths = [320, 375, 390, 580, 1280];
  for (const width of widths) {
    const isMobile = width < 721;
    const ctx = await browser.newContext({viewport:{width,height:820},hasTouch:isMobile,isMobile});
    const p = await ctx.newPage();
    await p.goto(BASE + "/leistungen.html#monatlich", {waitUntil:"networkidle"});
    const selectors = p.locator("button.plan-tile");
    const table = p.locator("#vergleich table");
    const row = await selectors.evaluateAll(cards => cards.map(e => {
      const r = e.getBoundingClientRect();
      return {x:r.x,y:r.y,right:r.right,height:r.height,fit:e.scrollWidth<=e.clientWidth};
    }));
    check(row.length === 3 && row.every((r,i) => r.y === row[0].y && r.fit && r.height >= 44 && r.x >= 0 && r.right <= width && (!i || r.x >= row[i-1].right)), `${width}px: drei lesbare Karten in derselben Zeile, ohne Wischen`);
    check((await table.boundingBox()).width <= width && await table.evaluate(t => t.scrollWidth <= t.clientWidth + 1) && (await table.locator("thead th").allTextContents()).join(" ") === "Leistung Core Service Focus", `${width}px: alle Vergleichsspalten ohne Wischen`);
    check(await p.locator(".plan-more:visible").count() === 0, `${width}px: alle Details starten geschlossen`);
    const service = selectors.nth(1);
    const restGlow = await service.evaluate(e => getComputedStyle(e).boxShadow);
    if (!isMobile) {
      await service.hover();
      check(await p.waitForFunction(shadow => getComputedStyle(document.querySelector("#service .plan-tile")).boxShadow !== shadow, restGlow, {timeout:3000}).then(() => true, () => false), "Desktop: Kupfer-Glow reagiert sichtbar auf Hover");
      await p.mouse.move(0,0);
    }
    const focus = selectors.nth(2);
    const trigger = async (control) => isMobile ? control.tap() : control.press("Enter");
    await trigger(service);
    const detail = p.locator("#umfang-service");
    const detailBox = await detail.boundingBox();
    const cardBox = await service.boundingBox();
    check(await service.getAttribute("aria-expanded") === "true" && (await service.getAttribute("aria-controls")) === "umfang-service" && detailBox?.width >= cardBox.width*2.7 && detailBox.y >= cardBox.y+cardBox.height-1, `${width}px: Leistungsumfang öffnet sich in voller Breite unter den Karten`);
    await trigger(focus);
    check(await service.getAttribute("aria-expanded") === "false" && await focus.getAttribute("aria-expanded") === "true" && await p.locator(".plan-more:visible").count() === 1 && await p.locator("#umfang-focus").isVisible(), `${width}px: der Wechsel schließt das andere Paket`);
    await trigger(focus);
    check(await p.locator(".plan-more:visible").count() === 0, `${width}px: erneute Aktivierung schließt das Paket`);
    if (width === 390 || width === 1280) {
      await trigger(service);
      await p.locator("#umfang-service .btn").press("Escape");
      check(await p.locator(".plan-more:visible").count() === 0 && await service.evaluate(e => e === document.activeElement), `${width}px: Escape schließt, Fokus kehrt zur Karte zurück`);
      await trigger(service);
      await p.locator(".plans-sec .wrap").screenshot({path:`tests/screenshots/monatsangebote_${width}.png`});
    }
    await ctx.close();
  }
  const fallback = await browser.newContext({viewport:{width:375,height:820},javaScriptEnabled:false});
  const p = await fallback.newPage();
  await p.goto(BASE + "/leistungen.html#monatlich", {waitUntil:"networkidle"});
  await p.locator('#core a.plan-tile').click();
  check(new URL(p.url()).hash === "#umfang-core" && await p.locator(".plan-more:visible").count() === 3 && await p.locator("#umfang-core .btn").isVisible(), "Ohne JavaScript: Karten verlinken auf die vollständigen Angebotsdetails und Anfrage");
  await fallback.close();
}

await browser.close();
console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
