// Inhaltsprüfung ohne Abhängigkeiten – läuft in der CI und lokal: node tests/content-check.mjs
// Prüft, dass Preise, Paketnamen, FAQ und strukturierte Daten überall übereinstimmen und dass
// keine entfernten Angebote, Platzhalter oder unbestätigten Vertragsbedingungen auftauchen.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Verbindlich festgelegte Monatspreise (Gesamtpreise inkl. Hosting). Bei einer Preisänderung
// hier und an allen Stellen in leistungen.html anpassen – dieser Test findet vergessene Stellen.
const PRICES = { fundament: 27, auftritt: 73, wirkung: 137 };
const NAMES = { fundament: "Fundament", auftritt: "Auftritt", wirkung: "Wirkung" };

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (f) => readFileSync(ROOT + f, "utf8");
let pass = 0, fail = 0;
const check = (cond, msg) => { if (cond) { pass++; console.log(`  OK     ${msg}`); } else { fail++; console.log(`  FEHLER ${msg}`); } };
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
const text = (s) => decode(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const visible = (html) => text(html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--[\s\S]*?-->/g, ""));
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const jsonld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])["@graph"] || []);

const pages = readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
const L = read("leistungen.html");
const leistungenIds = ids(L);

console.log("== Alle Seiten");
for (const f of pages) {
  const html = read(f);
  const vis = visible(html);
  check(!/online-?shop/i.test(html), `${f}: keine Online-Shop-Angebote oder -Verweise`);
  check(!/auf Anfrage/i.test(vis), `${f}: kein „Preis auf Anfrage“`);
  check(!/bestseller|beliebteste|meistgew[äa]hlt|empfohlen/i.test(vis), `${f}: keine künstliche Paket-Hervorhebung`);
  check(!/kundenlogin|dashboard\.braeuer|\/login/i.test(html), `${f}: kein Link auf ein noch nicht verfügbares Kundenportal`);
  for (const [, id] of html.matchAll(/href="(?:\/)?leistungen\.html#([\w-]+)"/g)) check(leistungenIds.has(id), `${f}: Sprungziel leistungen.html#${id} existiert`);
  const own = ids(html);
  for (const [, id] of html.matchAll(/href="#([\w-]+)"/g)) check(own.has(id), `${f}: Sprungziel #${id} existiert`);
  for (const node of jsonld(html)) {
    for (const [, id] of JSON.stringify(node).matchAll(/"@id":"https:\/\/braeuer\.digital\/leistungen\.html#([\w-]+)"/g)) check(leistungenIds.has(id), `${f}: JSON-LD-Verweis #${id} existiert auf der Leistungsseite`);
  }
}

console.log("== Leistungsseite: Preise und Paketnamen");
const lv = visible(L);
const graph = jsonld(L);
for (const [id, price] of Object.entries(PRICES)) {
  const name = NAMES[id];
  const art = L.match(new RegExp(`<article class="pk" id="${id}">([\\s\\S]*?)</article>`));
  check(!!art, `Paketkarte #${id} vorhanden`);
  if (!art) continue;
  check(new RegExp(`<h3 class="pk-name">${name}<span class="pt">\\.</span></h3>`).test(art[1]), `${name}: Paketname einheitlich „${name}.“`);
  check(new RegExp(`<span class="amt">${price}</span> <span class="cur">€</span> <span class="per">pro Monat</span>`).test(art[1]), `${name}: Kartenpreis ${price} € pro Monat`);
  check(art[1].includes(`kontakt.html?paket=${id}#contact-form`), `${name}: Call-to-Action führt zum Kontaktformular mit Paket`);
  check(L.includes(`<td data-paket="${id}">${price}&nbsp;€</td>`), `${name}: Vergleichstabelle ${price} €`);
  check(new RegExp(`id="umfang-${id}"><summary><span class="s-name">${name}\\.</span>[^]*?${price}&nbsp;€ pro Monat`).test(L), `${name}: Leistungsumfang nennt ${price} € pro Monat`);
  check(new RegExp(`${name} ${price} €`).test(lv), `${name}: FAQ nennt ${price} €`);
  const desc = L.match(/<meta name="description" content="([^"]+)"/)[1];
  const og = L.match(/<meta property="og:description" content="([^"]+)"/)[1];
  check(decode(desc).includes(`(${price} €)`) && decode(og).includes(`(${price} €)`), `${name}: Meta- und OG-Beschreibung nennen ${price} €`);
  const svc = graph.find((n) => n["@id"] === `https://braeuer.digital/leistungen.html#${id}`);
  check(svc && svc.name === name, `${name}: JSON-LD-Service vorhanden`);
  const want = price.toFixed(2);
  check(svc?.offers?.price === want && svc?.offers?.priceSpecification?.price === want && svc?.offers?.priceCurrency === "EUR", `${name}: JSON-LD-Preis ${want} EUR`);
  check(svc?.offers?.priceSpecification?.referenceQuantity?.unitCode === "MON", `${name}: JSON-LD-Preis pro Monat`);
}
check(!/Rabatt|Ersparnis|Mindest(?:vertrags)?laufzeit|Kündigungsfrist|Reaktionszeit|<s>|<del>/i.test(L), "keine Streichpreise, Rabatte oder unbestätigten Vertragsbedingungen");
check(/Gesamtpreise inklusive Hosting/.test(lv) && /zusätzliche Hostingpauschale/.test(lv), "Hinweis: Gesamtpreise inkl. Hosting, keine Hostingpauschale");
const impressum = visible(read("impressum.html"));
if (/Kleinunternehmerregelung/.test(impressum)) check(/§ 19 UStG/.test(lv), "Umsatzsteuerhinweis passt zum Impressum (Kleinunternehmerregelung)");
else check(!/§ 19 UStG/.test(lv), "kein Kleinunternehmerhinweis, wenn das Impressum keinen nennt");

console.log("== Leistungsseite: Kundenportal und FAQ");
check(/<section class="portal" id="kundenportal">[\s\S]*?In Entwicklung/.test(L), "Kundenportal als „In Entwicklung“ gekennzeichnet");
check((L.match(/Kundenportal(?: mit Besucherstatistiken)? <span class="tag">in Entwicklung<\/span>/g) || []).length >= 2, "Kundenportal in Paketkarte und Vergleich gekennzeichnet");
const faqNode = graph.find((n) => n["@type"] === "FAQPage");
const faqHtml = [...L.matchAll(/<details class="acc q"><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(([, q, a]) => [text(q), text(a)]);
check(faqNode && faqNode.mainEntity.length === faqHtml.length && faqHtml.length > 0, `FAQ: ${faqHtml.length} Fragen sichtbar und im JSON-LD`);
faqHtml.forEach(([q, a], i) => {
  const e = faqNode?.mainEntity[i];
  check(e?.name === q && e?.acceptedAnswer?.text === a, `FAQ wortgleich im JSON-LD: „${q}“`);
});

console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
