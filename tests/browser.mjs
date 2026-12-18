// Browser-Tests gegen den laufenden Container (Playwright, Chromium; lokal auch WebKit).
// Nutzung: BASE=http://localhost:8080 node tests/browser.mjs   ·   BROWSER=webkit für WebKit
// Screenshots landen in tests/screenshots/ (nicht versioniert).
import { chromium, webkit } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE || "http://localhost:8080";
const PAGES = ["/", "/leistungen.html", "/ueber-mich.html", "/kontakt.html", "/impressum.html", "/datenschutz.html", "/gibt-es-nicht"];
const VIEWPORTS = { mobil: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
mkdirSync("tests/screenshots", { recursive: true });

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log(`  OK     ${m}`); };
const bad = (m) => { fail++; console.log(`  FEHLER ${m}`); };
const check = (cond, m) => (cond ? ok(m) : bad(m));

// Ganzseitige Screenshots: mit Software-Grafik schafft Chromium nur rund 8 000 px Höhe am Stück.
const shot = async (page, path) => {
  const h = await page.evaluate(() => document.documentElement.scrollHeight * devicePixelRatio);
  await page.screenshot({ path, fullPage: h < 8000, caret: "initial" });
};

// Ohne Animation scrollen (die Seite nutzt scroll-behavior: smooth)
const scrollThrough = (page) => page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
    scrollTo({ top: y, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 120));
  }
  scrollTo({ top: 0, behavior: "instant" });
});

// Lokal ohne Playwright-Browser-Download: CHROME_PATH=/pfad/zu/chrome node tests/browser.mjs
const engine = process.env.BROWSER === "webkit" ? webkit : chromium;
// Software-WebGL, damit der Ring auch auf Servern ohne Grafikkarte geprüft wird
const launchOptions = engine === chromium ? { ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } : {};
const browser = await engine.launch(launchOptions);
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
      if (/GL Driver Message/.test(m.text())) return; // Diagnose des Software-Grafiktreibers (SwiftShader), nicht der Seite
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

    const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc, alt: i.getAttribute("alt"), expected: !i.closest("[hidden]") && (i.checkVisibility ? i.checkVisibility() : true), ok: i.complete && i.naturalWidth > 0, w: i.getAttribute("width"), h: i.getAttribute("height") })));
    check(imgs.every((i) => i.alt !== null), `${label} alle Bilder haben alt-Attribut`);
    const broken = imgs.filter((i) => i.expected && !i.ok).map((i) => i.src);
    check(broken.length === 0, `${label} alle sichtbaren Bilder geladen ${broken.join(", ")}`);
    check(imgs.every((i) => i.w && i.h), `${label} alle Bilder mit width/height (kein Layout-Shift)`);

    const h1 = await page.locator("h1").count();
    check(h1 === 1, `${label} genau eine h1 (${h1})`);

    const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv")].filter((e) => getComputedStyle(e).opacity === "0").length);
    check(hidden === 0, `${label} alle Reveal-Elemente nach dem Scrollen sichtbar (${hidden} verborgen)`);

    check(problems.length === 0, `${label} keine Konsolen-/CSP-/Netzwerkfehler${problems.length ? "\n         " + problems.join("\n         ") : ""}`);

    await shot(page, `tests/screenshots/${vpName}${path.replace(/[/.]/g, "_").replace(/^_$/, "_index")}.png`);
    await page.close();
  }

  const page = await ctx.newPage();

  // Tastatur: erster Tab-Stopp ist der Skip-Link und wird sichtbar
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.keyboard.press(engine === webkit ? "Alt+Tab" : "Tab"); // WebKit/Safari: Links per Alt+Tab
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

