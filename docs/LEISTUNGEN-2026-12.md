# Leistungsseite: Änderungen Dezember 2026

> **Stand 13.12.2026:** Die Pakete Fundament, Auftritt und Wirkung (Abschnitte 1–9) sind durch die neue Struktur in Abschnitt 10 abgelöst. Die Abschnitte 1–9 bleiben als Verlauf stehen.

Stand: 12.12.2026 · Branch `leistungen-monatspakete` · Ausgangsstand: `main` @ `b5b5efe`

Grundlage: Masterprompt „Neustrukturierung der monatlichen Leistungen“ und das Preis-Update (Fundament 27 €, Auftritt 73 €, Wirkung 137 € pro Monat, jeweils Gesamtpreis inklusive Hosting).

## 1. Geänderte Dateien

| Datei | Änderung |
|---|---|
| `leistungen.html` | Neu aufgebaut (Abschnitte siehe 2). Titel, Meta-/OG-Beschreibung, JSON-LD (4 × `Service`, davon 3 mit `Offer` und Monatspreis, `FAQPage`, `BreadcrumbList`) |
| `index.html` | Online-Shop-Bezüge entfernt: Hero-Satz, Teaser „Online-Shops“ → „Weiterentwicklung“ (Link auf `#wirkung`), Panel-Zeile und -Text, Meta-/OG-Beschreibung, JSON-LD-Leistungskatalog auf Websites/Fundament/Auftritt/Wirkung |
| `kontakt.html` | Meta-/OG-Beschreibung ohne Online-Shops |
| `ueber-mich.html` | Ein Satz ohne „und Online-Shops“ |
| `impressum.html`, `datenschutz.html`, `404.html` | nur Cache-Version `?v=20261212` |
| `assets/css/style.css` | neuer, abgegrenzter Block „Leistungen (12/2026)“ am Dateiende; bestehende Regeln unverändert |
| `assets/js/main.js` | Sprungziele öffnen `<details>` automatisch; Kontaktformular übernimmt das gewählte Paket (`kontakt.html?paket=auftritt`) |
| `tests/content-check.mjs` | neu: Inhaltsprüfung ohne Abhängigkeiten |
| `tests/browser.mjs` | 17 neue Browser-Tests für die Leistungsseite; optional `CHROME_PATH` für lokale Läufe |
| `.github/workflows/ci.yml` | Inhaltsprüfung im Schritt „Statische Prüfungen“ |
| `README.md` | Pflegehinweise (Preise, FAQ, Kundenportal, Website-Pakete), neue Tests |
| `docs/LEISTUNGEN-2026-12.md` | dieser Bericht |

Nicht verändert: Deployment (Dockerfile, nginx, Sliplane), Rechtstexte, Navigation, Header, Footer, Typografie, Farben und Bilder der übrigen Seiten.

## 2. Neu gestaltete Bereiche (Leistungsseite)

Informationsarchitektur in drei Ebenen:

1. **Orientierung** direkt unter dem Hero: zwei Leistungsbereiche „Einmalig – Deine Website.“ und „Monatlich – Fundament. Auftritt. Wirkung.“ als Sprungmarken.
2. **Erste Ebene – die drei Monatspakete als Schichten.** Auf dem Desktop stehen die Pakete in drei Spalten auf gemeinsamen Zeilen: Name, Untertitel, Kategorie, Zweck, Preis und Call-to-Action liegen auf einer Höhe. Darunter bauen sich die Leistungsschichten wie eine Treppe auf: Fundament läuft als durchgehende Basis unter allen drei Paketen, Pflege & Betreuung trägt Auftritt und Wirkung, Optimierung & Weiterentwicklung krönt Wirkung. Fundament wirkt dadurch nicht kleiner, sondern als das, worauf alles steht. Gestrichelte Linien zeigen, in welchem Paket eine fehlende Schicht enthalten ist. Beim ersten Sichtbarwerden bauen sich die Schichten einmalig von unten nach oben auf (bei reduzierter Bewegung ohne Animation). Mobil und auf dem Tablet: eine Karte je Paket, eigene Schicht oben, übernommene Schichten darunter. Kein Paket ist als „Bestseller“ markiert.
3. **Zweite Ebene – „Was genau enthalten ist.“** Drei aufklappbare Abschnitte mit dem vollständigen Leistungsumfang aus dem Masterprompt, Leistungsgrenzen und Leitidee je Paket (Fundament inklusive „Nicht enthalten“-Liste und Erklärung zu „Nicht verhandelbar.“).
4. **Dritte Ebene** – aufklappbare Vergleichstabelle (echte `<table>` mit Zeilen- und Spaltenköpfen) und neun FAQ.
5. **Kundenportal** als eigener Abschnitt, deutlich als „In Entwicklung“ gekennzeichnet, ohne Screenshots, Login-Link oder erfundene Funktionen.
6. **Websites (einmalig)**: individuell und branchenunabhängig, drei Pakete nach Funktionalität, Komplexität und Umfang – ohne Namen, Preise oder Umfänge (noch nicht freigegeben). Bestehende Leistungszusagen und Ablauf (5 Schritte) beibehalten.
7. **Transparenz**: Gesamtpreise inklusive Hosting, keine Hostingpauschale, mögliche externe Kosten (Domain, Lizenzen, Rechtstext-Abos, Schnittstellen); Domain- und Rechtstext-Panels unverändert.

