# Migrationsbericht: GitHub Pages → Sliplane

Stand: 10.12.2026 · Branch `sliplane` · Ausgangsstand (Rollback): `main` @ `663816a`

## 1. Ursprüngliche Architektur

- Statische Website, 7 HTML-Seiten, 1 CSS-Datei (19 KB), 1 JS-Datei (2 KB), 12 Bilder (WebP/JPG, zusammen 880 KB), 6 lokale Schriftdateien (Inter, WOFF, OFL-lizenziert).
- Keine Build-Tools, keine npm-Abhängigkeiten (`package.json` nur für lokale Vorschau), keine Drittanbieter-Requests, keine Cookies, kein Tracking.
- Hosting: **GitHub Pages** (Legacy-Build aus `main`, Root), Custom Domain über `CNAME`, `.nojekyll`.
- DNS: Cloudflare, **ohne Proxy** (A-Records auf GitHub-IPs, `www` → `braeuerdigital.github.io`).
- Keine GitHub-Actions-Workflows vorhanden.
- Git-Historie (156 Commits) enthält ältere Astro- und Shop-Versionen der Website (`src/*.astro`, `pages/*/index.html`, `ueber-mich/index.html`). **Keine Zugangsdaten, `.env`-Dateien, Schlüssel oder Tokens** in der Historie gefunden (alle jemals eingecheckten Dateinamen geprüft, aktuelle Dateien inhaltlich durchsucht).
- Keine Shopify-Skripte oder -Verweise mehr im Code, keine `github.io`-URLs, kein Mixed Content.

## 2. Neue Architektur

```
GitHub (main) ──▶ Sliplane-Build (Dockerfile) ──▶ nginx-unprivileged 1.30.6 / Alpine 3.24
                                                   Non-Root (UID 101) · Port 8080 · /health
Besucher ──▶ Cloudflare (DNS, optional Proxy) ──▶ Sliplane (HTTPS) ──▶ Container
```

- **Warum nginx:** reine statische Seite, kein serverseitiger Code nötig. nginx ist ressourcenschonend (Image 61 MB, Start < 1 s) und braucht keine Laufzeit wie Node.
- **Warum `nginx-unprivileged`:** offizielles Image von NGINX Inc., läuft ab Werk nicht als root und lauscht auf 8080. Version fest gepinnt (Stable-Zweig).
- GitHub Pages bleibt als Rückfalloption unverändert aktiv. `CNAME`/`.nojekyll` bleiben im Repo, landen aber nicht im Image.
- CI auf GitHub Actions testet bei jedem Push den gebauten Container. **Kein** zweites Deployment-System: Sliplane baut selbst.

## 3. Dateien

**Neu**

| Datei | Zweck |
|---|---|
| `Dockerfile` | Produktions-Image, Allowlist-Kopie der öffentlichen Dateien, HEALTHCHECK |
| `.dockerignore` | Allowlist: nur Seiten, Icons, robots/sitemap, `assets/` |
| `nginx/default.conf` | Server-Konfiguration (Cache, gzip, 404, Redirects, Health, Logs, noindex) |
| `nginx/security-headers.conf` | CSP und Sicherheits-Header, HSTS vorbereitet (aus) |
| `scripts/smoke-test.sh` | 166 HTTP-Prüfungen gegen den laufenden Container |
| `tests/browser.mjs` | Playwright-Tests: 7 Seiten × 3 Viewports, Menü, Tastatur, Formular, reduzierte Bewegung |
| `.github/workflows/ci.yml` | CI: Validierung, Docker-Build, alle Tests, Lighthouse |
| `.htmlvalidate.json` | Konfiguration HTML-Validator |
| `DEPLOYMENT.md`, `PRODUCTION-CHECKLIST.md`, `MIGRATION-REPORT.md` | Dokumentation |
| `docs/DATENSCHUTZ-ENTWURF.md` | Entwurf Hosting-Abschnitte Datenschutz (rechtlich zu prüfen) |

**Geändert**

