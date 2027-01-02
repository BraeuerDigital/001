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
const lv=visible(L), graph=jsonld(L);
const desc=decode(L.match(/<meta name="description" content="([^"]+)"/)[1]);
const og=decode(L.match(/<meta property="og:description" content="([^"]+)"/)[1]);
const care=L.slice(L.indexOf('<section id="betreuung"'),L.indexOf('<section id="vergleich"'));
const pv=visible(care), compare=visible(section(L,"vergleich"));
for(const [id,[name,price]] of Object.entries(PLANS)){
 const card=(L.match(new RegExp(`<a class="bd-care__card"[^>]*id="${id}"[^>]*>([\\s\\S]*?)</a>`))||[])[1];
 check(!!card,`${name}: eigene Monatskarte vorhanden`);
 check(card?.includes(`class="bd-care__name">${name}</span>`),`${name}: Name einheitlich`);
 check(card?.includes(`class="bd-care__price">${price} <span>€</span>`),`${name}: ${price} € / Monat`);
 check(L.includes(`href="#umfang-${id}" data-care-toggle="${id}"`),`${name}: Link zu Details ohne JavaScript`);
 const panel=section(L,"umfang-"+id);
 check(panel.includes(`kontakt.html?paket=${id}#contact-form`),`${name}: direkte Kontaktübergabe`);
 check(lv.includes(`${name} kostet`) && lv.includes(`${price} € pro Monat`),`${name}: FAQ nennt ${price} €`);
 check(desc.includes(`${name} (${price} €)`)&&og.includes(`${name} (${price} €)`),`${name}: Meta/OG-Preis konsistent`);
 const svc=graph.find(n=>n["@id"]===`https://braeuer.digital/leistungen.html#${id}`),want=price.toFixed(2);
 check(svc?.name===name&&svc?.offers?.price===want&&svc?.offers?.priceSpecification?.price===want&&svc?.offers?.priceCurrency==="EUR"&&svc?.offers?.priceSpecification?.referenceQuantity?.unitCode==="MON",`${name}: JSON-LD EUR pro Monat`);
}
check((care.match(/class="bd-care__card"/g)||[]).length===3,"genau drei Monatsangebote");
for(const v of ["Core","Service","Focus","27 €","73 €","137 €","Hosting + HTTPS","Monatlicher Kurzcheck","30 Min.","75 Min.","Gezielte Optimierung"])check(compare.includes(v),"Vergleich: "+v);
for(const must of ["Hosting für eine Website inklusive HTTPS","Keine Inhaltsänderungen und keine manuelle Pflege","Kein Kundenportal","Monatlicher Kurzcheck der wichtigsten Seiten und Kontaktwege","Bis zu 30 Minuten für Änderungen an bestehenden Inhalten","Öffnungszeiten aktualisieren, ein Bild austauschen oder einen Link korrigieren","Insgesamt bis zu 75 Minuten für Pflege und gezielte Optimierung","kein zusätzliches 30-Minuten-Kontingent","Anfrageweg auf dem Handy verbessern","für die lokale Suche schärfen","Die Abstimmung zählt zum Zeitbudget","Abstimmung und Analyse zählen zum Zeitbudget","nicht in den Folgemonat übertragen","Neue Seiten, größere Umbauten und Änderungen an 3D-Szenen","Externe Domain- oder Anbietergebühren sind nicht automatisch enthalten"])check(pv.includes(must),"Monatsangebote: "+must);
check(!/Rabatt|Ersparnis|Mindest(?:vertrags)?laufzeit|Kündigungsfrist|Reaktionszeit|<s>|<del>/i.test(L),"keine unbestätigten Vertragsbedingungen");
check(/Kleinunternehmerregelung/.test(visible(read("impressum.html")))?/§ 19 UStG/.test(lv):!/§ 19 UStG/.test(lv),"Umsatzsteuerhinweis passt zum Impressum");