Alle aufklappbaren Inhalte sind native `<details>`-Elemente: ohne JavaScript bedienbar, per Tastatur erreichbar, für die Seitensuche und Suchmaschinen im Quelltext vorhanden.

## 3. Technische Verbesserungen

- Strukturierte Daten: Monatspakete als `Service` mit `Offer` und `UnitPriceSpecification` (EUR, pro Monat), `FAQPage` wortgleich zur sichtbaren FAQ, Leistungskatalog der Startseite verweist auf die neuen Pakete.
- Interne Verlinkung: Startseiten-Teaser, Paket-Links „Vollständiger Leistungsumfang“, Sprung zu Nebenkosten; alte Sprungmarke `#betreuung` bleibt gültig (jetzt Abschnitt der Monatspakete).
- Konversion: Paket-Buttons führen direkt zum Kontaktformular und belegen die Nachricht mit dem Paket vor. Es werden nur feste Werte übernommen, der URL-Parameter wird nie in die Seite geschrieben; die nginx-Logs speichern ohnehin keine Query-Strings.
- Keine neuen Abhängigkeiten, Schriften, Bilder oder Drittanbieter; CSP unverändert gültig (keine Inline-Styles/-Skripte).
- Barrierearmut: Überschriftenhierarchie h1 → h2 → h3 → h4, Tabellenbeschriftung, Häkchen mit Screenreader-Text, sichtbarer Fokus, `prefers-reduced-motion` berücksichtigt.
- Behoben während der Umsetzung: Screenreader-Texte in der Vergleichstabelle hätten mobil die Seite seitlich verbreitert (jetzt im Scroll-Container verankert).
- Neue automatische Inhaltsprüfung verhindert widersprüchliche Preise, vergessene „Preis auf Anfrage“-Reste, Online-Shop-Verweise, Bestseller-Labels, Streichpreise, erfundene Vertragsbedingungen und einen vorzeitigen Kundenportal-Login.

## 4. Entfernte alte Leistungsangebote

- Online-Shops als eigenständige Leistung: Abschnitt `#online-shops` auf der Leistungsseite, Teaser und Ankerlink auf der Startseite, Erwähnungen in Hero, Panel, Über-mich-Text, Meta-Beschreibungen und JSON-LD (`Service` „Online-Shops“).
- „Digitale Betreuung“ als unbestimmte Einzelleistung auf der Leistungsseite (ersetzt durch Fundament, Auftritt, Wirkung).
- Abschnitt „Ein Angebot, das zu dir passt“ („kein Paket von der Stange“), weil er der neuen Paketstruktur widerspricht. Die Kernaussage – verbindlicher Preis vor Projektbeginn – steht jetzt im Website-Abschnitt.
- Nicht betroffen: nginx-Weiterleitungen alter Shop-URLs (`/pages/...`) bleiben bestehen, damit alte Links nicht ins Leere laufen.

## 5. Vorläufig gebliebene Inhalte (fehlende Freigaben)

