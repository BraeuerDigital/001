# Entwurf: Anpassung der Datenschutzerklärung an Sliplane/Cloudflare

> **Update 11.12.2026:** Der Hosting-Abschnitt wurde in `datenschutz.html` übernommen (Sliplane GmbH, Server in Deutschland/Hetzner, AVV laut Inhaberin akzeptiert; Cloudflare als DNS; Namecheap nur Registrierung). Offen bleiben die Punkte zum Cloudflare-Proxy (falls aktiviert), Proton Mail und die rechtliche Gesamtprüfung.
>
> **Ursprünglicher Status: ENTWURF. Vor Übernahme in `datenschutz.html` von dir bzw. deiner IT-Rechtskanzlei prüfen lassen.**
> Dieser Entwurf ist keine Rechtsberatung und keine Aussage darüber, dass die Website DSGVO-konform ist.
> Alle Stellen mit **[OFFEN]** müssen vor Veröffentlichung geklärt und ausgefüllt werden. Vertragsdetails, AVV-Status, Rechtsgrundlagen, Speicherfristen und Unterauftragsverarbeiter wurden **nicht** angenommen oder erfunden.

## 1. Was technisch tatsächlich passiert (Faktenbasis für die Prüfung)

| Vorgang | Heute (GitHub Pages) | Nach Umstellung (Sliplane + Cloudflare) |
|---|---|---|
| Auslieferung der Seiten | GitHub Pages (GitHub Inc.) | Docker-Container auf Sliplane (Server L, gebucht bei Sliplane) |
| DNS | **Cloudflare** (bereits heute! Die aktuelle Erklärung nennt Namecheap als DNS-Verwalter – das ist veraltet) | Cloudflare |
| Domain-Registrierung | Namecheap | Namecheap (unverändert) |
| Proxy/CDN | – (Cloudflare derzeit „DNS only“) | optional Cloudflare-Proxy: dann laufen **alle Anfragen inkl. IP-Adresse über Cloudflare** |
| TLS/HTTPS | GitHub | Sliplane (bzw. zusätzlich Cloudflare bei aktivem Proxy) |
| Server-Logs im Container | – | nginx-Access-Log: **gekürzte** IP (IPv4 letztes Oktett = 0, IPv6 auf /48), Zeitpunkt, Methode, Pfad **ohne** Query-String, Status, Bytes, Referrer, User-Agent, Hostname, Antwortzeit |
| Aufbewahrung Container-Logs | – | Sliplane bewahrt Logs laut eigener Doku **14 Tage** auf ([OFFEN]: vertraglich bestätigen) |
| Eigene Logs von Sliplane/Cloudflare (Proxy-Ebene) | – | **[OFFEN]**: Ob und wie lange Sliplanes Reverse Proxy bzw. Cloudflare vollständige IP-Adressen protokollieren, ist bei den Anbietern zu erfragen bzw. deren DPA zu entnehmen |
| Cookies | keine | keine (Cloudflare kann bei aktivierten Sicherheitsfunktionen wie Bot-Schutz eigene, technisch notwendige Cookies setzen – **[OFFEN]**: prüfen, welche Funktionen aktiviert werden) |
| Externe Requests im Browser | keine | keine (Schriften, Skripte, Bilder ausschließlich von der eigenen Domain; durch CSP technisch erzwungen) |
| Kontaktformular | öffnet nur das eigene Mailprogramm, keine Übertragung über die Website | unverändert |
| Analytics | keine | keine (Umami geplant, **nicht aktiv**) |
| E-Mail | Proton Mail | Proton Mail (unverändert) |
| GitHub | Hosting **und** Code-Plattform | nur Code-Plattform/CI – **kein Besucher-Hosting mehr**, sobald Pages abgeschaltet ist |

## 2. Vorschlag für Abschnitt „3) Hosting“ (ersetzt den bisherigen GitHub-Pages-Text)