| Datei | Änderung |
|---|---|
| alle 7 HTML-Seiten | Inline-Skript (Jahreszahl) und Inline-Styles entfernt (CSP); `?v=20261210` an CSS/JS; `defer` am Skript; `<!DOCTYPE html>`; `type="button"` am Menü-Button; Footer-Überschriften `h3` → `h2` (korrekte Hierarchie, Optik unverändert); `og:image:width/height/alt` |
| `index.html` | JSON-LD erweitert (ProfessionalService mit Adresse, Telefon, Gründerin, Einzugsgebiet, Leistungskatalog + WebSite); Meta-Description um Bad Schussenried/Oberschwaben ergänzt; Teaser-Links springen direkt zur jeweiligen Leistung; `&` im Titel korrekt kodiert |
| `leistungen.html` | IDs `#websites`, `#online-shops`, `#betreuung`; `<aside>` → `<div>` (waren fälschlich unbenannte Landmarks); JSON-LD Service ×3 + BreadcrumbList |
| `kontakt.html` | `type="text"` am Namensfeld; Telefonnummer mit geschützten Leerzeichen; Inline-Styles → CSS-Klassen |
| `ueber-mich.html`, `impressum.html`, `datenschutz.html` | JSON-LD BreadcrumbList; Inline-Style → Klasse. **Rechtstexte inhaltlich unverändert.** |
| `assets/css/style.css` | ~1,5 KB nachweislich ungenutzter Regeln entfernt (`.svc`, `.chap`, `.fade-top`, `.ph`, `.costs dl/dt/dd`, `.klar-grid.three`); Klassen für frühere Inline-Styles; `scroll-margin-top` für Sprungziele |
| `assets/js/main.js` | lesbar formatiert, gleiches Verhalten; Jahreszahl (statt Inline-Skript); Scroll-Handler über `requestAnimationFrame`; Escape gibt Fokus an Menü-Button zurück; offenes Menü schließt beim Wechsel auf Desktop-Breite; WhatsApp-Link `noreferrer` |
| `.gitignore` | Testartefakte, `.env*`, Schlüsseldateien |
| `README.md` | neu geschrieben (Struktur, lokale Entwicklung, Umami/Portal-Vorbereitung) |

**Entfernt:** keine Dateien. Nur ungenutzte CSS-Regeln (s. o.).

**Bewusst nicht geändert:** Texte, Preise/Leistungsversprechen, Unternehmensdaten, Impressum, Datenschutzerklärung, Seitentitel (von dir am 01.11. überarbeitet), Design, Schriften, Bilder, URLs.

## 4. Sicherheit

- Content-Security-Policy **durchgesetzt** (nicht nur Report-Only): `default-src 'self'`, kein `unsafe-inline`, `frame-ancestors 'none'`, `object-src 'none'`. Vorher in Chromium gegen alle Seiten in 3 Viewports getestet: **keine CSP-Verstöße**.
- `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `server_tokens off`.
- HSTS vorbereitet, **nicht aktiv**, ohne `includeSubDomains`/`preload`.
- Container: Non-Root, im Test read-only und ohne Linux-Capabilities lauffähig, keine Volumes, kein Docker-Socket, keine Secrets, keine Environment Variables nötig.
- Nur GET/HEAD erlaubt (sonst 405). Versteckte Dateien und typische Konfig-/Doku-Endungen liefern 404. Keine Verzeichnislisten.
- Testdomain/Fremd-Hosts erhalten `X-Robots-Tag: noindex, nofollow`.
- Access-Logs: IP gekürzt, ohne Query-String (getestet: E-Mail-Adresse in der URL erscheint nicht im Log).
- Externe Links mit `rel="noopener"` bzw. `noopener noreferrer`.

## 5. Performance

- gzip auch hinter Reverse Proxy (`gzip_proxied any`) – ohne diese Einstellung hätte nginx hinter Sliplane gar nicht komprimiert.
- Cache-Control: HTML `no-cache` (mit ETag-Revalidierung), CSS/JS 1 Tag + Versionsparameter, Bilder 30 Tage, Schriften 1 Jahr `immutable`, robots/sitemap 1 Stunde.
- Skript mit `defer`, Scroll-Handler gedrosselt, Hero-Bild bereits mit `fetchpriority="high"`, alle Bilder mit `width`/`height`, Bilder unterhalb des sichtbaren Bereichs bereits `loading="lazy"`, Schriften lokal mit `font-display: swap` und Preload.
- `prefers-reduced-motion` war schon umgesetzt und ist jetzt per Test abgesichert.

## 6. SEO / Local SEO / GEO

- Strukturierte Daten nur aus vorhandenen, wahren Angaben (Impressum, Seitentexte): `ProfessionalService` (Name, Alternativnamen, Adresse, Telefon, E-Mail, Gründerin, Slogan, Einzugsgebiet Bad Schussenried, Bad Buchau, Bad Saulgau, Biberach an der Riß, Ravensburg, Oberschwaben, Baden-Württemberg, Deutschland), `WebSite`, 3× `Service`, `BreadcrumbList` auf allen Unterseiten. Keine Bewertungen, Öffnungszeiten oder Koordinaten erfunden.
- Canonicals, Sitemap, robots.txt waren korrekt und bleiben unverändert.
- Alte URLs aus früheren Versionen (`/ueber-mich/`, `/pages/contact/`, `/pages/leistungen/`, `/pages/ablauf/`, `/pages/uber-mich/`) → **301** auf die aktuellen Seiten. URLs ohne `.html` (`/kontakt`, wie bei GitHub Pages erreichbar) → 301 auf `.html`.
- `www` und `bräuer.digital` → 301 auf `https://braeuer.digital` (sobald in Sliplane eingetragen).
- Duplicate Content: Testdomain `noindex` + Canonicals auf Hauptdomain. GitHub Pages leitet `braeuerdigital.github.io/001` ohnehin auf die Custom Domain.