- Website-Pakete (einmalig): Namen, Preise und Leistungsumfänge fehlen; der Abschnitt nennt nur die drei Unterscheidungsmerkmale.
- Kundenportal und Besucherstatistiken: als „in Entwicklung“ gekennzeichnet (Paketkarte, Leistungsumfang, Vergleich, Portal-Abschnitt, FAQ, Hinweis bei „Analytics & Performance“).
- Formulierungen mit „im vereinbarten Umfang“ bzw. „gemäß vereinbartem Sicherungskonzept“ stammen aus dem Masterprompt und setzen voraus, dass diese Umfänge vertraglich beschrieben werden.
- Startseite, Über mich und Kontakt: nur die nötigsten Textänderungen; keine Neugestaltung.

## 6. Separat zu entwickeln

- Kundenportal (eigene Anwendung, Subdomain, Logins, projektbezogene Rechte, Rechnungen/Verträge, Änderungsanfragen, Datenexport, serverseitige API).
- Selbst gehostete Besucheranalyse (Umami) als eigener Dienst, inklusive Datenschutzerklärung der Kundenwebsites und dieser Website (siehe README).
- Sicherungskonzept und Überwachung der Hosting-Infrastruktur für Kundenwebsites als dokumentierter Prozess.
- Vertragsunterlagen für die Monatspakete (siehe 8).

## 7. Tatsächlich durchgeführte Tests

Lokal in der Arbeitsumgebung (Linux). Docker Hub war dort nicht erreichbar, deshalb lief statt des Containers ein lokales nginx 1.24 mit der **unveränderten Produktions-Konfiguration** des Repos (`nginx/default.conf`, `security-headers.conf`, gleiche Datei-Allowlist wie das Dockerfile). Der Docker-Build selbst wird in der CI geprüft.

| Test | Ergebnis |
|---|---|
| html-validate 11.28 („recommended“), alle 7 Seiten | bestanden |
| JS-Syntax, JSON-LD parsebar, keine Inline-Styles/-Skripte (CI-Skript) | bestanden |
| Inhaltsprüfung `tests/content-check.mjs` | 103 / 103 bestanden; Gegenprobe mit drei absichtlich eingebauten Fehlern: alle drei erkannt |
| HTTP-Smoke-Tests `scripts/smoke-test.sh` (Header, CSP, Cache, 404, Weiterleitungen, alle internen Links) | 166 / 166 bestanden |
| Browser-Tests `tests/browser.mjs`, Google Chrome, 390 / 768 / 1440 px (alle Seiten, Menü, Tastatur, Formular, reduzierte Bewegung + 17 neue Tests: Schichten-Ausrichtung, Preise, Details per Tastatur, Sprungziele, Mobil-Overflow mit allen Details offen, Paket-Vorbelegung, Abwehr unbekannter Parameter) | 216 / 216 bestanden |
| Kein horizontaler Overflow bei 320, 1024, 1025, 1280, 1920 px, alle Details geöffnet | bestanden |
| Visuelle Kontrolle per Screenshot: Desktop, Tablet, Smartphone, Details zu und offen | durchgeführt, Befunde behoben |
| Lighthouse 13.8, Leistungsseite mobil, je 3 Läufe alt gegen neu | neu 99 / 99 / 100, vorher 99 / 100 / 100; LCP 1,7 s, CLS 0. Desktop 100. Accessibility und Best Practices 100 |

Nicht getestet: echte Geräte (iOS Safari, Android), Firefox und Safari, Docker-Container lokal, echte Sliplane-Umgebung und Domain. Die Aufklapp-Animation der Details nutzt `::details-content` (Chromium); andere Browser klappen ohne Animation auf. SEO-Werte von Lighthouse sind lokal nicht aussagekräftig, weil Nicht-Hauptdomains bewusst `noindex` erhalten – die CI misst SEO mit dem Hostnamen der Hauptdomain.

## 8. Vor dem Livegang zu klären

