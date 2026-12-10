# Deployment auf Sliplane

Schritt-für-Schritt-Anleitung für bräuer.digital: von GitHub über Sliplane bis zur Domain bei Cloudflare.

> **Legende:** ⟨WERT⟩ = Wert, den es erst gibt, nachdem du den Sliplane-Service angelegt hast. Er wird dir in Sliplane angezeigt und muss von dort abgeschrieben werden – **nicht raten**.
>
> Grundlage: offizielle Sliplane-Doku (docs.sliplane.io, Stand Dezember 2026): *Deploying a service*, *Service settings*, *Custom domains*, *Guides → Cloudflare*, *Logging*. Button-Bezeichnungen können sich in der Oberfläche leicht unterscheiden.

## Überblick

```
VS Code ──push──▶ GitHub (BraeuerDigital/001, Branch main)
                     │ ├─▶ GitHub Actions: CI-Tests (kein Deployment)
                     │ └─▶ GitHub Pages (bisheriges Hosting, Rückfalloption)
                     ▼
                  Sliplane baut das Dockerfile auf Server L ──▶ Container :8080
                     ▲
Besucher ──▶ Cloudflare DNS (zuerst „DNS only“, später Proxy) ──▶ Sliplane (HTTPS) ──▶ Container
```

## Vorbereitung (einmalig)

- Die Änderungen liegen auf dem Branch **`sliplane`** und als Pull Request gegen `main`.
  1. Pull Request auf GitHub ansehen. Unter *Checks* muss **CI** grün sein.
  2. Screenshots im CI-Lauf ansehen: *Actions* → Lauf → *Artifacts* → `test-artefakte`.
  3. Pull Request mergen → `main` enthält jetzt Dockerfile und Konfiguration.
- GitHub Pages läuft danach unverändert weiter (Rückfalloption) und zeigt die aktualisierten Seiten.

## Einstellungen in Sliplane

| # | Einstellung | Wert |
|---|---|---|
| 1 | GitHub-Repository | **BraeuerDigital/001** (falls es nicht in der Liste steht: *Configure Repository Access* → Zugriff für dieses Repo erlauben → *Refresh List*) |
| 2 | Branch („Deploy Branch“) | **`main`** |
| 3 | Projekt | **`braeuer-digital`** (neues Projekt; später kommen dort Umami und das Kundenportal als weitere Services dazu) |
| 4 | Service-Name | **`braeuer-digital`** – ergibt die Subdomain `braeuer-digital.sliplane.app`, auf die dein `www`-Eintrag in Cloudflare bereits zeigt |
| 5 | Server | den vorhandenen **Server L** auswählen (keinen neuen Server anlegen) |
| 6 | Dockerfile Path | **`Dockerfile`** (liegt im Repository-Root; falls Sliplane einen Pfad mit `/` vorschlägt: `/Dockerfile`) |
| 7 | Docker Context | **`/`** (Repository-Root, Standardwert) |
| 8 | Öffentlich | **Expose Service: an**, Networking protocol **HTTP**. *Achtung: lässt sich laut Sliplane später nicht ändern.* |
| 9 | Container-Port | **8080**. Falls Sliplane den Port nicht automatisch erkennt: Environment Variable **`PORT=8080`** setzen |
| 10 | Health check route | **`/health`** (liefert `200 ok`) |
| 11 | Environment Variables | **keine erforderlich** (optional nur `PORT=8080`, siehe 9). Es gibt keine Secrets. |
| 12 | Automatische Deployments | **„Automatically deploy new commits“ an** → jeder Push/Merge auf `main` wird gebaut und deployt |
| 13 | Volumes | **keine** (die Website ist rein statisch; ohne Volume bleiben Deployments ohne Ausfallzeit) |

Dann **Deploy** klicken. Der erste Build dauert ca. 1–2 Minuten. Build- und Laufzeit-Logs findest du im Service unter *Logs*.

## 14. Test auf der Sliplane-Subdomain

Nach „Deploy successful“ ist die Seite unter **https://⟨service-name⟩.sliplane.app** erreichbar.

