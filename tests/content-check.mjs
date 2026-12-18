// Inhaltsprüfung ohne Abhängigkeiten – läuft in der CI und lokal: node tests/content-check.mjs
// Prüft, dass Preise, Angebotsnamen, FAQ und strukturierte Daten überall übereinstimmen, dass alte
// Paketnamen und Sprungmarken sauber abgelöst sind und keine unbestätigten Zusagen auftauchen.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Verbindliche Monatspreise. Bei einer Änderung hier und an allen Stellen in leistungen.html anpassen.
const PLANS = { core: ["Core", 27], service: ["Service", 73], focus: ["Focus", 137] };
const OFFERS = { kompakt: "Kompakt", praesenz: "Präsenz", dynamik: "Dynamik", "erlebnis-3d": "3D-Erlebnis" };
// Alte Sprungmarken, die weiter funktionieren müssen (Links von außen, Lesezeichen)
const ALIASES = ["websites", "betreuung", "fundament", "auftritt", "wirkung", "umfang", "umfang-fundament", "umfang-auftritt", "umfang-wirkung", "vergleich", "kundenportal", "kosten", "faq"];

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (f) => readFileSync(ROOT + f, "utf8");
let pass = 0, fail = 0;
const check = (cond, msg) => { if (cond) { pass++; console.log(`  OK     ${msg}`); } else { fail++; console.log(`  FEHLER ${msg}`); } };
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
const text = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([.,:;?!])/g, "$1").trim();
const visible = (html) => text(html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--[\s\S]*?-->/g, ""));
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const jsonld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])["@graph"] || []);
const section = (html, id) => (html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`)) || [""])[0];

const pages = readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
const L = read("leistungen.html");
const leistungenIds = ids(L);

console.log("== Alle Seiten");
for (const f of pages) {
  const html = read(f);
  const vis = visible(html);
  const ld = JSON.stringify(jsonld(html));
  check(!/online-?shop/i.test(html), `${f}: keine Online-Shop-Angebote`);
  check(!/auf Anfrage/i.test(vis), `${f}: kein „Preis auf Anfrage“`);
  check(!/bestseller|beliebteste|meistgew[äa]hlt|empfohlen/i.test(vis), `${f}: keine künstliche Hervorhebung`);
  check(!/\bFundament\b|Nicht verhandelbar|Stillstand ist keine Option|Qualität ist kein einmaliges Versprechen/.test(vis + ld), `${f}: keine alten Paketnamen oder Untertitel`);
  check(!/"name":"(Fundament|Auftritt|Wirkung)"/.test(ld), `${f}: JSON-LD ohne alte Paketnamen`);
  check(!/KI-gestützte Sichtbarkeit|\bGEO\b/.test(vis + ld), `${f}: keine nicht mehr angebotenen GEO-Leistungen`);
  const portal = [...vis.matchAll(/(\S+) Kundenportal/g)].map((m) => m[1]);
  check(portal.every((w) => /^kein$/i.test(w)), `${f}: Kundenportal nicht als verfügbar beworben${portal.length ? ` (${portal.join(", ")})` : ""}`);
  check(!/kundenlogin|dashboard\.braeuer|\/login/i.test(html), `${f}: kein Link auf ein Kundenportal`);
  for (const [, id] of html.matchAll(/href="(?:\/)?leistungen\.html#([\w-]+)"/g)) check(leistungenIds.has(id), `${f}: Sprungziel leistungen.html#${id} existiert`);
  const own = ids(html);
  for (const [, id] of html.matchAll(/href="#([\w-]+)"/g)) check(own.has(id), `${f}: Sprungziel #${id} existiert`);
  for (const [, id] of ld.matchAll(/"@id":"https:\/\/braeuer\.digital\/leistungen\.html#([\w-]+)"/g)) check(leistungenIds.has(id), `${f}: JSON-LD-Verweis #${id} existiert`);
}

