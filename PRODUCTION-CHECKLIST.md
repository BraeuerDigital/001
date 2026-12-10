# Go-Live-Checkliste bräuer.digital → Sliplane

Reihenfolge einhalten. Details zu jedem Schritt stehen in [DEPLOYMENT.md](DEPLOYMENT.md).

## A. Vor der Umstellung (Blocker)

- [ ] Pull Request `sliplane` → `main` geprüft, CI grün, Screenshots angesehen
- [ ] **Datenschutzerklärung** auf Basis von [docs/DATENSCHUTZ-ENTWURF.md](docs/DATENSCHUTZ-ENTWURF.md) angepasst und **rechtlich freigegeben** (Hosting Sliplane, DNS/Proxy Cloudflare, Logs). *Ohne diesen Schritt nennt die Seite nach der Umstellung den falschen Hosting-Anbieter.*
- [ ] AVV/DPA-Status mit Sliplane und Cloudflare geklärt
- [ ] Pull Request gemergt (`main` enthält Dockerfile)
- [ ] Screenshot der aktuellen Cloudflare-DNS-Einträge gesichert (Rollback)

## B. Sliplane

- [ ] Projekt `braeuer-digital`, Service `website`, Repo `BraeuerDigital/001`, Branch `main`, Server L
- [ ] Dockerfile `Dockerfile`, Context `/`, Expose Service HTTP, Port 8080 (ggf. `PORT=8080`)
- [ ] Health check route `/health`
- [ ] Auto-Deploy an, keine Volumes, keine Secrets
- [ ] Status „Deploy successful“
- [ ] Testdomain ⟨…⟩.sliplane.app: alle Seiten ok, `/health` → `ok`, `/gibt-es-nicht` → 404
- [ ] Testdomain sendet `x-robots-tag: noindex, nofollow`

## C. Domain

- [ ] `braeuer.digital` und `www.braeuer.digital` in Sliplane hinzugefügt, DNS-Ziel notiert: ⟨…⟩
- [ ] Cloudflare: 4 GitHub-A-Records `@` gelöscht, CNAME `@` → ⟨Sliplane-Ziel⟩ (**DNS only**)
- [ ] Cloudflare: `www` CNAME → ⟨Sliplane-Ziel⟩ (**DNS only**)
- [ ] **Proton-Mail-Einträge unverändert** (MX, SPF, DKIM-CNAMEs, DMARC, Verifizierung – alle DNS only)
- [ ] Sliplane zeigt die Domains als verifiziert, Zertifikat aktiv
- [ ] `curl -sI https://braeuer.digital` → 200, **kein** `x-robots-tag`
- [ ] `https://www.braeuer.digital/` → 301 auf `https://braeuer.digital/`
- [ ] `http://braeuer.digital` → https, keine Schleife
- [ ] `bash scripts/smoke-test.sh https://braeuer.digital` ohne Fehler (außer ggf. den Host-Header-Tests im Abschnitt „Indexierungsschutz“)
- [ ] E-Mail senden/empfangen über Proton funktioniert
- [ ] bräuer.digital: Registrierung/DNS geklärt (derzeit NXDOMAIN) und ggf. als Domain hinzugefügt

## D. Cloudflare-Proxy (nach C)

- [ ] SSL/TLS-Modus **Full (strict)**
- [ ] `@` und `www` auf **Proxied**
- [ ] Always Use HTTPS an, **keine** Cache-Everything-Regel, HSTS in Cloudflare **aus**
- [ ] WAF/Firewall: `/.well-known/acme-challenge/*` nicht blockiert
- [ ] Antwort-Header enthalten `server: cloudflare` und `cf-ray`, Seite lädt fehlerfrei
- [ ] DNSSEC: DS-Record von Cloudflare bei Namecheap eingetragen

## E. Nach dem Go-Live

- [ ] Google Search Console: Domain-Property prüfen, `https://braeuer.digital/sitemap.xml` einreichen
- [ ] PageSpeed Insights (mobil + Desktop) für Startseite, Leistungen, Kontakt
- [ ] securityheaders.com-Check
- [ ] **Nach 1–2 Wochen stabilem Betrieb – HSTS aktivieren:** In `nginx/security-headers.conf` die Zeile `# add_header Strict-Transport-Security "max-age=31536000" always;` einkommentieren. Zuerst mit `max-age=300` testen, dann auf 31536000 erhöhen. **Kein** `includeSubDomains`, **kein** `preload` (wegen künftiger Subdomains wie dashboard.braeuer.digital)
- [ ] **Nach Freigabe:** GitHub Pages abschalten (DEPLOYMENT.md Schritt 23), danach `CNAME` und `.nojekyll` löschen und den GitHub-Pages-Absatz aus der Datenschutzerklärung entfernen
- [ ] Erinnerung: nginx-Basisimage alle 1–3 Monate aktualisieren