1. **Umsatzsteuer:** Das Impressum nennt die Kleinunternehmerregelung, daher steht auf der Leistungsseite „Gemäß § 19 UStG wird keine Umsatzsteuer berechnet“. Bitte mit der Steuerberatung bestätigen, dass das weiterhin gilt. Entfällt die Regelung, müssen Preisangaben, Hinweise, FAQ und Impressum angepasst werden.
2. **Vertragsbedingungen der Monatspakete:** Laufzeit, Kündigung, Beginn, Abrechnung, Paketwechsel und die „vereinbarten Umfänge“ sind bewusst nirgends genannt. Vor dem Verkauf sollten Leistungsbeschreibung/AGB stehen – idealerweise rechtlich geprüft, insbesondere für Verträge mit Verbrauchern.
3. **Website-Pakete:** Namen, Preise und Umfänge freigeben, dann Abschnitt `#websites` ergänzen.
4. **Kundenportal und Statistiken:** Bis zur Fertigstellung bleibt die Kennzeichnung „in Entwicklung“. Prüfen, ob Auftritt und Wirkung schon vorher verkauft werden – dann klar regeln, was Kundinnen und Kunden bis zum Portalstart erhalten.
5. **Schrift:** Der Masterprompt nennt Serifenschriften für Überschriften; die Website nutzt durchgehend Inter Display. Gemäß bestehender Gestaltung unverändert – bei Wunsch nach einer Serifenschrift bitte Schrift (lokal einbindbar, Lizenz) festlegen.
6. **Schreibweisen:** Website schreibt „bräuer.digital“ (Masterprompt: „Bräuer.Digital“); Paketlisten nutzen laut Masterprompt „Persönlicher Ansprechpartner“, die Startseite „feste Ansprechpartnerin“. Bitte entscheiden, ob das vereinheitlicht werden soll.
7. **Veröffentlichung:** Der Merge nach `main` veröffentlicht sofort – über Sliplane (Auto-Deploy) und, solange aktiv, über GitHub Pages.

## 9. Nachtrag: Performance-Runde (12.12.2026)

Umgesetzt sind die im Migrationsbericht offenen Empfehlungen, soweit sie das Aussehen nicht verändern.

| Maßnahme | Wirkung |
|---|---|
| Schriften verlustfrei von WOFF nach WOFF2 umgepackt (Glyphen und Tabellen geprüft identisch), WOFF bleibt als Rückfall | je Schrift 16–17 % kleiner |
| Verkleinerte Varianten per `srcset`: Header-Logo (380 px), Footer-Logo (380 px), Slogan (700 / 1120 px), Wasserzeichen (500 px) – Originale bleiben für hochauflösende Bildschirme | Browser lädt nur die passende Größe |
| Hero-Bilder bewusst **ohne** Varianten | Durch `object-fit: cover` werden sie auch mobil 1.400–1.900 Bildpunkte breit dargestellt; kleinere Dateien wären unscharf |
| Einblend-Elemente bei deaktiviertem JavaScript sofort sichtbar (`@media (scripting: none)`) | vorher blieben diese Inhalte ohne JavaScript unsichtbar |

**Gemessen** (Bilder + Schriften pro Seitenaufruf, frischer Browser, alt gegen neu): Startseite mobil 576 → 426 KB (−26 %), Leistungen 386 → 229 KB (−41 %), Über mich 587 → 437 KB (−26 %), Kontakt 403 → 253 KB (−37 %), Impressum 320 → 174 KB (−46 %); Startseite Desktop 576 → 354 KB (−39 %).

**Gleiches Aussehen geprüft:** Alle 6 Seiten in 3 Viewports vorher/nachher gerendert und pixelweise verglichen – höchstens 0,23 % der Bildpunkte weichen sichtbar ab, ausschließlich an Logo- und Slogan-Kanten (Kantenglättung). Text und Schrift sind pixelgleich.

**Tests:** html-validate bestanden, Inhaltsprüfung 103/103, HTTP-Tests 181/181 (neu: WOFF2-MIME-Type und Cache, alle `srcset`-Varianten erreichbar), Browser-Tests 220/220 (neu: alle Inhalte ohne JavaScript sichtbar, Schriften werden als WOFF2 geladen).

## 10. Neuaufbau (13.12.2026): vier Website-Angebote, Immersive 3D, Core / Service / Focus

**Neu auf der Leistungsseite**