console.log("== Leistungsseite: Monatsangebote");
const lv = visible(L);
const graph = jsonld(L);
const desc = decode(L.match(/<meta name="description" content="([^"]+)"/)[1]);
const og = decode(L.match(/<meta property="og:description" content="([^"]+)"/)[1]);
for (const [id, [name, price]] of Object.entries(PLANS)) {
  const art = (L.match(new RegExp(`<article class="plan" id="${id}">([\\s\\S]*?)</article>`)) || [])[1];
  check(!!art, `${name}: Angebot vorhanden (#${id})`);
  if (!art) continue;
  check(art.includes(`<h3 class="plan-name sr-only">${name}</h3>`) && art.includes(`id="kartenname-${id}">${name}</span>`), `${name}: Name einheitlich`);
  check(art.includes(`<span class="amt">${price}</span> <span class="cur">€</span> <span class="per">/ Monat</span>`), `${name}: ${price} € / Monat`);
  check(art.includes(`href="#umfang-${id}"`), `${name}: Kartenlink führt ohne JavaScript zum vollständigen Umfang`);
  const panel = (L.match(new RegExp(`<section class="plan-more" id="umfang-${id}"[^>]*>([\\s\\S]*?)</section>`)) || [])[1];
  check(panel?.includes(`kontakt.html?paket=${id}#contact-form`), `${name}: Anfrage führt zum Kontaktformular mit Angebot`);
  check(lv.includes(`${name} kostet ${price} €`), `${name}: FAQ nennt ${price} €`);
  check(desc.includes(`${name} (${price} €)`) && og.includes(`${name} (${price} €)`), `${name}: Meta- und OG-Beschreibung nennen ${price} €`);
  const svc = graph.find((n) => n["@id"] === `https://braeuer.digital/leistungen.html#${id}`);
  const want = price.toFixed(2);
  check(svc?.name === name && svc?.offers?.price === want && svc?.offers?.priceSpecification?.price === want && svc?.offers?.priceCurrency === "EUR" && svc?.offers?.priceSpecification?.referenceQuantity?.unitCode === "MON", `${name}: JSON-LD ${want} EUR pro Monat`);
}
const plans = L.slice(L.indexOf('id="monatlich"'), L.indexOf('id="faq"'));
const pv = visible(plans);
check((plans.match(/<article class="plan"/g) || []).length === 3, "genau drei öffentliche Monatsangebote");
const compare = visible(L.slice(L.indexOf('<div class="plan-compare'), L.indexOf('<div class="plan-rules">')));
for (const value of ["Core", "Service", "Focus", "27 €", "73 €", "137 €", "Hosting + HTTPS", "Monatlicher Kurzcheck", "30 Min.", "75 Min.", "Gezielte Optimierung"]) {
  check(compare.includes(value), `Vergleichstabelle: ${value}`);
}
for (const must of ["Hosting für eine Website inklusive HTTPS", "Keine Inhaltsänderungen und keine manuelle Pflege", "Kein Kundenportal", "Monatlicher Kurzcheck der wichtigsten Seiten und Kontaktwege", "Bis zu 30 Minuten für Änderungen an bestehenden Inhalten", "Öffnungszeiten aktualisieren, ein Bild austauschen oder einen Link korrigieren", "Insgesamt bis zu 75 Minuten für Pflege und gezielte Optimierung", "kein zusätzliches 30-Minuten-Kontingent", "Anfrageweg auf dem Handy verbessern", "für die lokale Suche schärfen", "Die Abstimmung zählt zum Zeitbudget", "Abstimmung und Analyse zählen zum Zeitbudget", "nicht in den Folgemonat übertragen", "Neue Seiten, größere Umbauten und Änderungen an 3D-Szenen", "Externe Domain- oder Anbietergebühren sind nicht automatisch enthalten"]) {
  check(pv.includes(must), `Monatsangebote: „${must}“`);
}
check(!/Rabatt|Ersparnis|Mindest(?:vertrags)?laufzeit|Kündigungsfrist|Reaktionszeit|<s>|<del>/i.test(L), "keine Streichpreise, Rabatte oder unbestätigten Vertragsbedingungen");
const impressum = visible(read("impressum.html"));
check(/Kleinunternehmerregelung/.test(impressum) ? /§ 19 UStG/.test(lv) : !/§ 19 UStG/.test(lv), "Umsatzsteuerhinweis passt zum Impressum");

