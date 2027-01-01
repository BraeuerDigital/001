# Leistungsseite – Release-Kandidat 02.01.2027

## Freigabestatus

Basis: die persönlich abgenommene HTML-Vorschau „Hinter dem Klick“ vom 23.12.2026 (unverändert unter `docs/abnahme/leistungen-3d.html`). Das neue `leistungen.html` ist die für die bestehende Site integrierte Fassung. Dieser Branch ist noch **nicht** produktiv veröffentlicht. Kein automatischer Versand, kein neuer Anbieter, kein Tracking. Das bestehende Kontaktseiten-Design bleibt bis zur gesonderten Überarbeitung erhalten.

## Kundenweg

- Jedes der vier Website- und drei Monatsangebote hat eine direkte Anfrage zur separaten `kontakt.html#contact-form`; ein fester, erlaubter Paketparameter befüllt die vorhandene editierbare Nachricht. Die Vormerkung ist unabhängig davon.
- Die drei Schritte der optionalen Projektnotiz bleiben erhalten. Nur die ausdrücklich gewählte Aktion „Mit Projektnotiz zur Kontaktseite“ legt den Text im selben Browser-Tab ab. Dort wird er einmal gelesen, auf Länge und Alter (15 Minuten) geprüft und aus dem Sitzungsspeicher entfernt. Der Text erscheint nie in einer URL oder in einem Netzwerkrequest. Das Kontaktformular bereitet wie zuvor eine E-Mail im Gerät des Besuchers vor; kein Versand wurde getestet oder aktiviert.
- Bei blockiertem Sitzungsspeicher bleibt der Notiztext auf der Leistungsseite kopierbar. Ohne JavaScript sind Paketumfang und Kontaktlinks erreichbar; das Kontaktformular bietet einen direkten E-Mail-Link statt ungewollter Datenübermittlung.

## SEO und GEO

- Für die Leistungseite: spezifischer Seitentitel und Beschreibung, kanonische URL und konsistente OpenGraph-Daten; Hauptdomain durch bestehende Hostregeln indexierbar, andere Hosts nicht.
- Anbieter, Webdesign-Standort und tatsächlicher Einsatzbereich aus der bestehenden eigenen Website; vier klar unterscheidbare Pakete, drei Monatspreise, klare Abgrenzung von Website-Erstellung, Hosting und individuellem Angebot. Elf kurze FAQs mit echten Antworten, keine erfundenen Bewertungen/Projekte oder Preisversprechen.
- Vorhandene Service-/Offer-Daten bleiben konsistent, FAQ exakt aus sichtbarem Text, Anbieter-Referenz, WebPage und BreadcrumbList ergänzt. Sitemap und alte Sprungmarken bleiben gültig. Anbieter- und Preisangaben nicht nur in Grafik oder JavaScript.
- 20 lokale GEO-Fragen als reproduzierbare Textprüfungen, keine Behauptung über tatsächliche Erwähnungen in ChatGPT, Gemini oder anderen Suchsystemen.
- Primärquellen: [Google AI-Optimierungsleitfaden](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [Google zu Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals). Keine künstlichen Schlüsselwortseiten oder unnötigen GEO-Spezialdateien; keine Rankinggarantie.

## Technische Sicherheit

- Bestehende strikte CSP (kein unsafe-inline/unsafe-eval), X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy und COOP bleiben unangetastet. Alle CSS-/JS-/Font-/Bild-Dateien lokal, exakte Schriften aus dem Repo samt bestehenden Lizenzen. Dynamische Styles nur durch CSSOM, keine HTML-Injektion von Freitext. Keine fremden Bibliotheken oder neuen Netzwerkziele.
- Feste Paket-Allowlist, keine Freitexte in URL/Access-Logs, Kontaktformular ohne JS deaktiviert; Datenschutzhinweis erklärt den tatsächlichen lokalen Ablauf. Die Docker-Allowlist liefert Doku und Abnahme nicht aus. Die Noindex-Regel für den Sliplane-Testhost wird nicht gelockert.
- Live-Baseline vor Deployment: Hauptdomain und Sliplane-Testhost lieferten HTTPS 200 sowie die bestehenden Header; nur Testhost mit X-Robots-Tag noindex, nofollow. Das bestätigt nicht den neuen Release. Kein HSTS-Zwang neu aktiviert: Edge/Weiterleitungen und Domainabdeckung vor eventueller HSTS-Änderung separat bestätigen.

## Lokale Qualitätsmessung

Lighthouse 13.8.0, Chromium, lokaler HTTP-Testserver mit der bestehenden CSP. Labormessung, keine Felddaten und keine externe Suchindexprüfung. Die ursprüngliche Flugbahn verursachte bei Initialisierung Layoutsprünge und wiederholte teure SVG-Geometrieabfragen. Jetzt bleibt die Ebene in derselben Geometrie, die Kurven starten weiterhin erst nach dem Hero und werden analytisch abgetastet. Schriften werden vorgeladen; Seidenbild in responsiver Größe.

| Kategorie | Mobil vorher | Mobil nachher | Desktop vorher | Desktop nachher |
|---|---:|---:|---:|---:|
| Performance | 73 | 91 | 84 | 100 |
| Accessibility | 100 | 100 | 100 | 100 |
| Best Practices | 100 | 100 | 100 | 100 |
| SEO | 100 | 100 | 100 | 100 |
| CLS | 0,156 | 0,0004 | 0,327 | 0,0001 |
| Total Blocking Time | 640 ms | 200 ms | 40 ms | 0 ms |
| LCP | 2,6 s | 2,7 s | 0,6 s | 0,6 s |

Mobiler LCP ist in dieser Labormessung knapp über 2,5 s; auf dem realen Host mit Komprimierung und Cache erneut prüfen. Kein pauschales Versprechen auf 100/100 für reale Geräte. Realer Safari/iPhone, echte Felddaten, Rich Results Live-Test, Search Console und tatsächliche KI-Zitation sind noch nicht verifiziert.

## Vor Livegang

1. Gesamt-CI des exakt neuen Branches abwarten (Docker/HTTP, Browser, HTML-Validierung, Lighthouse); keine Tests deaktivieren.
2. Persönliche Freigabe zur Veröffentlichung, dann den Branch kontrolliert nach main übernehmen. Kein Livegang aus der Offline-Abnahme.
3. Hauptdomain: HTTPS, Header, 404/alte Links, echte Kontaktweiterleitung ohne echten Versand, canonical/robots/sitemap und mobile Darstellung prüfen. Search Console nach tatsächlichem Go-live kontrollieren. Kontaktseiten-Redesign folgt als eigenes Arbeitspaket.

### Durchgeführte lokale Prüfungen

258 Inhaltsprüfungen und 58 SEO/GEO/Sicherheitsprüfungen bestanden; HTML-Validierung aller Root-Seiten fehlerfrei. Allgemeine Browser-Checks aller Seiten an drei Viewports ohne gemeldete Fehler; danach 260 gezielte Browserprüfungen für Leistungsseite und Kontakt an fünf Breiten ohne gemeldete Fehler bis zum No-JS-Test. Der No-JS-Test deckte instabiles Smooth-Scrolling auf; die Rückfall-CSS schaltet es nun aus. Der erneute No-JS-Check und echte emulierte Touch-Gesten waren erfolgreich. Gesamt-CI muss auf dem neuen Stand vollständig laufen. Die lokale Serverprüfung nutzt die CSP, ersetzt aber nicht Docker oder den echten HTTPS-Host.
