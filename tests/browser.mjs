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

// Leistungsseite: Schichten-Layout, aufklappbare Details, Sprungziele, Vergleichstabelle
{
  console.log("== Leistungsseite");
  const box = (page, sel) => page.locator(sel).first().boundingBox();

  const desk = await browser.newContext({ viewport: VIEWPORTS.desktop });
  let page = await desk.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  check(await page.locator(".pk").count() === 3, "drei Monatspakete vorhanden");
  const prices = await page.locator(".pk .amt").allTextContents();
  check(prices.join("/") === "27/73/137", `Preise in der Reihenfolge Fundament/Auftritt/Wirkung (${prices.join("/")})`);
  const [fb, ab, wb, am, wm] = await Promise.all(["#fundament .ly.base", "#auftritt .ly.base", "#wirkung .ly.base", "#auftritt .ly.mid", "#wirkung .ly.mid"].map((s) => box(page, s)));
  check(Math.abs(fb.y - wb.y) < 1 && Math.abs(fb.y - ab.y) < 1 && Math.abs(am.y - wm.y) < 1, "Desktop: Schichten liegen spaltenübergreifend auf einer Linie (Subgrid)");
  check(Math.abs(fb.x + fb.width - ab.x) < 1.5, "Desktop: Fundament-Schicht läuft durchgehend unter allen Paketen");
  const pb = await Promise.all(["#fundament .pk-price", "#auftritt .pk-price", "#wirkung .pk-price"].map((s) => box(page, s)));
  check(Math.abs(pb[0].y - pb[2].y) < 1, "Desktop: Preise stehen auf gleicher Höhe");
  check(await page.locator(".slot").first().isVisible(), "Desktop: Platzhalter-Schichten sichtbar");

  // Tastatur: Details mit Enter öffnen und schließen
  const sum = page.locator("#umfang-auftritt > summary");
  await sum.focus();
  await page.keyboard.press("Enter");
  check(await page.locator("#umfang-auftritt").evaluate((d) => d.open), "Leistungsumfang per Tastatur (Enter) aufklappbar");
  await page.keyboard.press("Enter");
  check(!(await page.locator("#umfang-auftritt").evaluate((d) => d.open)), "Leistungsumfang per Tastatur wieder zuklappbar");

  // Link „Vollständiger Leistungsumfang“ öffnet das passende Detail
  await page.click("#wirkung .pk-more");
  await page.waitForTimeout(400);
  check(await page.locator("#umfang-wirkung").evaluate((d) => d.open), "Link „Vollständiger Leistungsumfang“ öffnet die Details von Wirkung");
  await page.close();

  // Direkter Aufruf mit Sprungziel öffnet den Vergleich
  page = await desk.newPage();
  await page.goto(BASE + "/leistungen.html#vergleich", { waitUntil: "networkidle" });
  check(await page.locator("#vergleich").evaluate((d) => d.open), "Aufruf mit #vergleich öffnet die Vergleichstabelle");
  check(await page.locator("#vergleich table th[scope=col]").count() === 3, "Vergleichstabelle mit drei Spaltenköpfen");
  await page.close();
  await desk.close();

  // Mobil: Karten untereinander, Platzhalter ausgeblendet, alles aufgeklappt ohne Overflow
  const mob = await browser.newContext({ viewport: VIEWPORTS.mobil });
  page = await mob.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  const [f, a] = await Promise.all([box(page, "#fundament"), box(page, "#auftritt")]);
  check(f.y + f.height <= a.y, "Mobil: Pakete stehen untereinander");
  check(!(await page.locator(".slot").first().isVisible()), "Mobil: Platzhalter-Schichten ausgeblendet");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(900);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 0, `Mobil: alle Details offen ohne horizontalen Overflow (${ov}px)`);
  await page.screenshot({ path: "tests/screenshots/mobil_leistungen_alles_offen.png", fullPage: true });
  await page.close();
  await mob.close();

  // Kontaktformular: Paket aus der Leistungsseite wird vorbelegt, unbekannte Werte nicht
  const ctx = await browser.newContext();
  page = await ctx.newPage();
  await page.goto(BASE + "/kontakt.html?paket=wirkung#contact-form", { waitUntil: "networkidle" });
  check((await page.inputValue("#message")).startsWith("Ich interessiere mich für das Paket Wirkung."), "Kontakt: Paket Wirkung vorbelegt");
  await page.goto(BASE + "/kontakt.html?paket=%3Cscript%3Ealert(1)%3C%2Fscript%3E", { waitUntil: "networkidle" });
  check((await page.inputValue("#message")) === "", "Kontakt: unbekannter Paketwert wird ignoriert");
  await ctx.close();

  // Reduzierte Bewegung: Schichten sofort sichtbar
  const rm = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "reduce" });
  page = await rm.newPage();
  await page.goto(BASE + "/leistungen.html", { waitUntil: "networkidle" });
  const clip = await page.locator("#fundament .ly.base").evaluate((e) => getComputedStyle(e).clipPath);
  check(clip === "none", `reduzierte Bewegung: Schichten ohne Aufbau-Animation (${clip})`);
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
    const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv, .pk-grid .ly")].filter((e) => getComputedStyle(e).opacity !== "1" || getComputedStyle(e).clipPath !== "none").length);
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
