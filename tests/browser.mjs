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

    const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc, alt: i.getAttribute("alt"), ok: i.complete && i.naturalWidth > 0, w: i.getAttribute("width"), h: i.getAttribute("height") })));
    check(imgs.every((i) => i.alt !== null), `${label} alle Bilder haben alt-Attribut`);
    const broken = imgs.filter((i) => !i.ok).map((i) => i.src);
    check(broken.length === 0, `${label} alle Bilder geladen ${broken.join(", ")}`);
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

// Leistungsseite: Angebotswahl, Details, Dynamik-Demo, 3D-Demo (Maus, Touch, Tastatur, ohne WebGL), alte Sprungmarken, Kontaktübergabe
{
  console.log("== Leistungsseite");
  const az = (page) => page.getAttribute("#d3-stage", "data-az").then(Number);
  // Wartet, bis die Kamera einen Winkel erreicht hat (langsame CI-Rechner rendern mit wenigen Bildern pro Sekunde)
  const azIs = (page, v) => page.waitForFunction((v) => document.querySelector("#d3-stage").dataset.az === String(v), v, { timeout: 8000 }).then(() => true, () => false);
  const errorsOf = (page) => { const e = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error") e.push(m.text()); }); return e; };

  // Desktop: Angebote, Details, Dynamik, 3D mit Maus und Tastatur
  const desk = await browser.newContext({ viewport: VIEWPORTS.desktop });
  let page = await desk.newPage();
  let errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check(await page.getAttribute("#offer-preview", "data-current") === "praesenz", "Präsenz ist als Standard vorausgewählt");
  for (const [key, name] of [["kompakt", "Kompakt"], ["dynamik", "Dynamik"], ["erlebnis-3d", "3D-Erlebnis"], ["praesenz", "Präsenz"]]) {
    await page.click(`.offer-pick[data-offer="${key}"]`);
    const state = await page.evaluate(() => ({ cur: document.querySelector("#offer-preview").dataset.current, pressed: [...document.querySelectorAll(".offer-pick[aria-pressed=true]")].map((b) => b.dataset.offer), cap: document.querySelector(".pv-cap").textContent }));
    check(state.cur === key && state.pressed.join() === key && state.cap.includes(name), `Angebot ${name}: Vorschau und Auswahl wechseln`);
  }
  const layers = page.locator(".spatial-explode");
  await layers.click();
  check(await layers.getAttribute("aria-pressed") === "true" && await page.locator("#offer-preview.is-exploded[data-current=praesenz]").count() === 1,
    "Ebenen öffnen, ohne das gewählte Angebot zu ändern");
  await page.keyboard.press("Escape");
  check(await layers.getAttribute("aria-pressed") === "false" && await page.locator("#offer-preview.is-exploded").count() === 0 &&
    await layers.evaluate((b) => document.activeElement === b), "Escape schließt die Ebenen und gibt den Fokus zurück");
  await layers.click();
  await page.locator('.offer-pick[data-offer="dynamik"]').click();
  check(await layers.getAttribute("aria-pressed") === "false" && await page.locator("#offer-preview.is-exploded").count() === 0,
    "Angebotswechsel schließt die Ebenen wieder");
  check(await page.locator(".ribbon-segment").first().evaluate((e) => getComputedStyle(e).animationName !== "none"),
    "Dynamik: die räumliche Vorschau animiert sich ohne reduzierte Bewegung");
  await page.focus('.offer-pick[data-offer="kompakt"]');
  await page.keyboard.press("Enter");
  check(await page.getAttribute("#offer-preview", "data-current") === "kompakt", "Angebot per Tastatur (Enter) wählbar");
  const det = page.locator("#dynamik .o-more > summary");
  await det.focus(); await page.keyboard.press("Enter");
  check(await page.locator("#dynamik .o-more").evaluate((d) => d.open), "Details eines Angebots per Tastatur aufklappbar");

  // Dynamik-Demo: Umschalten (auch per Tastatur) und Schritte
  check(await page.locator(".dyn-static").isVisible() && !(await page.locator(".dyn-live").isVisible()), "Dynamik-Demo startet mit der ruhigen Präsenz-Fassung");
  await page.click('label[for="dyn-b"]');
  await page.waitForTimeout(300);
  check(await page.locator(".dyn-live").isVisible() && !(await page.locator(".dyn-static").isVisible()), "Umschalten auf Dynamik zeigt die bedienbare Sequenz");
  await page.click('.dyn-steps button[data-step="2"]');
  check(await page.getAttribute(".dyn-live", "data-step") === "2" && await page.getAttribute('.dyn-steps button[data-step="2"]', "aria-pressed") === "true", "Sequenz: Schritt per Klick wählbar");
  await page.focus("#dyn-b"); await page.keyboard.press("ArrowLeft");
  check(await page.locator(".dyn-static").isVisible(), "Umschalter per Tastatur (Pfeiltasten) bedienbar");

  // 3D: erst auf Klick laden
  check(await page.locator("#d3-stage canvas").count() === 0 && await page.locator(".d3-poster").isVisible(), "3D lädt nicht automatisch, Standbild sichtbar");
  const jsBefore = await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes("demo3d.js")));
  check(!jsBefore, "3D-Skript wird vor dem Klick nicht geladen");
  await page.click(".d3-start");
  await page.waitForSelector("#d3-stage.is-live", { timeout: 15000 });
  check(await page.locator("#d3-stage canvas").count() === 1, "3D-Szene (WebGL) nach Klick geladen");
  check(await az(page) === 0, "3D startet in der Grundansicht");
  await page.focus("#d3-stage canvas");
  await page.keyboard.press("ArrowRight");
  check(await azIs(page, 20), `Tastatur: Pfeil rechts dreht (${await az(page)}°)`);
  const z0 = Number(await page.getAttribute("#d3-stage", "data-zoom"));
  await page.keyboard.press("+");
  const zoomed = await page.waitForFunction((z) => Number(document.querySelector("#d3-stage").dataset.zoom) < z - 0.1, z0, { timeout: 8000 }).then(() => true, () => false);
  check(zoomed, "Tastatur: Plus zoomt heran");
  await page.keyboard.press("0");
  check(await azIs(page, 0), "Tastatur: 0 setzt zurück");
  await page.click('.d3-controls [data-act="right"]');
  check(await azIs(page, 45), `Button „Rechts drehen“ (${await az(page)}°)`);
  await page.click('.d3-controls [data-act="reset"]');
  check(await azIs(page, 0), "Button „Zurücksetzen“");
  const box = await page.locator("#d3-stage canvas").boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(1500);
  check(await az(page) !== 0, `Maus: Ziehen dreht die Leuchte (${await az(page)}°)`);
  check(!(await page.locator('.d3-spot[data-spot="dimmer"]').evaluate((e) => e.classList.contains("on"))) || (await az(page)) > 90, "Dimmer ist von vorn verdeckt");
  await page.click('.d3-details button[data-spot="dimmer"]'); await page.waitForTimeout(2200);
  check(await page.locator('.d3-spot[data-spot="dimmer"]').evaluate((e) => e.classList.contains("on")), "Detail „Dimmer“ dreht die Leuchte zur Rückseite");
  check((await page.textContent(".d3-status")).includes("Dimmer"), "Detailbeschreibung wird angesagt (Live-Region)");
  check(errs.length === 0, `Leistungsseite ohne Konsolenfehler ${errs.join(" | ")}`);
  await page.close();

  // Alte Sprungmarken
  page = await desk.newPage();
  await page.goto(BASE + "/leistungen.html#auftritt", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  const top = await page.locator("#service").evaluate((e) => e.getBoundingClientRect().top);
  check(top >= -10 && top < 400, `alte Sprungmarke #auftritt landet bei Service (${Math.round(top)}px)`);
  await page.goto(BASE + "/leistungen.html#umfang-wirkung", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
  check(await page.locator("#umfang-focus").evaluate((d) => d.open), "alte Sprungmarke #umfang-wirkung öffnet den Umfang von Focus");
  await page.goto(BASE + "/leistungen.html#umfang-core", { waitUntil: "networkidle" });
  check(await page.locator("#umfang-core").evaluate((d) => d.open), "Sprungmarke #umfang-core öffnet den Umfang");

  // Kontaktübergabe (ohne echte Nachricht)
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await scrollThrough(page);
  await page.click('#service a.btn');
  await page.waitForURL(/kontakt\.html\?paket=service/);
  check((await page.inputValue("#message")).startsWith("Ich interessiere mich für das Monatsangebot Service."), "„Service anfragen“ belegt das Kontaktformular vor");
  for (const [p, want] of [["praesenz", "das Website-Angebot Präsenz"], ["selbst", "die eigene Bereitstellung"], ["auftritt", "das Monatsangebot Service"], ["constructor", null]]) {
    await page.goto(BASE + `/kontakt.html?paket=${p}`, { waitUntil: "networkidle" });
    const v = await page.inputValue("#message");
    check(want ? v.includes(want) : v === "", `Kontakt ?paket=${p}: ${want ? "vorbelegt" : "ignoriert"}`);
  }
  await page.close();
  await desk.close();

  // Mobil mit Touch: Angebote ohne Wischen erreichbar, 3D dreht waagerecht, senkrecht scrollt die Seite
  const mob = await browser.newContext({ viewport: VIEWPORTS.mobil, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  page = await mob.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  for (const key of ["kompakt", "praesenz", "dynamik", "erlebnis-3d"]) {
    const btn = page.locator(`.offer-pick[data-offer="${key}"]`);
    await btn.scrollIntoViewIfNeeded(); await btn.tap();
    check(await page.getAttribute("#offer-preview", "data-current") === key, `Mobil: Angebot ${key} per Tippen erreichbar`);
  }
  await page.locator(".d3-start").scrollIntoViewIfNeeded();
  await page.locator(".d3-start").tap();
  await page.waitForSelector("#d3-stage.is-live", { timeout: 15000 });
  const cdp = await mob.newCDPSession(page);
  const cb = await page.locator("#d3-stage canvas").boundingBox();
  const touch = async (pts) => { for (const [type, x, y] of pts) await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); };
  const cx = cb.x + cb.width / 2, cy = cb.y + cb.height / 2;
  await touch([["touchStart", cx - 80, cy], ...Array.from({ length: 8 }, (_, i) => ["touchMove", cx - 80 + (i + 1) * 20, cy]), ["touchEnd"]]);
  await page.waitForTimeout(1500);
  check(await az(page) !== 0, `Touch: waagerecht wischen dreht (${await az(page)}°)`);
  const azBefore = await az(page), y0 = await page.evaluate(() => scrollY);
  // Senkrecht wischen mit echten Touch-Ereignissen (wie ein Finger)
  await touch([["touchStart", cx, cy], ...Array.from({ length: 12 }, (_, i) => ["touchMove", cx + (i % 2), cy - (i + 1) * 22]), ["touchEnd"]]);
  await page.waitForTimeout(800);
  const y1 = await page.evaluate(() => scrollY);
  check(y1 - y0 > 100, `Touch: senkrecht wischen über der Szene scrollt die Seite (${Math.round(y1 - y0)}px)`);
  check(Math.abs((await az(page)) - azBefore) <= 3, "Touch: senkrechtes Wischen dreht die Szene nicht");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(900);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 0, `Mobil: alle Details offen ohne horizontalen Overflow (${ov}px)`);
  await page.screenshot({ path: "tests/screenshots/mobil_leistungen_alles_offen.png", fullPage: true });
  check(errs.length === 0, `Mobil ohne Konsolenfehler ${errs.join(" | ")}`);
  await mob.close();

  // Software-GPU: Das dekorative Hero-Motiv bleibt ein Standbild, die 3D-Demo bleibt testbar.
  const software = await browser.newContext({ viewport: VIEWPORTS.mobil });
  await software.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, options, ...args) {
      if (type !== "webgl" || !options?.failIfMajorPerformanceCaveat) return orig.call(this, type, options, ...args);
      return {
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 0x9246 }),
        getParameter: () => { window.heroSoftwareRendererChecked = true; return "ANGLE (SwiftShader)"; },
      };
    };
  });
  page = await software.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.heroSoftwareRendererChecked === true);
  check(await page.locator(".brand-fallback").isVisible() && await page.locator("#brand-sculpture canvas").count() === 0 &&
    await page.locator("#brand-sculpture.is-rendered").count() === 0, "Software-GPU: dekoratives Standbild statt laufender WebGL-Szene");
  await page.locator(".d3-start").click();
  await page.waitForSelector("#d3-stage.is-live");
  check(await page.locator("#d3-stage canvas").count() === 1 && errs.length === 0, "Software-GPU: die ausdrücklich gestartete 3D-Demo bleibt funktionsfähig");
  await software.close();

  // Ohne WebGL: aussagekräftiges Standbild, Seite bleibt bedienbar
  const nogl = await browser.newContext({ viewport: VIEWPORTS.desktop });
  await nogl.addInitScript(() => { const orig = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : orig.call(this, t, ...a); }; });
  page = await nogl.newPage();
  errs = errorsOf(page);
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await page.click(".d3-start"); await page.waitForTimeout(1500);
  check(await page.locator(".d3-poster").isVisible() && await page.locator("#d3-stage canvas").count() === 0, "ohne WebGL: Standbild bleibt sichtbar");
  check((await page.textContent(".d3-status")).includes("nicht verfügbar") && await page.locator(".d3-start").isDisabled(), "ohne WebGL: klarer Hinweis statt leerer Fläche");
  check((await page.locator(".d3-poster").getAttribute("alt")).includes("Dimmer") && await page.locator(".d3-details li").count() === 3, "ohne WebGL: Standbild und Detailliste tragen dieselbe Information");
  await page.click(".faq-list summary");
  check(await page.locator(".faq-list details").first().evaluate((d) => d.open), "ohne WebGL: Rest der Seite bleibt bedienbar");
  check(errs.length === 0, `ohne WebGL keine Skriptfehler ${errs.join(" | ")}`);
  await nogl.close();

  // Reduzierte Bewegung: Kamera springt ohne Animation, Zeitbudget ohne Wachstumsanimation
  const rm = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "reduce" });
  page = await rm.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  await page.click(".d3-start"); await page.waitForSelector("#d3-stage.is-live");
  await page.click('.d3-controls [data-act="right"]'); await page.waitForTimeout(120);
  check(await az(page) === 45, "reduzierte Bewegung: Drehung ohne Animation");
  check(await page.locator(".budget-fill").first().evaluate((e) => getComputedStyle(e).animationName) === "none", "reduzierte Bewegung: keine Balkenanimation");
  await page.locator('.offer-pick[data-offer="dynamik"]').click();
  check(await page.locator(".ribbon-segment").first().evaluate((e) => getComputedStyle(e).animationName) === "none", "reduzierte Bewegung: räumliche Vorschau bleibt statisch");
  check(await page.locator(".brand-light-sweep").evaluate((e) => getComputedStyle(e).animationName) === "none", "reduzierte Bewegung: kein Lichtschwenk im Hero");
  await rm.close();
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

await browser.close();
console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
