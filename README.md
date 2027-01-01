# bräuer.digital

Website von **bräuer.digital** – Webdesign & digitale Lösungen. *Dein Auftritt. Deine Wirkung.*

Statische Website in reinem HTML, CSS und JavaScript: kein Build-Schritt, keine Laufzeit-Abhängigkeiten, keine Cookies, keine Drittanbieter-Requests. Produktiv ausgeliefert von einem schlanken nginx-Container auf **Sliplane**, davor optional **Cloudflare**.

| Dokument | Inhalt |
|---|---|
| [Release-Kandidat Leistungsseite 02.01.2027](docs/LEISTUNGSSEITE-RELEASE-2027.md) | Kontaktübergabe, SEO/GEO, Sicherheit und Messwerte |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Schritt-für-Schritt: Sliplane, Domain, Cloudflare, Rollback |
| [PRODUCTION-CHECKLIST.md](PRODUCTION-CHECKLIST.md) | Go-Live-Checkliste zum Abhaken |
| [MIGRATION-REPORT.md](MIGRATION-REPORT.md) | Was geändert wurde, Testergebnisse, offene Punkte |
| [docs/DATENSCHUTZ-ENTWURF.md](docs/DATENSCHUTZ-ENTWURF.md) | Entwurf der Hosting-Abschnitte für die Datenschutzerklärung (rechtlich zu prüfen) |
| [docs/LEISTUNGEN-2026-12.md](docs/LEISTUNGEN-2026-12.md) | Neue Leistungsstruktur (Fundament, Auftritt, Wirkung): Änderungen, Tests, offene Punkte |

## Struktur

```
├── index.html, leistungen.html, ueber-mich.html, kontakt.html,
│   impressum.html, datenschutz.html, 404.html     Seiten
├── robots.txt, sitemap.xml, favicon.png, apple-touch-icon.png
├── assets/
│   ├── css/style.css      Designsystem (Farben als CSS-Variablen)
│   ├── css/leistungen-2027.css + leistungen-noscript.css: bestätigte Leistungsseite
│   ├── js/main.js         Menü, Header, Reveal, Schnellkontakt, Kontaktformular
│   ├── js/leistungen-2027.js   Leistungsseite: vier Demos, Projektnotiz, Kontaktübergabe
│   ├── js/atelier-model.js  Legacy-Viewer (für Rollback erhalten, nicht von der neuen Seite geladen)
│   ├── img/               Bilder (WebP, OG-Bild als JPG)
│   └── fonts/             Inter / Inter Display, lokal als WOFF2 (+ WOFF als Rückfall; SIL OFL, Lizenz liegt bei)
├── Dockerfile             nginx-unprivileged (Non-Root, Port 8080)
├── .dockerignore          Allowlist: nur öffentliche Dateien kommen ins Image
├── nginx/
│   ├── default.conf       Server: Caching, 404, Redirects, Health-Check, Logs
│   └── security-headers.conf  CSP und weitere Sicherheits-Header
├── scripts/smoke-test.sh  HTTP-Tests gegen den laufenden Container
├── tests/content-check.mjs Inhaltsprüfung: Preise, JSON-LD, FAQ, keine Altangebote (ohne Abhängigkeiten)
├── tests/browser.mjs      Playwright-Browser-Tests (5 Breiten für Leistungsseite)
├── tests/seo-geo-security.mjs  SEO/GEO- und statische Sicherheitsprüfungen
├── .github/workflows/ci.yml  CI: Build + alle Tests bei jedem Push (kein Deployment)
├── CNAME, .nojekyll       nur für GitHub Pages (Rückfalloption, siehe DEPLOYMENT.md)
└── package.json           nur lokale Vorschau ohne Docker
```

Ins Docker-Image gelangen ausschließlich die Seiten, `robots.txt`, `sitemap.xml`, die Icons und `assets/`. Dokumentation, Konfiguration, Tests und `.git` sind nie öffentlich über den Container erreichbar.