Prüfen (im Terminal; `<URL>` ersetzen):

```bash
curl -sI https://<URL>.sliplane.app/ | grep -iE 'HTTP/|content-security|x-robots'
#   HTTP/2 200 · content-security-policy: … · x-robots-tag: noindex, nofollow   ← richtig so!
curl -s  https://<URL>.sliplane.app/health                       # → ok
curl -sI https://<URL>.sliplane.app/gibt-es-nicht | head -1      # → HTTP/2 404
```

Alternativ das komplette Testskript: `bash scripts/smoke-test.sh https://<URL>.sliplane.app`. Der Abschnitt „Indexierungsschutz“ prüft die Host-Header selbst und funktioniert hinter Sliplane ggf. nicht 1:1; alles andere muss grün sein.

Im Browser alle Seiten durchklicken, Menü am Smartphone testen.

**Indexierungsschutz:** Die Testdomain sendet automatisch `X-Robots-Tag: noindex, nofollow`. Nur Anfragen an den Host `braeuer.digital` erhalten diesen Header nicht. Zusätzlich zeigen alle Canonical-Tags auf `https://braeuer.digital/…`. Die Testdomain kann also nicht als Duplicate Content in Google landen.

## 15. Hauptdomain braeuer.digital hinzufügen

**Vorher:**
- PRODUCTION-CHECKLIST.md Abschnitt A erledigt, insbesondere die **Datenschutzerklärung** auf Sliplane/Cloudflare angepasst.
- In Cloudflare die TTL der bestehenden Einträge für `@` und `www` auf *Auto* bzw. 5 Minuten lassen, um bei Bedarf schnell zurückwechseln zu können.

1. Sliplane → Service → Reiter **Domains** → **Add Domain** → `braeuer.digital` → bestätigen.
2. Sliplane zeigt dir das **DNS-Ziel** an: ⟨CNAME-ZIEL, z. B. etwas.sliplane.app⟩. Genau diesen Wert notieren.

## 16. www.braeuer.digital

1. In Sliplane eine weitere Domain **`www.braeuer.digital`** am **selben Service** hinzufügen. Dann zeigt Sliplane wieder das DNS-Ziel an.
2. Der Container leitet alle Anfragen an `www.braeuer.digital` per **301** auf `https://braeuer.digital/…` um (gleicher Pfad). Das ist in `nginx/default.conf` bereits eingebaut und getestet.

*Falls Sliplane nur eine Domain pro Service zulässt* (in der Doku nicht eindeutig beschrieben): `www` stattdessen per Cloudflare umleiten. Das geht nur mit Proxy (orange Wolke) und einer Regel unter *Rules → Redirect Rules*: Hostname = `www.braeuer.digital` → Dynamic `concat("https://braeuer.digital", http.request.uri.path)`, Status 301, Query-String beibehalten.

**bräuer.digital** (`xn--bruer-hra.digital`): Die Domain liefert derzeit keine DNS-Antwort (NXDOMAIN). Erst klären, ob sie registriert ist und bei Cloudflare verwaltet wird. Danach genauso wie `www` als Domain in Sliplane hinzufügen. Der Container leitet sie bereits auf `braeuer.digital` um.

## 17. DNS in Cloudflare umstellen

Cloudflare → Zone **braeuer.digital** → **DNS → Records**.

**Nicht anfassen – Proton Mail:** `MX`-Einträge, `TXT` mit SPF (`v=spf1 …`), `TXT _dmarc`, `CNAME protonmail._domainkey` / `protonmail2._domainkey` / `protonmail3._domainkey` sowie der Proton-Verifizierungs-`TXT`. Diese Einträge bleiben exakt wie sie sind und **immer „DNS only“ (graue Wolke)**.

Aktueller Stand (geprüft am 10.12.2026): `braeuer.digital` → 4 A-Records auf GitHub Pages (185.199.108–111.153), `www` → CNAME `braeuerdigital.github.io`.

Umstellung:

1. **Screenshot der DNS-Seite machen** (für den Rollback).
2. Die **vier A-Records** für `braeuer.digital` (`@`) auf 185.199.x.153 löschen. Falls vorhanden, auch AAAA-Records für `@` auf GitHub-Adressen (2606:50c0:…) löschen.
3. Neuer Eintrag: Typ **CNAME**, Name **`@`**, Ziel **⟨CNAME-ZIEL aus Sliplane⟩**, Proxy-Status **DNS only (graue Wolke)**, TTL Auto. Cloudflare erlaubt CNAME am Root per *CNAME Flattening*. Das ist so vorgesehen.
4. Eintrag `www`: CNAME-Ziel von `braeuerdigital.github.io` auf **⟨CNAME-ZIEL aus Sliplane⟩** ändern, **DNS only**.
5. *Nur falls Sliplane statt CNAME ausdrücklich A/AAAA-Adressen anzeigt:* stattdessen genau diese Adressen eintragen. Keine IP-Adressen aus anderen Quellen verwenden.

## 18. SSL-Zertifikat

- Sliplane stellt das Zertifikat **automatisch** aus, sobald der DNS-Eintrag auf Sliplane zeigt. Laut Sliplane dauert die Verifizierung **bis ca. 15 Minuten**. Der Status ist im Reiter *Domains* sichtbar.
- Dafür muss der Eintrag in dieser Phase auf **DNS only** stehen.
- Im Repository liegen **keine Zertifikate**, und der Container macht kein TLS.
- Prüfen: `curl -sI https://braeuer.digital | head -1` → `HTTP/2 200`; im Browser das Schloss anklicken, das Zertifikat muss für `braeuer.digital` gelten.
- Und der wichtigste Check: `curl -sI https://braeuer.digital | grep -i x-robots` → **keine Ausgabe**. Steht dort `noindex`, sofort melden: Dann kommt der Host-Header anders an als erwartet, und die Seite würde aus Google fallen.

## 19. Cloudflare-Proxy aktivieren (optional, empfohlen, erst nach erfolgreichem Schritt 18)

1. Cloudflare → **SSL/TLS → Overview**: Modus **Full (strict)**. *Niemals „Flexible“*: Das erzeugt Weiterleitungsschleifen.
2. DNS: bei `@` und `www` den Proxy-Status auf **Proxied (orange Wolke)** stellen. **Nur diese beiden Einträge**, keine Mail-Einträge.
3. **SSL/TLS → Edge Certificates**: *Always Use HTTPS* an. *Automatic HTTPS Rewrites* kann aus bleiben, die Seite hat keine http-Links. **HSTS hier nicht aktivieren**: Das kommt später kontrolliert aus nginx (siehe Checkliste).
4. **Caching**: Standard lassen. **Keine** „Cache Everything“-Regel anlegen. Cloudflare respektiert die `Cache-Control`-Header des Containers: HTML wird immer revalidiert, Bilder/Schriften lange gecacht. Brotli liefert Cloudflare automatisch.
5. **Security → WAF / Bot Fight Mode**: kann aktiviert werden. Wichtig laut Sliplane: Pfade, die mit **`/.well-known/acme-challenge/`** beginnen, dürfen **nicht** blockiert werden, sonst schlägt die Zertifikatserneuerung fehl. Bei Geo-Blocking oder Firewall-Regeln dafür eine Ausnahme anlegen.
6. **DNSSEC** (DNS → Settings): Cloudflare zeigt einen DS-Record an. Diesen bei **Namecheap** (Domain → Advanced DNS → DNSSEC) eintragen. Unabhängig vom Hosting, kann jederzeit erfolgen. Vorher prüfen, ob dort schon ein alter DS-Record steht.
7. Nach dem Aktivieren prüfen: `curl -sI https://braeuer.digital | grep -iE 'HTTP/|server|cf-ray'` → `HTTP/2 200`, `server: cloudflare`, `cf-ray: …`.

## 20. Abschließende Funktionsprüfung

```bash
bash scripts/smoke-test.sh https://braeuer.digital
```