console.log("== Leistungsseite: Website-Angebote, Bereitstellung, Demos");
// Website-Angebote: von der Orientierung bis zur Überleitung zu Hosting & Betreuung
const web = L.slice(L.indexOf('id="websites"'), L.indexOf('id="bereitstellung"'));
for (const id of Object.keys(OFFERS)) {
  const name = OFFERS[id];
  const start = web.indexOf(`<article class="hs-kapitel`, web.indexOf(`id="${id}"`) - 120);
  const art = web.slice(web.indexOf(`id="${id}"`), web.indexOf("</article>", web.indexOf(`id="${id}"`)));
  check(start >= 0 && art.includes(`<h3 id="angebot-${id}">${name}</h3>`), `${name}: eigenes Kapitel mit Überschrift`);
  check(/<p class="hs-umfang">/.test(art) && /<details class="acc hs-details">/.test(art), `${name}: Umfang sichtbar, Details erst auf Wunsch`);
  check(art.includes(`kontakt.html?paket=${id === "erlebnis-3d" ? "3d" : id}#contact-form`), `${name}: eigener Anfrageweg mit Kontaktübergabe`);
}
check(visible(web).includes("Was kann eine Website für dich tun?") && (web.match(/<li><a href="#(kompakt|praesenz|dynamik|erlebnis-3d)"><strong>/g) || []).length === 4, "Orientierung: vier Angebote mit Unterscheidung");
for (const must of ["bis zu sechs Inhaltsabschnitten", "Eine gebündelte Korrekturrunde", "Bis zu sechs Inhaltsseiten mit Navigation", "Einfaches Anfrageformular", "Zwei gebündelte Korrekturrunden", "Standard für Betriebe mit mehreren Leistungen", "Bis zu drei individuell geplante Animationssequenzen oder Interaktionen", "Normale Hover-Effekte zählen nicht", "individuell kalkuliert", "mit statischer Alternative", "Individuelle Modellierung, weitere Szenen und Konfiguratoren", "Konzeption", "Individuelles, responsives Design", "Einpflegen gelieferter Texte und Bilder", "SEO-Grundlagen", "Funktionsprüfung und Livegang", "Komplette Texterstellung", "Aufwendige Bildbearbeitung", "Buchungssysteme und Shops", "Andere Sonderfunktionen", "individuelles Angebot", "Bei allen vier dabei", "Separat kalkuliert", "Wenn sich bei dir etwas ändert, soll deine Website mitkommen."]) {
  check(visible(web).includes(must), `Website-Angebote: „${must}“`);
}
check(!/\d\s*(?:&nbsp;)?€/.test(web), "keine erfundenen Projektpreise bei den Website-Angeboten");
check(lv.includes("Du entscheidest, wo deine Website läuft. Ich kann sie für dich hosten. Wenn du sie lieber selbst bereitstellst, bekommst du den Quellcode und ich helfe dir bei der Einrichtung. Dann brauchst du bei mir kein Hosting-Paket."), "Bereitstellung: Text wie vorgegeben");
check(L.indexOf('id="bereitstellung"') < L.indexOf('id="monatlich"') && !/€/.test(section(L, "bereitstellung")), "Bereitstellung steht vor den Monatsangeboten und ohne Preis");
check(!/class="(?:d3-frame|motion-panel|chapter-media|finale-orbit|copper-veil|copper-fan)|assets\/img\/kosmos\/|assets\/img\/atelier\/|atelier-model\.js|ORBIT ·|Glühenden Kern/i.test(L), "Keine Orbit-Vorschauen, alten Modelle oder Abschlusskugel eingebunden");
check(["immersive-3d","dynamik-demo"].every(id => leistungenIds.has(id)), "Frühere Demo-Anker bleiben bei den Paketen erreichbar");
check(["kapitel-kompakt","kapitel-praesenz","kapitel-dynamik","kapitel-3d","offer-preview"].every(id => leistungenIds.has(id)), "bisherige Kapitel- und Vorschauanker erhalten");
check(!/demo-3d-leuchte|dimmer|demo3d\.js/i.test(L), "bisherige Lampe kommt in keiner Leistungsansicht vor");
check(!/stuhl|möbelatelier|assets\/img\/signatur\//i.test(L), "Keine alten Stuhlmotive");
check(/id="core"[\s\S]*?class="btn ghost" href="kontakt\.html\?paket=core/.test(L) && /class="hs-aktionen"><a class="btn"/.test(L), "Anfrage-Schaltflächen nutzen die unveränderten Startseiten-Klassen");
check(!/(?:src|href)="https?:\/\/(?!braeuer\.digital)/.test(L), "keine externen Einbettungen");
check(!/\sstyle="/.test(L), "keine Inline-Styles (CSP)");

console.log("== Die Handschrift: Bilder, Ring, Zeichen");
const imgRefs = [...new Set([...L.matchAll(/assets\/img\/[\w/.-]+\.webp/g)].map((m) => m[0]))];
check(imgRefs.length > 0 && imgRefs.every((f) => existsSync(ROOT + f)), `alle eingebundenen Bilder liegen lokal vor (${imgRefs.length})`);
check(["ansicht-vorne", "ansicht-seite", "ansicht-innen", "ansicht-fassung"].every((n) => L.includes(`assets/img/handschrift/${n}.webp`)), "Ohne WebGL: vier Ansichten des Rings");
const LJS = read("assets/js/leistungen.js");
check(existsSync(ROOT + "assets/js/handschrift-ring.js") && LJS.includes("handschrift-ring.js") && existsSync(ROOT + "assets/js/LICENSE-three.txt"), "Ring-Bundle lokal, wird nachgeladen; three.js-Lizenz liegt bei");
check(existsSync(ROOT + "scripts/handschrift/ring.mjs") && existsSync(ROOT + "scripts/handschrift/package.json"), "Quelle des Rings liegt im Repository (scripts/handschrift)");
check((L.match(/<path id="hs-schrift"/g) || []).length === 1 && (L.match(/href="#hs-schrift"/g) || []).length >= 5, "eine einzige Handschrift für Zettel, Atelierseite und Gravur");
check(/Bitte keine Unterschrift/.test(L) && /nirgends gespeichert oder gesendet/.test(L), "Zeichnen: ausdrücklich keine Unterschrift, nichts wird gespeichert oder gesendet");
check(!/localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|history\.(?:push|replace)State/.test(LJS), "Leistungsseite speichert und sendet keine Zeichendaten");
check(!/\b(?:Kundenstimme|Testimonial|zufriedene Kunden|Bewertung)\b/i.test(lv), "keine erfundenen Kundenstimmen oder Referenzen");
check(/<img src="assets\/img\/logo-header-380\.webp"/.test(section(L, "projektstart")), "Schlussbild mit dem originalen B-Monogramm");
for (const id of ALIASES) check(leistungenIds.has(id), `alte Sprungmarke #${id} vorhanden`);

console.log("== FAQ und strukturierte Daten");
const faqNode = graph.find((n) => n["@type"] === "FAQPage");
const faqHtml = [...L.matchAll(/<details class="acc q"><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(([, q, a]) => [text(q), text(a)]);
check(faqNode && faqNode.mainEntity.length === faqHtml.length && faqHtml.length > 0, `FAQ: ${faqHtml.length} Fragen sichtbar und im JSON-LD`);
faqHtml.forEach(([q, a], i) => { const e = faqNode?.mainEntity[i]; check(e?.name === q && e?.acceptedAnswer?.text === a, `FAQ wortgleich im JSON-LD: „${q}“`); });
for (const id of Object.keys(OFFERS)) check(graph.some((n) => n["@id"] === `https://braeuer.digital/leistungen.html#${id}` && !n.offers), `JSON-LD: Website-Angebot #${id} ohne Preisangabe`);

console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