## Lokal entwickeln

**Mit Docker (entspricht exakt Produktion):**

```bash
docker build -t braeuer-digital .
docker run --rm -p 8080:8080 braeuer-digital
# → http://localhost:8080   Health-Check: http://localhost:8080/health
bash scripts/smoke-test.sh            # HTTP-Tests gegen den laufenden Container
```

**Inhalts- und SEO/GEO/Sicherheitsprüfung (nur Node.js):** `node tests/content-check.mjs && node tests/seo-geo-security.mjs`

**Browser-Tests (optional, braucht Node.js):**

```bash
npm install --prefix tests --no-save playwright && (cd tests && npx playwright install chromium)
BASE=http://localhost:8080 node tests/browser.mjs   # Screenshots in tests/screenshots/
# Mit vorhandenem Chrome statt Playwright-Download: CHROME_PATH=/pfad/zu/chrome BASE=… node tests/browser.mjs
```

**Ohne Docker (schnelle Vorschau, ohne Produktions-Header):** `npm start` oder `python3 -m http.server 8000`.

Jeder Push auf `main` oder `sliplane` sowie jeder Pull Request startet automatisch die CI (Reiter *Actions* auf GitHub): Docker-Build, HTTP-Tests, Browser-Tests, Lighthouse. Screenshots und Lighthouse-Berichte liegen dort als Artefakt.

## Inhalte ändern

- **Texte:** direkt in der jeweiligen `.html`-Datei. Header und Footer sind in jeder Seite enthalten; bei Änderungen an Navigation/Footer alle Seiten anpassen.
- **CSS oder JS geändert?** In **allen** HTML-Dateien die Versionsnummer `?v=…` (aktuell `?v=20261213`) auf das aktuelle Datum setzen (Suchen & Ersetzen). Sonst sehen Besucher bis zu einen Tag lang die alte Datei aus dem Cache.
- **Monatspreise ändern** (Core, Service, Focus): in `leistungen.html` an allen Stellen anpassen – Angebot (`.bd-care__price` in `.bd-care__card`), FAQ „Was kosten Hosting und Betreuung im Monat?“, Meta-/OG-Beschreibung, JSON-LD (`offers.price`) und die Schnellantwort „Was kostet es monatlich?“ (ab 27 € / ab 73 €) – außerdem `PLANS` in `tests/content-check.mjs`. `node tests/content-check.mjs` meldet jede vergessene Stelle.
- **FAQ ändern:** Frage/Antwort im HTML **und** wortgleich im JSON-LD (`FAQPage`) anpassen. Die Inhaltsprüfung vergleicht beides.
- **Kundenportal:** wird auf der Leistungsseite bewusst nicht beworben (nur „Kein Kundenportal“ bei Core). Erst wenn es einsatzbereit ist, Texte ergänzen und die Regel „Kundenportal nicht als verfügbar beworben“ in `tests/content-check.mjs` anpassen.
- **Website-Angebote** (Kompakt, Präsenz, Dynamik, 3D-Erlebnis): ohne Projektpreise – Interessierte bekommen ein individuelles Angebot. Die Texte und Demos stehen in `leistungen.html`; die Darstellungslogik ist in `assets/js/leistungen-2027.js`.
- **Webdesign-Demos ändern:** Die vier Szenen und das CSS-3D-Modell sind in der neuen Leistungsseite lokal integriert. [Release-Notiz](docs/LEISTUNGSSEITE-RELEASE-2027.md) und unveränderte [Abnahme](docs/abnahme/leistungen-3d.html) sind Referenzen; die ältere Atelier-Dokumentation dient nur der Historie.
- **Alte Sprungmarken** (`#fundament`, `#auftritt`, `#wirkung`, `#umfang-…`, `#kundenportal`, `#vergleich`, `#kosten`, `#betreuung`) sind als unsichtbare Aliase in `leistungen.html` erhalten – nicht löschen, solange alte Links im Umlauf sind.
- **Bilder austauschen:** Für Header-Logo, Footer-Logo, Slogan und Wasserzeichen gibt es verkleinerte Varianten (`-380`, `-500`, `-700`, `-1120` im Dateinamen), die per `srcset` ausgeliefert werden. Wird eines dieser Bilder ersetzt, die Varianten neu erzeugen oder das `srcset`-Attribut entfernen – sonst zeigen manche Geräte noch das alte Bild. Die Hero-Bilder haben bewusst keine Varianten: Durch `object-fit: cover` werden sie auch auf Smartphones breiter als der Bildschirm dargestellt, kleinere Dateien wären dort unscharf.
- **Schnellkontakt-Leiste** (Anrufen / WhatsApp): Nummern oben in `assets/js/main.js` unter `CONFIG`. Leer lassen = Leiste bleibt aus.
- **Neue Seite:** HTML-Datei anlegen (bestehende Seite als Vorlage), in `sitemap.xml` eintragen, Canonical/OG-URL anpassen, BreadcrumbList im JSON-LD ergänzen.
- **Keine Inline-Skripte oder `style="…"`-Attribute** verwenden – die Content-Security-Policy blockiert sie. Styles gehören in `style.css`, Skripte in `main.js`. Die CI prüft das.
- **Rechtstexte** (Impressum, Datenschutz) nur nach rechtlicher Prüfung ändern.