Dazu manuell:
- Alle Seiten aufrufen und neu laden, auch direkt (z. B. `https://braeuer.digital/kontakt.html`).
- `https://www.braeuer.digital/leistungen.html` → landet auf `https://braeuer.digital/leistungen.html`.
- `http://braeuer.digital` → wird auf `https://` umgeleitet, ohne Schleife.
- Smartphone: Menü, Schnellkontakt-Leiste, Anrufen/WhatsApp, Kontaktformular öffnet das Mailprogramm.
- [securityheaders.com](https://securityheaders.com) und [PageSpeed Insights](https://pagespeed.web.dev) mit `https://braeuer.digital` testen.
- Google Search Console: Eigenschaft `braeuer.digital` prüfen, `sitemap.xml` erneut einreichen.
- E-Mail an und von `beatrice@braeuer.digital` testen (Proton unverändert).

## 21. Wenn ein Deployment fehlschlägt

- Ein fehlgeschlagener Build **ersetzt die laufende Version nicht**. Laut Sliplane läuft der alte Container weiter, bis der neue den Health-Check besteht.
- Sliplane → Service → **Logs**: Build-Log (Dockerfile-Fehler) bzw. Runtime-Log (nginx-Fehler wie `[emerg]`).
- Auf GitHub unter **Actions** prüfen, ob die CI für denselben Commit rot ist. Sie testet exakt das gleiche Dockerfile.
- Häufige Ursachen: Tippfehler in `nginx/*.conf` (CI zeigt `nginx -t`), eine neue Datei, die nicht in der Allowlist von `Dockerfile`/`.dockerignore` steht, Health-Check-Pfad falsch eingetragen (`/health`).
- Sliplane meldet Health-Check-Fehler per E-Mail nach drei Fehlversuchen in Folge.

## 22. Rollback auf eine vorherige Version

Sliplane dokumentiert keine „Rollback“-Schaltfläche. Der Rollback läuft deshalb über Git, und das ist nachvollziehbar:

1. GitHub → Repository → **Commits** (Branch `main`) → den fehlerhaften Commit öffnen → **Revert** (bei einem gemergten Pull Request: im PR auf *Revert* klicken und den Revert-PR mergen).
2. Sliplane deployt den Revert automatisch (Auto-Deploy).
3. Im Notfall zusätzlich: in Sliplane *Redeploy* auslösen.

**Rollback der gesamten Migration** (zurück zu GitHub Pages), solange Pages noch aktiv ist:
1. Cloudflare-DNS auf den Screenshot-Stand zurücksetzen: 4 A-Records `@` → 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 · `www` CNAME → `braeuerdigital.github.io` · alles **DNS only**.
2. GitHub → Repository → *Settings → Pages*: Custom domain `braeuer.digital` prüfen, ggf. neu speichern und *Enforce HTTPS* aktivieren.
3. Ausgangsstand vor der Migration im Code: Commit **`663816a`** auf `main`.

## 23. GitHub Pages kontrolliert abschalten (erst nach Freigabe)

Erst wenn `braeuer.digital` **mindestens 1–2 Wochen** stabil über Sliplane läuft und du es ausdrücklich freigibst:

1. GitHub → Repository → **Settings → Pages** → *Source* auf **None** bzw. *Unpublish site*.
2. Danach in einem Commit die Dateien `CNAME` und `.nojekyll` löschen. Sie werden nur von GitHub Pages genutzt.
3. In der Datenschutzerklärung darf GitHub dann nicht mehr als Hosting-Anbieter genannt werden.

## Laufender Betrieb

- **Ändern & veröffentlichen:** Änderung → Branch → Pull Request → CI grün → Merge in `main` → Sliplane deployt automatisch.
- **nginx-Image aktualisieren:** in `Dockerfile` den Tag `nginxinc/nginx-unprivileged:1.30.6-alpine3.24` auf die neueste `1.30.x`-Version setzen (Liste auf Docker Hub), Pull Request, CI abwarten, mergen. Empfohlen: alle 1–3 Monate oder bei Sicherheitsmeldungen.
- **Logs:** Sliplane → Service → Logs. Sliplane bewahrt Logs laut Doku **14 Tage** auf. Die Access-Logs enthalten nur gekürzte IP-Adressen.