> **3) Hosting und Auslieferung der Website**
>
> **Sliplane**
> Unsere Website wird auf Servern des Anbieters Sliplane betrieben: **[OFFEN: vollständiger Firmenname, Rechtsform und Anschrift laut Impressum/Vertrag von Sliplane]**. Der Server befindet sich in **[OFFEN: Rechenzentrumsstandort von Server L, z. B. Land/Stadt, laut Sliplane-Konto]**. Beim Aufruf unserer Website werden die oben unter 2) genannten Daten (Server-Logfiles) verarbeitet. Die IP-Adresse wird in den Server-Logfiles unserer Anwendung nur gekürzt gespeichert. Die Logfiles werden nach **[OFFEN: Frist – Sliplane-Doku nennt 14 Tage, vertraglich bestätigen]** gelöscht.
> **[OFFEN: Besteht ein Auftragsverarbeitungsvertrag mit Sliplane? Falls ja: „Wir haben mit dem Anbieter einen Vertrag über Auftragsverarbeitung gemäß Art. 28 DSGVO geschlossen.“ Falls nein: klären.]**
> Die Verarbeitung erfolgt auf Grundlage unseres berechtigten Interesses an einer sicheren und zuverlässigen Bereitstellung unserer Website gemäß Art. 6 Abs. 1 lit. f DSGVO. **[OFFEN: Rechtsgrundlage durch Kanzlei bestätigen]**
>
> **Cloudflare**
> Für die Verwaltung der DNS-Einträge unserer Domain **[falls Proxy aktiviert: sowie als Content-Delivery-Network und zum Schutz vor Angriffen]** nutzen wir Dienste der **[OFFEN: Vertragspartner laut Cloudflare-Vertrag/DPA – für EU-Kunden ggf. abweichend von Cloudflare, Inc., USA]**.
> **[Falls Proxy aktiviert:]** Dabei werden alle Anfragen an unsere Website, einschließlich Ihrer IP-Adresse, über Server von Cloudflare geleitet. Cloudflare verarbeitet diese Daten, um die Website schneller und sicher auszuliefern und Angriffe abzuwehren.
> **[OFFEN: Drittlandübermittlung (USA) – Teilnahme am EU-US Data Privacy Framework und/oder Standardvertragsklauseln anhand des aktuellen Cloudflare-DPA prüfen und hier korrekt benennen.]**
> **[OFFEN: AVV/DPA mit Cloudflare abgeschlossen? Im Free-Tarif ist das Cloudflare-DPA nach meinem Kenntnisstand Bestandteil der Nutzungsbedingungen – bitte rechtlich bestätigen.]**
> Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und performanten Bereitstellung der Website gemäß Art. 6 Abs. 1 lit. f DSGVO. **[OFFEN: bestätigen]**
>
> **Namecheap**
> Die Domain braeuer.digital ist bei Namecheap, Inc., 4600 East Washington Street, Suite 305, Phoenix, AZ 85034, USA, registriert. *(Der bisherige Satz „verwaltet … die DNS-Einträge“ entfällt, da die DNS-Verwaltung bei Cloudflare liegt.)* **[OFFEN: Übernahme aus bisherigem Text, Anschrift prüfen]**
>
> **GitHub** *(nur solange GitHub Pages als Rückfalloption aktiv ist bzw. falls die Kanzlei die Erwähnung der Code-Plattform für sinnvoll hält)*
> Der Quellcode dieser Website wird bei GitHub verwaltet. Besucherdaten werden dabei nicht an GitHub übermittelt, sobald die Website nicht mehr über GitHub Pages ausgeliefert wird. **[OFFEN: Abschnitt nach Abschaltung von GitHub Pages streichen oder umformulieren]**

## 3. Abschnitt „2) Datenerfassung beim Besuch“

Die Aufzählung bleibt inhaltlich passend. Zu prüfen:
- „Verwendete IP-Adresse (ggf. in anonymisierter Form)“ → präziser: „IP-Adresse (in unseren Server-Logfiles nur gekürzt gespeichert)“. Gilt **nicht** zwingend für die Proxy-Ebene von Sliplane/Cloudflare – **[OFFEN]**.
- Zusätzlich wird der **aufgerufene Hostname** und die **Antwortzeit** protokolliert (technisch, nicht personenbezogen). Ob das aufgeführt werden soll: **[OFFEN]**.
- Die Speicherdauer der Logfiles ergänzen (siehe oben) – **[OFFEN]**.

## 4. Abschnitt „4) Cookies“

Bleibt korrekt, solange der Cloudflare-Proxy **ohne** cookie-setzende Funktionen (z. B. bestimmte Bot-/Challenge-Funktionen) betrieben wird. Satz „Schriftarten und Skripte werden nicht von externen Servern nachgeladen“ bleibt korrekt. **[OFFEN: nach Wahl der Cloudflare-Sicherheitsfunktionen erneut prüfen]**

## 5. Weitere Punkte zur Klärung

1. **Stand-Datum** in `datenschutz.html` nach Übernahme aktualisieren.
2. **Umami** (später): eigener Abschnitt nötig (selbst gehostet, cookielos), erst wenn aktiv. **Nicht vorher** aufnehmen.
3. **Kundenportal** (später): eigene Datenschutzhinweise für das Portal.
4. **Proton Mail**: Die Erklärung nennt bisher keinen E-Mail-Anbieter. Ob Proton (Proton AG, Schweiz) bei E-Mail-Kontakt genannt werden soll: **[OFFEN – Kanzlei]**.
5. **Impressum**: Keine technische Änderung nötig. Ob ein Hinweis zur Verbraucherstreitbeilegung o. Ä. fehlt, ist eine rechtliche Frage – **[OFFEN – Kanzlei]**.
