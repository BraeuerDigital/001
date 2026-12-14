# Bräuer.Digital Leistungsseite

## Orbit

Die Designstudie Orbit ersetzt das bisherige Möbelmotiv: Ein dunkler, kupfergeäderter Kern schwebt zwischen unterschiedlich geneigten Kupferbahnen. Der Himmel liegt in mehreren Tiefen, damit Sterne und Nebel beim Scrollen unterschiedlich schnell ziehen. Die Seite führt vom ersten Blick über die verschiedenen Leistungsstufen bis zum frei drehbaren Objekt. Die bestehende Bräuer.Digital-Typografie, die Kupfer-Buttons, alle Preise sowie die drei Monatskarten und ihr Vergleich bleiben erhalten.

## Bewegung und Bedienbarkeit

- Auf breiten Viewports bleibt während der vier Kapitel eine Bildfläche stehen. Szenen und Fortschritt folgen der Scrollposition in beide Richtungen.
- Auf dem Smartphone bleiben Text und Bilder im Lesefluss. Bei reduzierter Bewegung oder ohne JavaScript bleiben die Kapitelbilder statisch sichtbar.
- Das lokale 3D-Modell wird erst per Klick geladen. Drehen und Zoomen funktionieren mit Maus, Touch und Tastatur. Ohne WebGL bleibt die gerenderte Orbit-Ansicht sichtbar.

## Reproduzierbare Assets

```bash
blender -b -t 8 -P scripts/kosmos/orbit.py -- /tmp/bd-kosmos
python scripts/kosmos/posters.py /tmp/bd-kosmos
(cd scripts/atelier && npm install && ./node_modules/.bin/esbuild model.mjs --bundle --format=esm --minify --outfile=../../assets/js/atelier-model.js)
```

Die Poster benötigen NumPy, Pillow und SciPy. Das GLB speichert die Obsidian- und Kupferzeichnung direkt als Scheitelpunktfarben. Dadurch sind keine zusätzlichen Texturen oder Änderungen der Content Security Policy notwendig. Dieselbe Geometrie liegt den Standbildern zugrunde. WebP-Bilder, Modell und Viewer-Bundle werden vom gleichen Host ausgeliefert.