console.log("== Leistungsseite: vier bestätigte Webdesign-Angebote");
const web=L.slice(L.indexOf('<section class="chapter" id="kompakt"'),L.indexOf('<div class="bd-next-project'));
const scope={kompakt:["Bis zu sechs Inhaltsabschnitte","Eine gebündelte Korrekturrunde"],praesenz:["Bis zu sechs Inhaltsseiten","Navigation","Anfrageformular","Zwei gebündelte Korrekturrunden"],dynamik:["Bis zu drei individuell geplante Animationen oder Interaktionen","Normale Hover-Effekte zählen nicht"],"erlebnis-3d":["Ein geeignetes, von dir geliefertes 3D-Modell","Interaktive Ansicht zum Drehen und Zoomen mit statischer Alternative","Individuelle Modellierung, weitere Szenen und Konfiguratoren separat"]};
for(const [index,[id,name]] of Object.entries(OFFERS).entries()){
 const art=section(L,id),param=id==="erlebnis-3d"?"3d":id;
 check(art.includes(`<h2 id="h-${id}">${name}</h2>`) && art.startsWith(`<section class="chapter${index%2?" flip":""}"`),`${name}: Kapitel und Wechsel der Spalten`);
 check(art.includes('class="story"')&&art.includes('class="facts"')&&art.includes('Das ist enthalten'),`${name}: Einführung, Demo und Leistungsumfang`);
 for(const must of scope[id])check(visible(art).toLowerCase().includes(must.toLowerCase()),`${name}: ${must}`);
 check(art.includes(`kontakt.html?paket=${param}#contact-form`)&&art.includes(`data-pick-web="${id}"`),`${name}: direkter Kontakt und unabhängige Vormerkung`);
}
check(!/\d\s*(?:&nbsp;)?€/.test(web),"keine erfundenen Projektpreise");
check(visible(web).includes("individuell kalkuliert"),"Website-Erstellung individuell kalkuliert");
check(pv.includes("Du bekommst den Quellcode, und ich helfe dir bei der Einrichtung. Dann brauchst du bei mir kein Hosting-Paket."),"Eigenbereitstellung bleibt möglich");
check(care.indexOf('id="bereitstellung"') < care.indexOf('class="bd-care__tiles"'),"Bereitstellung steht vor Monatskarten");
check(care.includes("kontakt.html?paket=selbst#contact-form"),"Eigene Bereitstellung führt zur Kontaktseite");
check(!/class="(?:d3-frame|motion-panel|chapter-media|finale-orbit|copper-veil|copper-fan)|assets\/img\/kosmos\/|ORBIT ·|Glühenden Kern/i.test(L),"keine verworfenen Motive");
check(existsSync(ROOT+"assets/img/leistungen-3d/seide.webp")&&existsSync(ROOT+"assets/img/leistungen-3d/monogramm.webp"),"Logo und Seide lokal");
check((web.match(/class="feature-stage compact-stage/g)||[]).length===4,"vier unterschiedliche Demos");
check(['hc-client','hc-open','hc-layer-menu','depth-stage'].every(id=>leistungenIds.has(id))&&(L.match(/data-hc-plane=/g)||[]).length===3,"3D hinter dem Klick: drei Schichten und lokale Demo");
check(L.includes('data-note-contact')&&L.includes('href="kontakt.html#contact-form"'),"Projektnotiz und allgemeine Anfrage separat");
check(!/demo-3d-leuchte|dimmer|demo3d\.js|stuhl|möbelatelier|assets\/img\/signatur\//i.test(L),"keine alten Stuhl-/Lampenmotive");
check(!/(?:src|href)="https?:\/\/(?!braeuer\.digital)/.test(L),"keine externen Einbettungen");
check(!/ style="|<script>(?!\s*$)|<style>|data:font\/woff2/.test(L),"CSP: keine eingebetteten Skripte/Styles/Fonts");
check(!/name="robots" content="noindex/.test(L) && L.includes('rel="canonical" href="https://braeuer.digital/leistungen.html"'),"Produktions-Kanonik vorhanden, Host-Indexierung durch nginx");
for(const id of [...ALIASES,"immersive-3d","dynamik-demo","kapitel-kompakt","kapitel-praesenz","kapitel-dynamik","kapitel-3d","offer-preview","monatlich"])check(leistungenIds.has(id),"alte Sprungmarke #"+id+" vorhanden");
for(const href of ["index.html","leistungen.html","ueber-mich.html","kontakt.html#contact-form","impressum.html","datenschutz.html"])check(L.includes(`href="${href}"`),"Navigation/Rechtliches: "+href);
console.log("== FAQ und strukturierte Daten");
const faqNode=graph.find(n=>n["@type"]==="FAQPage");
const faqHtml=[...L.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(([,q,a])=>[text(q),text(a)]);
check(faqNode&&faqNode.mainEntity.length===faqHtml.length&&faqHtml.length===11,`FAQ: ${faqHtml.length} Fragen sichtbar und im JSON-LD`);
faqHtml.forEach(([q,a],i)=>{const e=faqNode?.mainEntity[i];check(e?.name===q&&e?.acceptedAnswer?.text===a,`FAQ wortgleich: ${q}`)});
for(const id of Object.keys(OFFERS))check(graph.some(n=>n["@id"]===`https://braeuer.digital/leistungen.html#${id}`&&!n.offers),"JSON-LD: Website-Angebot ohne Preisangabe #"+id);
console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail?1:0);