## Sicherheit und Datenschutz (Kurzfassung)

- Container läuft ohne Root-Rechte, nur lesend, ohne Volumes, ohne Secrets.
- Strikte Content-Security-Policy (`'self'`), `nosniff`, `X-Frame-Options: DENY`, Referrer-/Permissions-Policy.
- Access-Logs enthalten nur gekürzte IP-Adressen und keine Query-Strings.
- HSTS ist vorbereitet, aber bewusst noch **aus** – Aktivierung siehe PRODUCTION-CHECKLIST.md.
- Keine Zugangsdaten im Repository. Niemals `.env`-Dateien, Tokens oder Passwörter committen.

## Spätere Erweiterungen

### Umami Analytics (noch nicht aktiv)

Umami wird später als eigener Sliplane-Service mit PostgreSQL betrieben. Erst wenn dieser läuft, die Website-ID in Umami angelegt **und die Datenschutzerklärung angepasst** ist:

1. In jede HTML-Datei vor `</head>` einfügen (Werte aus Umami übernehmen):
   ```html
   <script defer src="https://<UMAMI-DOMAIN>/script.js" data-website-id="<WEBSITE-ID-AUS-UMAMI>"></script>
   ```
   Die Website-ID ist öffentlich und kein Geheimnis. API-Tokens oder Passwörter gehören **nie** ins Frontend, sondern nur in serverseitige Anwendungen (z. B. das Kundenportal) als Sliplane-Secret.
2. In `nginx/security-headers.conf` die Umami-Origin ergänzen: `script-src 'self' https://<UMAMI-DOMAIN>` und `connect-src 'self' https://<UMAMI-DOMAIN>`.
3. Pushen, CI abwarten, auf der Live-Seite in den Browser-Entwicklertools prüfen, dass keine CSP-Fehler auftreten.

### Kundenportal (dashboard.braeuer.digital)

Wird eine **eigenständige Anwendung** als eigener Sliplane-Service mit eigener Subdomain, eigener Authentifizierung und eigener Datenbank. Diese Website bleibt davon technisch getrennt (keine gemeinsamen Cookies, kein Login hier). Ein Link „Kundenlogin“ wird erst gesetzt, wenn das Portal produktiv ist. HSTS auf dieser Website wird bewusst ohne `includeSubDomains` gesetzt, damit neue Subdomains unabhängig eingerichtet werden können.
