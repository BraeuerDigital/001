# Bräuer.Digital Leistungsseite: Die Handschrift

Die Leistungsseite erzählt alle vier Website-Angebote an einem einzigen Beispiel: der Konzeptstudie für ein Schmuckatelier. Ein handgeschriebenes „Für dich.“ zieht sich durch die ganze Seite. Es steht zuerst auf einem gefalteten Zettel. Dann wird es zur ersten Website und wird in der Dynamik-Studie auf den Ring graviert. Im 3D-Erlebnis findet man es auf der Innenseite des Rings wieder.

Alle Preise, Leistungsumfänge, Monatsangebote, der Vergleich, die FAQ, das JSON-LD und die alten Sprungmarken sind unverändert. `tests/content-check.mjs` prüft das bei jedem Lauf.

## Aufbau

| Abschnitt | Was passiert | Ohne Bewegung / ohne JavaScript |
|---|---|---|
| Auftakt `#auftakt` | Der Zettel entfaltet sich beim Scrollen. Ein Kupferreflex läuft entlang der Schrift. Aus dem Papier wird die erste Seite des Ateliers. | Gefalteter Zettel, ruhig |
| Orientierung `#websites`, `#pakete` | Vier Angebote mit Unterscheidung. Die Liste dockt als Kapitelnavigation an: breit oben neben dem Logo, schmal unten. | Liste im Lesefluss |
| Kompakt `#kompakt` | Onepager im Fenster mit echtem Umbruch per Container Query (Desktop/Mobil). Die Beispielseite scrollt mit der Hauptseite. | Ganze Beispielseite sichtbar |
| Präsenz `#praesenz` | Musterbuch mit drei Reitern (Kollektion, Werkstatt, Anfertigung). Die Seiten blättern an einer gemeinsamen Falz. | Drei Seiten untereinander |
| Dynamik `#dynamik` | Makro in drei Schritten: Spur, Streiflicht, ganzes Stück. Umschalter „Mit/Ohne Bewegung“ und „Ablauf wiederholen“. | Ruhiges Produktbild |
| Austritt | Der Ring steigt aus dem Fenster der Produktseite. Die Seite kippt zur Tischfläche, Stein und Band werden dabei von der Seitenkante verdeckt. | entfällt |
| 3D-Erlebnis `#erlebnis-3d` | Ring drehen (Maus, Touch, Regler, Tasten), Ansichten Vorne/Seite/Innenseite/Zurücksetzen, Kupfer/Gelbgold/Silber, Zoom, eigenes Zeichen gravieren | Galerie mit vier Ansichten |
| Entscheidung, Hosting, FAQ | Inhalte unverändert, neu gesetzt | – |
| Schlussbild `#projektstart` | Die Kupferlinie endet am Stern des B-Monogramms | – |

Die Pause unten links (schmal: oben rechts über Zettel und Ring) hält alle Effekte an und behält die Lesestelle. Bei „Bewegung reduzieren“ im System startet die Seite sofort in der ruhigen Fassung. Der Ring bleibt trotzdem bedienbar.

## Eigenes Zeichen

Das Zeichenfenster bittet ausdrücklich um ein kleines Zeichen und nicht um eine Unterschrift. Striche liegen nur im Arbeitsspeicher. Es gibt keinen Upload und keine Speicherung in URL, Formular, Browser-Speicher oder Protokollen. Beim Schließen wird die Fläche geleert. Vorlagen: kleines Herz, Stern und „Für dich.“. „Original wiederherstellen“ setzt die Gravur zurück.

## Ring und Bilder neu erzeugen

Der Ring ist parametrisch in `scripts/handschrift/` beschrieben:

- `geometry.mjs`: Band, Zarge, Galerie, Stein im Treppenschliff
- `textures.mjs`: Studiolicht, Gravur aus dem Handschrift-Pfad, Produktseite
- `ring.mjs`: Bühne, Zeitachse, Bedienung

```bash
cd scripts/handschrift && npm install && npm run build   # schreibt assets/js/handschrift-ring.js
```

Die Handschrift steht einmal als `<path id="hs-schrift">` in `leistungen.html`. Zettel, Atelierseiten und Gravur lesen denselben Pfad.

Die WebP-Bilder in `assets/img/handschrift/` sind Standbilder desselben Modells:

- Poster: `produktseite-*`
- Galerie ohne WebGL: `ansicht-*`
- Kollektion und Werkstatt

Sie wurden mit Playwright aus `createStage(..., { preserve: true })` und `stage.snapshot()` gerendert. Es gibt keine externen Dienste und keine kostenpflichtigen Generierungen.

## Technik

- Statisch, keine Abhängigkeiten zur Laufzeit. three.js ist mit esbuild gebündelt (MIT, `assets/js/LICENSE-three.txt`). Das Bundle wird erst kurz vor dem Kapitel per `import()` geladen.
- Strenge CSP ohne Ausnahme: keine Inline-Styles, Werte nur über CSSOM (`style.setProperty`).
- Bild nur bei Bedarf (render on demand), pausiert außerhalb des Sichtfelds und im Hintergrund-Tab. Bei Kontextverlust oder ohne WebGL2 erscheint die Galerie.
- Waagrechtes Ziehen dreht. Senkrechtes Wischen bleibt auf Touch-Geräten beim Seitenscrollen (`touch-action: pan-y`).

## Prüfen

```bash
node tests/content-check.mjs
BASE=http://localhost:8080 node tests/browser.mjs                 # Chromium
BASE=http://localhost:8080 BROWSER=webkit node tests/browser.mjs  # WebKit (lokal)
```

## Nicht mehr eingebunden

Diese Dateien gehörten zur früheren Orbit- und Kupferfinsternis-Fassung. Die Seite lädt sie nicht mehr. Sie liegen noch im Repository und können bei Gelegenheit entfernt werden:

- `assets/js/atelier-model.js`
- `assets/img/kosmos/`
- `assets/img/atelier/`
- `scripts/atelier/`
- `scripts/kosmos/`
