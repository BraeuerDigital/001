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

const browser = await chromium.launch();
for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
  console.log(`== ${vpName} ${viewport.width}×${viewport.height}`);
  const ctx = await browser.newContext({ viewport, reducedMotion: "no-preference" });
  for (const path of PAGES) {
    const page = await ctx.newPage();
    const problems = [];
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(`console.${m.type()}: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => { if (!r.url().startsWith("mailto:")) problems.push(`requestfailed: ${r.url()}`); });
    page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith("/gibt-es-nicht")) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

    const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
    const label = `${vpName} ${path}`;
    check(res.status() === (path === "/gibt-es-nicht" ? 404 : 200), `${label} Status ${res.status()}`);

    // durch die Seite scrollen, damit Reveal-Animationen und Lazy-Images laden
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
    await page.waitForTimeout(1200);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `${label} kein horizontaler Overflow (${overflow}px)`);

    const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc, alt: i.getAttribute("alt"), ok: i.complete && i.naturalWidth > 0, w: i.getAttribute("width"), h: i.getAttribute("height") })));
    check(imgs.every((i) => i.alt !== null), `${label} alle Bilder haben alt-Attribut`);
    check(imgs.every((i) => i.ok), `${label} alle Bilder geladen`);
    check(imgs.every((i) => i.w && i.h), `${label} alle Bilder mit width/height (kein Layout-Shift)`);

    const h1 = await page.locator("h1").count();
    check(h1 === 1, `${label} genau eine h1 (${h1})`);

    const hidden = await page.evaluate(() => [...document.querySelectorAll(".rv")].filter((e) => getComputedStyle(e).opacity === "0").length);
    check(hidden === 0, `${label} alle Reveal-Elemente nach dem Scrollen sichtbar (${hidden} verborgen)`);

    check(problems.length === 0, `${label} keine Konsolen-/CSP-/Netzwerkfehler${problems.length ? "\n         " + problems.join("\n         ") : ""}`);

    await page.screenshot({ path: `tests/screenshots/${vpName}${path.replace(/[/.]/g, "_") || "_index"}.png`, fullPage: true });
    await page.close();
  }

  // Navigation: Hamburger-Menü (mobil/tablet) bzw. sichtbare Navigation (desktop)
  const page = await ctx.newPage();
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

  // Tastatur: erster Tab-Stopp ist der Skip-Link und wird sichtbar
  await page.keyboard.press("Tab");
  const skip = await page.evaluate(() => { const a = document.activeElement; return a?.classList.contains("skip") && a.getBoundingClientRect().left >= 0; });
  check(skip, `${vpName} Skip-Link per Tab erreichbar und sichtbar`);
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check(outline !== "none", `${vpName} sichtbarer Fokusrahmen (${outline})`);

  // Schnellkontakt-Leiste erscheint nach dem Scrollen
  await page.evaluate(() => scrollTo(0, 900));
  await page.waitForTimeout(800);
  check(await page.locator(".quick.on").count() === 1, `${vpName} Schnellkontakt-Leiste erscheint nach Scrollen`);
  await page.close();
  await ctx.close();
}

// Kontaktformular: Pflichtfelder, Labels und mailto-Erzeugung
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

await browser.close();
console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