## 7. Tests – tatsächlich durchgeführt

Alle Tests liefen auf **GitHub Actions (ubuntu-24.04) gegen den tatsächlich gebauten Docker-Container**, weil auf dem lokalen Mac weder Docker noch Node noch die Xcode Command Line Tools (git) installiert sind.

| Test | Ergebnis |
|---|---|
| HTML-Validierung (html-validate 11.28, Regelwerk „recommended“), alle 7 Seiten | **bestanden** (nach Korrektur von 14 Befunden, s. Abschnitt 3) |
| JS-Syntax (`node --check`) | **bestanden** |
| JSON-LD parsebar, keine Inline-Skripte/-Styles | **bestanden** |
| Docker-Build | **bestanden**, Image 61,3 MB |
| `nginx -t` im Container | **bestanden** |
| Container als Non-Root, read-only, ohne Capabilities | **bestanden** (`uid=101(nginx)`) |
| Image enthält keine Doku/Konfig/Tests | **bestanden** |
| Docker-HEALTHCHECK | **healthy** |
| HTTP-Smoke-Tests (Health, 7 Seiten, MIME-Types, Sicherheits-Header, Cache-Control, gzip, 404, 405, gesperrte Pfade, 11 Weiterleitungen, noindex-Logik, alle internen Links/Assets, Sitemap-URLs) | **166 / 166 bestanden** |
| Log-Anonymisierung (gekürzte IP, kein Query-String im Log) | **bestanden** |
| Browser-Tests Playwright/Chromium: 7 Seiten × mobil 390 px / Tablet 768 px / Desktop 1440 px – Status, kein horizontaler Overflow, alle Bilder geladen und mit alt/width/height, genau eine h1, Reveal-Animationen, **keine Konsolen-/CSP-/Netzwerkfehler**; Hamburger-Menü, Escape, Fokus-Rückgabe, Skip-Link, Fokusrahmen, Schnellkontakt-Leiste; Kontaktformular (Labels, Pflichtfelder, keine Datenübertragung); `prefers-reduced-motion` | **199 / 199 bestanden** |
| Lighthouse 13.8 (mobil + Desktop, 6 Seiten) | siehe Abschnitt 8 |

Screenshots aller Seiten/Viewports und die Lighthouse-HTML-Berichte liegen im CI-Lauf als Artefakt `test-artefakte` (14 Tage).

**Nicht getestet:**
- Lokaler Docker-Lauf auf deinem Mac (Docker nicht installiert) – ersetzt durch CI.
- Echte Sliplane-Umgebung, echte Domain, Cloudflare-Proxy, Zertifikat, Host-Header-Verhalten hinter Sliplane – erst nach dem Anlegen des Service möglich (Checkliste B–D).
- Echte Geräte (iOS Safari, Android) und Firefox/Safari – nur Chromium automatisiert.
- Tatsächliches Öffnen des Mailprogramms durch das Kontaktformular (headless nicht möglich; geprüft wurde, dass keine Daten übertragen werden und kein Fehler auftritt).
- Lighthouse-Werte stammen von `localhost` auf einem CI-Runner – reale Werte über Sliplane/Cloudflare können abweichen.

## 8. Lighthouse

Lighthouse 13.8.0 auf einem GitHub-Actions-Runner gegen den Container (CI-Lauf 48656353331). Performance/Accessibility/Best Practices über `localhost:8080`. SEO separat über den lokal aufgelösten Host `braeuer.digital`, weil alle anderen Hosts absichtlich `noindex` erhalten. Mobil = Lighthouse-Standard (simuliertes Mittelklasse-Smartphone, gedrosseltes Netz). **Laborwerte, keine Felddaten.**

| Seite | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Start – mobil | 96 | 100 | 100 | 100 | 2,6 s | 0 | 90 ms |
| Start – Desktop | 100 | 100 | 100 | 100 | 0,6 s | 0 | 0 ms |
| Leistungen – mobil | 100 | 100 | 100 | 100 | 1,7 s | 0 | 0 ms |
| Leistungen – Desktop | 100 | 100 | 100 | 100 | 0,4 s | 0 | 0 ms |
| Über mich – mobil | 96 | 100 | 100 | 100 | 2,7 s | 0 | 0 ms |
| Über mich – Desktop | 100 | 100 | 100 | 100 | 0,6 s | 0 | 0 ms |
| Kontakt – mobil | 99 | 100 | 100 | 100 | 2,0 s | 0 | 0 ms |
| Kontakt – Desktop | 100 | 100 | 100 | 100 | 0,4 s | 0 | 0 ms |
| Impressum – mobil / Desktop | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 0,8 / 0,2 s | 0 | 0 ms |
| Datenschutz – mobil / Desktop | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 0,8 / 0,3 s | 0 | 0 ms |