// Leistungsseite „Die Handschrift“: Inhalte, Bewegung, Bedienung, Rückfälle, Sprungmarken, Kontaktübergabe
{
  console.log("== Leistungsseite");
  const errorsOf = (page) => { const e = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning" && !/GL Driver Message/.test(m.text())) e.push(m.text()); }); return e; };
  const twoFrames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const scrollToEl = (page, selector, ratio = 0, offset = 0) => page.evaluate(([s, ratio, offset]) => {
    const el = document.querySelector(s);
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + el.offsetHeight * ratio + offset, behavior: "instant" });
  }, [selector, ratio, offset]);

  // Inhalte und Wege (Desktop)
  const desk = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "no-preference" });
  let page = await desk.newPage();
  let errs = errorsOf(page);
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check((await page.locator("h1").innerText()).replace(/\s+/g, " ").trim() === "Dein Auftritt. Deine Wirkung.", "Auftakt: Überschrift „Dein Auftritt. Deine Wirkung.“");
  check(await page.locator(".hs-kicker").first().innerText().then((t) => /Webdesign von Beatrice Bräuer/i.test(t)), "Auftakt: Kicker „Webdesign von Beatrice Bräuer“");
  check((await page.locator(".hs-lead").innerText()).trim() === "Ich gestalte Websites, an denen Menschen erkennen, was deine Arbeit besonders macht.", "Auftakt: Leitsatz wörtlich");
  check(await page.locator('.hs-aktionen a[href="#websites"]').innerText() === "Websites entdecken" && await page.locator('.hs-aktionen a[href="kontakt.html#contact-form"]').innerText() === "Projekt besprechen" && await page.locator('.hs-textlink[href="#monatlich"]').isVisible(), "Auftakt: Websites entdecken, Projekt besprechen, Textlink zu Hosting & Betreuung");
  check(await page.locator(".hs-zettel .hs-tinte").first().isVisible(), "Auftakt: der Zettel mit der Handschrift ist sichtbar");
  check((await page.locator("#hs-websites-titel").innerText()).trim() === "Was kann eine Website für dich tun?", "Orientierung: „Was kann eine Website für dich tun?“");
  const names = await page.locator(".hs-kapitelnav strong").allInnerTexts();
  check(names.join("|") === "Kompakt|Präsenz|Dynamik|3D-Erlebnis", "Orientierung: die vier Angebote mit Namen");
  check(await page.locator(".hs-kapitelnav span:not(.alias):not(.hs-kapitelnav__linie)").count() === 4, "Orientierung: jede Wahl mit kurzer Unterscheidung");
  for (const [id, paket] of [["kompakt", "kompakt"], ["praesenz", "praesenz"], ["dynamik", "dynamik"], ["erlebnis-3d", "3d"]]) {
    check(await page.locator(`#${id} h3#angebot-${id}`).count() === 1 && await page.locator(`#${id} a[href="kontakt.html?paket=${paket}#contact-form"]`).count() === 1, `${id}: Überschrift und Anfrageweg (?paket=${paket})`);
    check(await page.locator(`#${id} details.hs-details li`).count() >= 2, `${id}: Leistungsumfang im Aufklapper`);
  }
  check(await page.locator(".hs-studie", { hasText: "Konzeptstudie · Schmuckatelier" }).count() >= 2, "Beispiele sind als „Konzeptstudie · Schmuckatelier“ gekennzeichnet");
  check(await page.locator(".hs-wahl q").count() === 4 && await page.getByRole("heading", { name: "Bei allen vier dabei" }).count() === 1 && await page.getByRole("heading", { name: "Separat kalkuliert" }).count() === 1, "Entscheidungshilfe: vier Zitate, „Bei allen vier dabei“ und „Separat kalkuliert“");
  check((await page.locator("#hs-nachstart-titel").innerText()).trim() === "Wenn sich bei dir etwas ändert, soll deine Website mitkommen.", "Überleitung zu Hosting & Betreuung");
  check((await page.locator("#hs-finale-titel").innerText()).trim() === "Woran erkennt man deine Arbeit?" && await page.locator('#projektstart a[href="kontakt.html#contact-form"]').innerText() === "Projekt besprechen" && await page.locator(".hs-finale__name").innerText() === "Beatrice Bräuer", "Schlussbild: Frage, Projekt besprechen, Beatrice Bräuer");
  check(await page.locator('.hs-finale__marke img[src="assets/img/logo-header-380.webp"]').count() === 1, "Schlussbild: das originale B-Monogramm mit Stern");

  // Auftakt: aus dem Zettel wird beim Scrollen die erste Website
  check(await page.evaluate(() => document.documentElement.classList.contains("hs-bewegt")), "Bewegte Fassung aktiv");
  const heroAt = async (f) => { await page.evaluate((f) => { const h = document.querySelector(".hs-auftakt"); scrollTo({ top: (h.offsetHeight - innerHeight) * f, behavior: "instant" }); }, f); await page.waitForTimeout(250); return page.locator(".hs-papier").evaluate((e) => ({ falte: parseFloat(e.style.getPropertyValue("--falte")), site: parseFloat(e.style.getPropertyValue("--site-sicht")) })); };
  const h0 = await heroAt(0), h5 = await heroAt(.55), h9 = await heroAt(.97);
  check(h0.falte < -14 && h5.falte > h0.falte && h9.falte > -1, `Auftakt: der Zettel entfaltet sich mit dem Scrollen (${h0.falte} → ${h5.falte} → ${h9.falte})`);
  check(h0.site < .05 && h9.site > .9, `Auftakt: die erste Website erscheint im Papier (${h9.site})`);
  const h3 = await heroAt(.4);
  check(h3.falte > h0.falte && h3.falte < h9.falte, "Auftakt: Rückwärtsscrollen faltet den Zettel wieder");

  // Kapitelnavigation folgt in beide Richtungen
  for (const id of ["kompakt", "praesenz", "dynamik", "erlebnis-3d", "dynamik", "praesenz", "kompakt"]) {
    await scrollToEl(page, "#" + id, .5, -450);
    const current = await page.waitForFunction((id) => document.querySelector(".hs-kapitelnav [aria-current=location]")?.hash === "#" + id && document.querySelector(".hs-dock").classList.contains("is-angedockt"), id, { timeout: 3000 }).then(() => true, () => false);
    check(current, "Kapitelnavigation angedockt und synchron: " + id);
  }
  await scrollToEl(page, "#entscheidung");
  check(await page.waitForFunction(() => !document.querySelector(".hs-dock").classList.contains("is-angedockt"), null, { timeout: 3000 }).then(() => true, () => false), "Kapitelnavigation löst sich nach den Angeboten");

  // Kompakt: Desktop/Mobil und mitlaufende Beispielseite
  await scrollToEl(page, "#kompakt", .15); await page.waitForTimeout(250);
  const weg1 = await page.locator(".sa--onepager").evaluate((e) => parseFloat(e.style.getPropertyValue("--onepager-weg")) || 0);
  await scrollToEl(page, "#kompakt", .55); await page.waitForTimeout(200);
  const weg2 = await page.locator(".sa--onepager").evaluate((e) => parseFloat(e.style.getPropertyValue("--onepager-weg")) || 0);
  check(weg2 > weg1 + 50, `Kompakt: die Beispielseite scrollt mit der Hauptseite (${weg1} → ${weg2}px)`);
  await page.getByRole("button", { name: "Mobil", exact: true }).click();
  await page.waitForTimeout(400);
  const mobilW = await page.locator(".hs-fenster__flaeche").evaluate((e) => e.getBoundingClientRect().width);
  check(await page.locator(".hs-fenster").getAttribute("data-format") === "mobil" && mobilW <= 392 && await page.locator(".sa--onepager .sa-menue").isVisible(), `Kompakt: Mobil-Ansicht bricht echt um (${Math.round(mobilW)}px, Menüsymbol)`);
  await page.getByRole("button", { name: "Desktop", exact: true }).click();
  await page.waitForTimeout(400);
  check(await page.locator(".sa--onepager .sa-nav").isVisible(), "Kompakt: zurück zur Desktop-Ansicht");
  await page.locator('.sa-nav a[href="#sa-kontakt"]').click(); await page.waitForTimeout(900);
  check(await page.locator("#sa-kontakt").evaluate((e) => { const r = e.getBoundingClientRect(), f = document.querySelector(".hs-fenster__flaeche").getBoundingClientRect(); return r.top < f.bottom && r.bottom > f.top; }), "Kompakt: die Navigation der Beispielseite führt zum Abschnitt");
  await page.locator("#sa-kontakt .sa-knopf").click();
  check(await page.locator("#sa-hinweis-kompakt").isVisible() && /verschickt nichts/.test(await page.locator("#sa-hinweis-kompakt").innerText()), "Kompakt: „Termin anfragen“ zeigt nur einen Vorschau-Hinweis");

  // Präsenz: Musterbuch mit Reitern, auch per Tastatur
  await scrollToEl(page, ".hs-buch", 0, -120);
  const tab = (name) => page.getByRole("tab", { name });
  await tab("Kollektion").focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(950);
  check(await tab("Werkstatt").getAttribute("aria-selected") === "true" && await page.locator("#sa-werkstatt").isVisible() && await page.locator("#sa-kollektion").isHidden() && await page.evaluate(() => document.activeElement?.id === "reiter-werkstatt"), "Präsenz: Pfeiltaste blättert zur Werkstatt");
  await page.keyboard.press("End"); await page.waitForTimeout(950);
  check(await page.locator("#sa-anfertigung").isVisible() && await tab("Anfertigung").getAttribute("tabindex") === "0" && await tab("Kollektion").getAttribute("tabindex") === "-1", "Präsenz: Ende springt zur Anfertigung, Fokus wandert mit");
  await page.keyboard.press("Home"); await page.waitForTimeout(950);
  check(await page.locator("#sa-kollektion").isVisible() && await page.locator("#sa-anfertigung").isHidden(), "Präsenz: Pos1 blättert zurück zur Kollektion");
  await tab("Anfertigung").click(); await page.waitForTimeout(950);
  check(await page.locator("#sa-anfertigung .sa-zettel use").count() === 1, "Präsenz: Anfertigung zeigt die Vorlage in derselben Handschrift");

  // Dynamik: mit und ohne Bewegung
  await scrollToEl(page, "#dynamik", 0, 200);
  check(await page.locator(".hs-modus").isVisible(), "Dynamik: Umschalter „Mit Bewegung / Ohne Bewegung“");
  await page.getByRole("button", { name: "Ohne Bewegung" }).click();
  await page.waitForTimeout(300);
  check(await page.locator(".hs-raum").evaluate((e) => e.classList.contains("is-still")) && await page.locator(".hs-dynamik .hs-still").isVisible() && await page.locator(".hs-schritte").isHidden(), "Dynamik: „Ohne Bewegung“ zeigt das ruhige Bild");
  await page.getByRole("button", { name: "Mit Bewegung" }).click();
  await page.waitForTimeout(300);
  check(await page.locator(".hs-schritte").isVisible() && await page.locator(".hs-wiederholen").count() === 1, "Dynamik: zurück zur Bewegung, Ablauf wiederholbar");

  // 3D-Erlebnis: Ring, Ansichten, Material, Tastatur, eigenes Zeichen
  await scrollToEl(page, "#erlebnis-3d", 0, 300);
  const stageState = await page.waitForFunction(() => document.querySelector(".hs-raum").dataset.buehne, null, { timeout: 30000 }).then((h) => h.jsonValue(), () => "");
  check(stageState === "bereit", `3D: der Ring ist geladen (${stageState || "nicht geladen"})`);
  check(requests.some((u) => u.includes("/assets/js/handschrift-ring.js")), "3D: das Modell wird erst bei Bedarf nachgeladen");
  if (stageState === "bereit") {
    await scrollToEl(page, "#erlebnis-3d", .3);
    await page.waitForTimeout(500);
    check(await page.locator(".hs-tipp").isVisible() && (await page.locator(".hs-tipp").innerText()) === "Dreh den Ring um.", "3D: Hinweis „Dreh den Ring um.“");
    // Der Status wird im nächsten Bild gesetzt; mit Software-WebGL (CI) kann das dauern.
    const statusIs = (re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector(".hs-status").textContent), re.source, { timeout: 5000 }).then(() => true, () => false);
    await page.getByRole("button", { name: "Innenseite ansehen" }).click();
    check(await statusIs(/Innenseite/), "3D: „Innenseite ansehen“ dreht zur Gravur und meldet es");
    for (const v of ["Vorne", "Seite", "Zurücksetzen"]) await page.locator(".hs-steuerung").getByRole("button", { name: v, exact: true }).click();
    check(await statusIs(/zurückgesetzt/), "3D: Vorne, Seite, Zurücksetzen bedienbar");
    await page.getByRole("radio", { name: "Kupfer" }).focus();
    await page.keyboard.press("ArrowRight");
    check(await page.getByRole("radio", { name: "Gelbgold" }).isChecked() && await page.locator(".hs-raum").getAttribute("data-material") === "gelbgold", "3D: Material per Pfeiltaste (Gelbgold)");
    await page.keyboard.press("ArrowRight");
    check(await page.locator(".hs-raum").getAttribute("data-material") === "silber", "3D: Silber");
    const regler = page.locator(".hs-regler input");
    const before = await regler.inputValue();
    await regler.focus(); for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    check(await regler.inputValue() !== before, "3D: Drehen per Tastatur über den Regler");
    // Eigenes Zeichen
    const storageBefore = await page.evaluate(() => localStorage.length + sessionStorage.length);
    const urlBefore = page.url();
    const reqBefore = requests.length;
    await page.getByRole("button", { name: "Eigene Linie zeichnen" }).click();
    const dlg = page.locator("#hs-zeichnen");
    check(await dlg.evaluate((d) => d.open) && /Bitte keine Unterschrift/.test(await dlg.innerText()), "Zeichnen: Fenster öffnet mit dem Hinweis „Bitte keine Unterschrift“");
    check(await dlg.getByRole("button", { name: "Auf den Ring übertragen" }).isDisabled(), "Zeichnen: Übertragen erst nach einem Strich");
    const box = await dlg.locator("canvas").boundingBox();
    const heart = [[.5, .85], [.3, .55], [.32, .25], [.45, .25], [.5, .4], [.55, .25], [.68, .25], [.7, .55], [.5, .85]];
    await page.mouse.move(box.x + box.width * heart[0][0], box.y + box.height * heart[0][1]); await page.mouse.down();
    for (const [x, y] of heart.slice(1)) await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 6 });
    await page.mouse.up();
    await page.mouse.move(box.x + box.width * .8, box.y + box.height * .4); await page.mouse.down(); await page.mouse.move(box.x + box.width * .9, box.y + box.height * .45, { steps: 4 }); await page.mouse.up();
    await dlg.getByRole("button", { name: "Rückgängig" }).click();
    check(await dlg.getByRole("button", { name: "Auf den Ring übertragen" }).isEnabled(), "Zeichnen: Strich gezeichnet, Rückgängig entfernt nur den letzten");
    await dlg.getByRole("button", { name: "Auf den Ring übertragen" }).click();
    await page.waitForTimeout(300);
    check(!await dlg.evaluate((d) => d.open) && await page.locator(".hs-raum").getAttribute("data-gravur") === "eigen" && await page.locator(".hs-original").isVisible(), "Zeichnen: das Zeichen steht auf der Innenseite, „Original wiederherstellen“ erscheint");
    check(await page.evaluate(() => document.activeElement?.classList.contains("hs-original")), "Zeichnen: Fokus landet auf „Original wiederherstellen“");
    check(requests.length === reqBefore && page.url() === urlBefore && await page.evaluate(() => localStorage.length + sessionStorage.length) === storageBefore, "Zeichnen: keine Anfrage, keine URL, kein Browser-Speicher");
    await page.locator(".hs-original").click();
    check(await page.locator(".hs-raum").getAttribute("data-gravur") === "original" && await page.locator(".hs-original").isHidden(), "Zeichnen: Original wiederhergestellt");
    await page.getByRole("button", { name: "Eigene Linie zeichnen" }).click();
    await dlg.getByRole("button", { name: "Kleines Herz" }).click();
    check(await dlg.getByRole("button", { name: "Auf den Ring übertragen" }).isEnabled(), "Zeichnen: Vorlage „Kleines Herz“");
    await dlg.getByRole("button", { name: "Neu beginnen" }).click();
    check(await dlg.getByRole("button", { name: "Auf den Ring übertragen" }).isDisabled(), "Zeichnen: Neu beginnen leert die Fläche");
    await dlg.getByRole("button", { name: "Stern" }).click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    check(!await dlg.evaluate((d) => d.open) && await page.locator(".hs-raum").getAttribute("data-gravur") === "original" && await page.evaluate(() => document.activeElement?.classList.contains("hs-zeichnen-oeffnen")), "Zeichnen: Escape bricht ab, nichts übertragen, Fokus zurück");
  }

  // Pause: alle Effekte stehen, die Stelle bleibt
  await scrollToEl(page, "#praesenz", 0, -200);
  await page.waitForTimeout(300);
  const pause = page.locator(".hs-pause");
  check(await pause.isVisible(), "Pause-Schalter sichtbar");
  const anchorBefore = await page.locator("#praesenz").evaluate((e) => e.getBoundingClientRect().top);
  await pause.click(); await page.waitForTimeout(300);
  const anchorAfter = await page.locator("#praesenz").evaluate((e) => e.getBoundingClientRect().top);
  check(await pause.getAttribute("aria-pressed") === "true" && !await page.evaluate(() => document.documentElement.classList.contains("hs-bewegt")) && /fortsetzen/.test(await pause.innerText()), "Pause hält alle Bewegungen an");
  check(Math.abs(anchorAfter - anchorBefore) < 60, `Pause behält die Lesestelle (${Math.round(anchorBefore)} → ${Math.round(anchorAfter)}px)`);
  check(await page.locator(".hs-raum").evaluate((e) => e.classList.contains("is-still")), "Pause: Dynamik zeigt das ruhige Bild");
  await pause.click(); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.documentElement.classList.contains("hs-bewegt")), "Bewegung lässt sich fortsetzen");
  check(!requests.some((u) => /atelier-model\.js|\/img\/kosmos\/|\/img\/atelier\//.test(u)), "Keine alten Modelle oder Bilder geladen");
  check(errs.length === 0, `Leistungsseite ohne Konsolenfehler ${errs.join(" | ")}`);
  await page.close();

  // Alte und neue Sprungmarken
  page = await desk.newPage();
  for (const [hash, selector] of [["websites", "#websites"], ["kompakt", "#kompakt"], ["praesenz", "#praesenz"], ["dynamik", "#dynamik"], ["erlebnis-3d", "#erlebnis-3d"], ["dynamik-demo", "#dynamik"], ["immersive-3d", "#erlebnis-3d"], ["kapitel-3d", "#erlebnis-3d"], ["kapitel-kompakt", "#kompakt"], ["offer-preview", "#pakete"], ["betreuung", "#monatlich"], ["faq", "#faq"]]) {
    await page.goto(BASE + "/leistungen.html#" + hash, { waitUntil: "networkidle" });
    const inView = await page.waitForFunction((target) => {
      const r = document.querySelector(target).getBoundingClientRect();
      return r.bottom > 72 && r.top < innerHeight;
    }, selector, { timeout: 3000 }).then(() => true, () => false);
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
  await page.goBack({ waitUntil: "networkidle" }); await page.waitForTimeout(500);
  check(await page.locator("#umfang-focus").isVisible(), "Zurück im Verlauf: vorherige Sprungmarke wieder offen");

  // Kontaktübergabe (ohne echte Nachricht)
  await page.goto(BASE + "/leistungen.html#monatlich", { waitUntil: "networkidle" });
  await page.click('#service button.plan-tile');
  await page.click('#umfang-service a.btn');
  await page.waitForURL(/kontakt\.html\?paket=service/);
  check((await page.inputValue("#message")).startsWith("Ich interessiere mich für das Monatsangebot Service."), "„Service anfragen“ belegt das Kontaktformular vor");
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  const cta3d = page.locator('#erlebnis-3d a[href="kontakt.html?paket=3d#contact-form"]');
  await cta3d.scrollIntoViewIfNeeded(); await page.waitForTimeout(800); // Ring lädt nach, Bedienung erscheint
  await cta3d.click();
  await page.waitForURL(/kontakt\.html\?paket=3d/);
  check((await page.inputValue("#message")).length > 10, "„3D-Erlebnis anfragen“ belegt das Kontaktformular vor");
  for (const [p, want] of [["kompakt", "Kompakt"], ["praesenz", "das Website-Angebot Präsenz"], ["dynamik", "Dynamik"], ["3d", "3D"], ["core", "Core"], ["service", "Service"], ["focus", "Focus"], ["selbst", "die eigene Bereitstellung"], ["auftritt", "das Monatsangebot Service"], ["constructor", null]]) {
    await page.goto(BASE + `/kontakt.html?paket=${p}`, { waitUntil: "networkidle" });
    const v = await page.inputValue("#message");
    check(want ? v.includes(want) : v === "", `Kontakt ?paket=${p}: ${want ? "vorbelegt" : "ignoriert"}`);
  }
  await page.close();
  await desk.close();

  // Reduzierte Bewegung: ruhige Fassung, Ring trotzdem bedienbar
  const calm = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "reduce" });
  page = await calm.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check(!await page.evaluate(() => document.documentElement.classList.contains("hs-bewegt")) && await page.locator(".hs-pause").isHidden(), "Reduzierte Bewegung: keine bewegte Fassung, kein Pause-Schalter nötig");
  check(await page.locator(".hs-papier").evaluate((e) => e.style.getPropertyValue("--falte") === ""), "Reduzierte Bewegung: der Zettel bleibt ruhig");
  await scrollToEl(page, "#dynamik");
  check(await page.locator(".hs-dynamik .hs-still").isVisible() && await page.locator(".hs-modus").isHidden(), "Reduzierte Bewegung: Dynamik als ruhiges Bild");
  await scrollToEl(page, "#erlebnis-3d");
  const calmStage = await page.waitForFunction(() => document.querySelector(".hs-raum").dataset.buehne, null, { timeout: 30000 }).then((h) => h.jsonValue(), () => "");
  check(calmStage === "bereit" ? await page.getByRole("button", { name: "Innenseite ansehen" }).isVisible() : await page.locator(".hs-ansichten").isVisible(), "Reduzierte Bewegung: der Ring (oder die Galerie) bleibt erreichbar");
  check(errs.length === 0, `Reduzierte Bewegung ohne Konsolenfehler ${errs.join(" | ")}`);
  await calm.close();

  // Ohne WebGL: Galerie statt Ring
  const noGl = await engine.launch(engine === chromium ? { ...launchOptions, args: ["--disable-webgl", "--disable-3d-apis"] } : launchOptions);
  const ngCtx = await noGl.newContext({ viewport: VIEWPORTS.desktop });
  page = await ngCtx.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html#erlebnis-3d", { waitUntil: "networkidle" });
  const ngState = await page.waitForFunction(() => document.querySelector(".hs-raum").dataset.buehne, null, { timeout: 20000 }).then((h) => h.jsonValue(), () => "");
  if (engine === chromium) {
    check(ngState === "ohne-webgl" && await page.locator(".hs-ansichten img").count() === 4 && await page.locator(".hs-ansichten").isVisible() && await page.locator(".hs-steuerung").isHidden(), "Ohne WebGL: vier Ansichten des Rings statt 3D, keine toten Bedienelemente");
    const ngImgs = await page.locator(".hs-ansichten img").evaluateAll((imgs) => Promise.all(imgs.map((i) => { i.scrollIntoView(); return i.decode().then(() => i.naturalWidth > 0, () => false); })));
    check(ngImgs.every(Boolean), "Ohne WebGL: Ansichten geladen");
    await scrollToEl(page, "#dynamik");
    check(await page.locator(".hs-dynamik .hs-still").isVisible(), "Ohne WebGL: Dynamik als ruhiges Bild");
  }
  check(errs.length === 0, `Ohne WebGL ohne Konsolenfehler ${errs.join(" | ")}`);
  await noGl.close();

  // Ohne JavaScript: alles lesbar, keine toten Bedienelemente
  const noJs = await browser.newContext({ viewport: VIEWPORTS.desktop, javaScriptEnabled: false });
  page = await noJs.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check(await page.locator("#sa-kollektion").isVisible() && await page.locator("#sa-werkstatt").isVisible() && await page.locator("#sa-anfertigung").isVisible() && await page.locator(".hs-reiter").isHidden(), "Ohne JavaScript: alle drei Seiten des Musterbuchs untereinander");
  check(await page.locator(".hs-ansichten").isVisible() && await page.locator(".hs-steuerung").isHidden() && await page.locator(".hs-umschalter").isHidden() && await page.locator(".hs-modus").isHidden(), "Ohne JavaScript: Galerie statt 3D, keine toten Schalter");
  check(await page.locator(".hs-dynamik .hs-still").isVisible() && await page.locator(".hs-schritte li").count() === 3, "Ohne JavaScript: Dynamik-Schritte und ruhiges Bild");
  check(await page.locator(".plan-more:visible").count() === 3, "Ohne JavaScript: alle Monatsangebote vollständig");
  await noJs.close();

  // Mobil mit Touch
  const mob = await browser.newContext({ viewport: VIEWPORTS.mobil, hasTouch: true, isMobile: engine === chromium, deviceScaleFactor: 2 });
  page = await mob.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html#websites", { waitUntil: "networkidle" });
  for (const key of ["kompakt", "praesenz", "dynamik", "erlebnis-3d"]) {
    await page.goto(BASE + "/leistungen.html#websites", { waitUntil: "networkidle" });
    const link = page.locator(`.hs-kapitelnav a[href="#${key}"]`);
    await link.tap();
    await page.waitForURL(new RegExp(`#${key}$`));
    await page.waitForTimeout(600);
    // Beim 3D-Erlebnis stehen auf dem Handy zuerst Ring und Bedienung, der Text folgt darunter.
    const h = await page.locator(key === "erlebnis-3d" ? ".hs-innen" : `#angebot-${key}`).boundingBox();
    check(h && h.y > 40 && h.y < 844, `Mobil: ${key} per Tap erreichbar (${Math.round(h?.y)}px)`);
  }
  check(await page.locator(".hs-buehne").evaluate((e) => getComputedStyle(e).touchAction).then((t) => /pan-y/.test(t)), "Mobil: senkrechtes Wischen über dem Ring scrollt die Seite");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(900);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 0, `Mobil: alle Details offen ohne horizontalen Overflow (${ov}px)`);
  check(errs.length === 0, `Mobil ohne Konsolenfehler ${errs.join(" | ")}`);
  await shot(page, "tests/screenshots/mobil_leistungen_alles_offen.png"); // erst danach: WebKit meldet Playwrights Screenshot-Stil als CSP-Verstoß
  await mob.close();

  // Sehr schmal und quer
  for (const viewport of [{ width: 320, height: 700 }, { width: 844, height: 390 }]) {
    const ctx = await browser.newContext({ viewport, hasTouch: true });
    const p = await ctx.newPage();
    const e = errorsOf(p);
    await p.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
    await scrollThrough(p);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(o <= 0 && e.length === 0, `${viewport.width}×${viewport.height}: kein Overflow, keine Fehler (${o}px) ${e.join(" | ")}`);
    await ctx.close();
  }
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
