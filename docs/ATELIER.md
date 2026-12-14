# Bräuer.Digital: Raum für Wirkung

## Was sich ändert

Eine Leistungsseite, nicht vier Landingpages: „Kompakt“, „Präsenz“, „Dynamik“, „3D-Erlebnis“ wechseln dieselbe Bühne. Website-Angebote bleiben individuell kalkuliert. Core (27 €), Service (73 €), Focus (137 €) sowie die eigene Bereitstellung mit Quellcode bleiben unverändert. FAQ, rechtliche Angaben, Kontaktparameter und ältere Anker werden erhalten.

## Bild und Bewegung

- **Raumlinie Nº 01:** zwei prozedural modellierte, unterschiedlich gedrehte Kupferbahnen. Geriffeltes Glas mit modellierten Profilen und physischer Wandstärke. Hero-Render aus Blender/Cycles; eine kurze, scrollabhängige Kameraverschiebung setzt erst beim Scrollen ein.
- **Kompakt:** gefrästes Notebook, Quelltextur einer fiktiven Website als zusammenhängende, dreidimensional gebogene Bahn. **Präsenz:** dieselbe Musteridee als Website mit eigenständigen Seitenansichten, ergänzt um eine konkrete Mobilansicht. Die Musterwebsite ist ausdrücklich kein Kundenprojekt.
- **Dynamik:** drei gerenderte Bühnenbilder wechseln per Auswahl mit einem Maskenübergang und einer separaten Typografiebewegung. Keine automatisch wiederholte Sequenz.
- **3D-Erlebnis:** echtes GLB derselben Szene wie im Standbild, Drehung/Zoom erst nach explizitem Start. Laptop-, Monitor- und Hero-Kompositionen sind Renderings, keine benutzerbedienbaren Modelle. Kein WebGL, fehlgeschlagener Download und verlorener Kontext bleiben bei einem Standbild mit Beschreibung. Auf Mobilgeräten ist vertikales Scrollen über der Bühne möglich. Die selbst bediente Ansicht braucht keinen Dauer-Renderloop.
- **Abschluss:** Kupfer-Extrusion aus der bestehenden Originalkontur im Wasserzeichen, einschließlich des getrennten Sterns.
- Bildinhalte stammen aus dem eigenen Repository bzw. den eigenen Blender-Szenen; keine übernommenen Marken, Assets, Texte oder Animationen von Referenzprojekten. Schrift Cormorant Garamond unter SIL OFL, gesetzte Fonts vor Ort. Three.js unter MIT, als separates, lokal geladenes Bundle.

## Reproduktion

Die Skripte in `scripts/atelier` sind Offline-Autorenwerkzeuge und kein Teil der Auslieferung. Für die Texturen werden Python (Pillow, NumPy, Matplotlib) und die Systemschrift Cormorant Garamond verwendet. Danach rendert Blender (4.3 getestet). Renderdateien bleiben in `/tmp/bd-atelier`. Die Voransicht in WebP wird mit FFmpeg enkodiert.

```sh
python scripts/atelier/textures.py
blender -b -P scripts/atelier/render.py -- hero kompakt praesenz erlebnis mark dynamik1 dynamik2 dynamik3
for scene in hero kompakt praesenz erlebnis mark dynamik1 dynamik2 dynamik3; do
  ffmpeg -i "/tmp/bd-atelier/$scene.png" -vf hqdn3d=2.1:2.4:0:0 -c:v libwebp -quality 83 "assets/img/atelier/$scene.webp"
done
ffmpeg -i assets/img/atelier/hero.webp -vf scale=720:-1 -c:v libwebp -quality 81 assets/img/atelier/hero-720.webp
(cd scripts/atelier && npm install && ./node_modules/.bin/esbuild model.mjs --bundle --format=esm --minify --outfile=../../assets/js/atelier-model.js)
sed -i -E 's/[[:blank:]]+$//;s/^ +([^ ]*)/\1/' assets/js/atelier-model.js
```

Das GLB ist vor dem Upload mit glTF Transform 4.5.1 geschweißt, vereinfacht (0,27; Fehlergrenze 0,0011) und quantisiert (14-Bit Position, 10-Bit Normalen). So lädt das Modell erst auf Klick mit rund 279 KB.

Die beiden wichtigsten Bilder (Aufmacher und Kompakt) wurden mit 78 Samples gerendert; im großen Aufmacher bleibt eine statische Fassung für reduzierte Bewegung.

Der Runtime-Code lädt nur Dateien aus derselben Domain. Es ist kein neuer Dienst, keine Lockerung der CSP und kein Build-Schritt beim Deployment erforderlich. Die Versionsdatei `scripts/atelier/package.json` dokumentiert die Versionen für eine lokale Neubündelung.

## Abnahme

`node tests/content-check.mjs`, HTML-Validierung, Container- und HTTP-Checks, Playwright auf drei Viewports, Lighthouse mobil und Desktop im bestehenden Workflow. Die Playwright-Tests prüfen die veränderten Demos anhand ihrer neuen Funktionen statt anhand der ausgemusterten Leuchte. Physische Geräte und Produktionsdeployment separat prüfen, bevor eine Live-Verifizierung behauptet wird.

## Scroll-Dramaturgie

Die Website-Erstellung beginnt mit vier zusammenhängenden Bildern: Kompakt zeigt einen durchgehenden Onepager, Präsenz mehrere verknüpfte Seiten, Dynamik wechselt beim Scrollen von Studio über Projekte zu Material, und Immersive 3D führt zum echten Modell. Auf breiten und ausreichend hohen Fenstern bleibt das Bildfeld beim Lesen kurz stehen; Kapitelnr. und Fortschritt folgen normaler Seitennavigation in beide Richtungen. Mobil stehen Text und Bild direkt untereinander. Die Leistungsdetails sind ohne Umweg über den Sprunglink erreichbar.

Die Story übernimmt weder Scrollposition noch Fokus. Ohne JavaScript oder bei reduzierter Bewegung bleiben Kapitel und Standbilder im regulären Lesefluss. Die echte 3D-Demo wird weiterhin nur auf Anforderung geladen. Die Tests prüfen die Vor- und Rückwärtsbewegung, den Materialwechsel auf Desktop und Mobilgeräten, den 3D-Übergang und beide statischen Varianten.