**Verlauf:** Im ersten Messlauf lag die Startseite mobil bei **85** (TBT 460 ms). Ursache laut Lighthouse: Beim Laden erzwang `main.js` einen Reflow von 137 ms (Parallax-Berechnung per `getBoundingClientRect`). Die Berechnung läuft jetzt erst beim ersten Scrollen, das Ergebnis ist **96** (TBT 90 ms).

**Verbleibende Hinweise von Lighthouse:** Das Slogan-Bild (`slogan.webp`, 1400 × 168 px, 90 KB) wird mobil nur ca. 577 px breit angezeigt. Eine kleinere Variante würde ca. 75 KB sparen. Die Hero-Bilder sind das LCP-Element. Eine `srcset`-Variante für Smartphones könnte das mobile LCP (2,6–2,7 s) weiter senken.


## 9. Offene Punkte

**Rechtlich (Freigabe durch dich/Kanzlei nötig) – Blocker für den Domain-Umzug:**
1. Datenschutzerklärung: Hosting-Abschnitt am 11.12.2026 auf Sliplane (Deutschland, AVV akzeptiert), Cloudflare (DNS) und Namecheap (Registrierung) umgestellt. Rechtliche Prüfung durch die Kanzlei empfohlen. **Wird der Cloudflare-Proxy aktiviert, muss der Cloudflare-Absatz erweitert werden** (dann laufen alle Seitenaufrufe inkl. IP über Cloudflare).
2. AVV/DPA mit Sliplane und Cloudflare, Rechenzentrumsstandort von Server L, Log-Speicherdauer, Drittlandübermittlung Cloudflare.
3. Ob Proton Mail in der Datenschutzerklärung genannt werden soll.

**Technisch / manuell:**
4. Sliplane-Service anlegen, Domain umstellen (DEPLOYMENT.md).
5. `bräuer.digital` liefert derzeit NXDOMAIN – Registrierung/DNS klären.
6. HSTS nach stabilem Betrieb aktivieren (Checkliste E).
7. GitHub Pages nach Freigabe abschalten, dann `CNAME`/`.nojekyll` löschen.
8. DNSSEC bei Namecheap aktivieren (DS-Record von Cloudflare).

**Empfehlungen, bewusst nicht umgesetzt:**
- **Schriften als WOFF2** statt WOFF (ca. 25–30 % kleiner). Nicht umgesetzt, weil lokal keine Konvertierungswerkzeuge verfügbar waren und ein Austausch gegen andere Inter-Versionen die Typografie minimal verändern könnte.
- **Kleinere Bildvarianten** (`srcset`, ggf. AVIF) für Hero- und Slogan-Bild – siehe Lighthouse-Hinweise in Abschnitt 8. Nicht umgesetzt, weil lokal kein WebP-Encoder verfügbar war und Bildqualität nur mit visueller Kontrolle verändert werden sollte. Die Ziele (Performance ≥ 90) sind auch ohne erreicht.
- Das Briefing nennt eine Serifenschrift für Überschriften. Die aktuelle Website nutzt durchgehend Inter Display. Gemäß „Design bewahren“ unverändert gelassen.
- Header/Footer sind in jeder HTML-Datei dupliziert. Ein Template-System würde einen Build-Schritt einführen. Bei 7 Seiten bewusst vermieden (kein Overengineering).
- Solange GitHub Pages aus `main` veröffentlicht, sind dort auch `README.md`, `Dockerfile`, `nginx/…` unter braeuer.digital abrufbar (öffentliches Repo, keine Geheimnisse). Erledigt sich mit dem DNS-Umzug bzw. der Pages-Abschaltung.

## 10. Rollback-Strategie

- **Code:** Ausgangsstand `663816a` (`main` vor der Migration). Der PR lässt sich auf GitHub mit einem Klick zurücknehmen (*Revert*).
- **Hosting:** Solange GitHub Pages aktiv ist, reicht es, die Cloudflare-DNS-Einträge auf GitHub zurückzusetzen (DEPLOYMENT.md Schritt 22).
- **Sliplane-Deployments:** fehlgeschlagene Builds ersetzen die laufende Version nicht. Rollback durch Revert-Commit auf `main`.