- Hero mit klarer Aussage und zwei nächsten Schritten; darunter drei Schnellantworten (Welche Website? Was kostet es monatlich? Selbst bereitstellen?).
- **Website-Erstellung (einmalig):** Kompakt, Präsenz (als Standard für Betriebe mit mehreren Leistungen vorausgewählt), Dynamik und 3D-Erlebnis als kompakte Liste mit Zielgruppe und Unterschied; Details per `<details>`. Eine gemeinsame, animierte Vorschau zeigt den Aufbau des gewählten Angebots. Gemeinsame Leistungen und separat kalkulierte Leistungen stehen einmal darunter. Keine Projektpreise.
- **Dynamik-Demo:** Umschalter Präsenz ↔ Dynamik am Beispiel einer erfundenen Schreinerei (als Demo gekennzeichnet). Die Dynamik-Fassung ist eine bedienbare Sequenz (Schritte wählen oder abspielen). Das Umschalten funktioniert auch ohne JavaScript.
- **Immersive 3D:** echte WebGL-Szene (Demo-Tischleuchte aus Geometrie, eigene Shader, ca. 17 KB, keine Bibliothek), lädt erst auf Klick. Bedienung per Maus, Touch (waagerecht drehen, zwei Finger zoomen, senkrecht scrollt die Seite), Tastatur (als Schieberegler) und sichtbare Buttons. Drei Detailpunkte; der Dimmer auf der Rückseite ist erst nach dem Drehen sichtbar. Ohne WebGL bleibt ein gerendertes Standbild mit denselben Details stehen.
- **Hosting oder eigene Bereitstellung** vor den Monatsangeboten, als Weggabelung ohne Preis.
- **Core 27 €, Service 73 €, Focus 137 € pro Monat** mit Zeitbudget-Balken (0 / 30 / 75 Minuten), Umfang zum Aufklappen und gemeinsamen Regeln (keine Übertragung, separate Leistungen, externe Gebühren, § 19 UStG).
- FAQ (7 Fragen) wortgleich im JSON-LD; JSON-LD mit vier Website-Angeboten (ohne Preis) und drei Monatsangeboten (mit Preis).
- Kontaktübergabe für alle Angebote (`kontakt.html?paket=…`), alte Werte (`fundament`, `auftritt`, `wirkung`) werden auf die neuen Angebote abgebildet.

**Entfernt:** Fundament/Auftritt/Wirkung samt Untertiteln, Schichten-Layout, Vergleichstabelle, Kundenportal-Abschnitt, GEO-/KI-Sichtbarkeits-Leistungen, Abschnitt „Transparent von Anfang an“ (Domain-Übernahme im ersten Jahr, Rechtstexte).

**Auf anderen Seiten (nur Folgeänderungen):** Startseite – Teaser „Weiterentwicklung“ ohne GEO-Versprechen und mit Link auf Focus, Leistungskatalog im JSON-LD auf die neuen Angebote; Kontakt-Vorbelegung in `main.js`; Cache-Version `?v=20261213` auf allen Seiten. Der alte Leistungsblock in `style.css` ist entfernt (eigene `leistungen.css`).

**Tests (lokal, nginx mit Produktionskonfiguration, Google Chrome):** html-validate bestanden · Inhaltsprüfung 189/189 · HTTP-Tests 186/186 · Browser-Tests 253/253 (u. a. Angebotswahl per Maus, Tastatur und Touch, Details, Dynamik-Umschalter per Tastatur, 3D per Maus/Touch/Tastatur/Buttons, senkrechtes Wischen über der Szene scrollt die Seite, WebGL deaktiviert, reduzierte Bewegung, alte Sprungmarken, Kontaktübergabe, kein Overflow, keine Konsolenfehler) · Lighthouse Leistungsseite mobil und Desktop: Performance, Barrierefreiheit, Best Practices je 100.

**Nicht getestet:** echte Geräte (iOS Safari, Android Chrome), Firefox, GPU-Hardware (lokal nur Software-Rendering), Bildschirmleser.

**Offen:** Domain-Übernahme im ersten Jahr steht nicht mehr auf der Seite – bei Bedarf wieder ergänzen. Ob die Hilfe bei der eigenen Bereitstellung berechnet wird, ist nicht angegeben. Die Umsatzsteuer-Angabe weiterhin von der Steuerberatung bestätigen lassen.
