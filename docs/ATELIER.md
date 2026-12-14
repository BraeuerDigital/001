# Bräuer.Digital Leistungsseite

## Orbit

Die Designstudie Orbit ersetzt das bisherige Möbelmotiv: Ein dunkler, kupfergeäderter Kern schwebt zwischen unterschiedlich geneigten Kupferbahnen. Der Himmel liegt in mehreren Tiefen, damit Sterne und Nebel beim Scrollen unterschiedlich schnell ziehen. Die Seite führt vom ersten Blick über die verschiedenen Leistungsstufen bis zum frei drehbaren Objekt. Die bestehende Bräuer.Digital-Typografie, die Kupfer-Buttons, alle Preise sowie die drei Monatskarten und ihr Vergleich bleiben erhalten.

## Kupferflug

Im mobilen Hero liegt Orbit schon im ersten Bildschirm hinter der Typografie. Drei einmalige Kupferspuren und eine kurze Kamerabewegung sind rein in CSS animiert. Beim ersten Scroll bewegen sich Bild, Text und Sternenschicht unterschiedlich weit. Wer reduzierte Bewegung nutzt, sieht dasselbe Motiv ohne diese Effekte. Die Kapitel behalten den wechselnden Aufbau, erhalten aber unterschiedliche Lichtakzente. Die drei Monatskarten bilden eine kleine Konstellation; jedes Paket hat ein eigenes dekoratives Symbol.

## Bewegung und Bedienbarkeit

- Kompakt, Präsenz, Dynamik und 3D-Erlebnis haben je eine eigene Bildfläche und einen eigenen Kontaktlink. Auf breiten Viewports wechseln Bild und Text ihre Seite. Auf kleinen Viewports steht zuerst der Text und direkt darunter das Bild; die DOM- und Tab-Reihenfolge bleiben überall gleich.
- Text, Bild und Kupferlinie folgen dem Scrollen in beide Richtungen. Dasselbe Textraster reicht von der Angebotsübersicht über die Bereitstellung, Monatsangebote, den Vergleich und die FAQ bis zum Abschluss. Die Seite überschreibt keine Scroll-Gesten. Bei reduzierter Bewegung oder ohne JavaScript bleiben alle Kapitel statisch sichtbar.
- Die Dynamik-Studie wechselt beim Scrollen vom Orbit zur Seitenperspektive und zum Kern. Wer die Tasten nutzt, behält die gewählte Perspektive; die drei Tasten funktionieren auch mit reduzierter Bewegung.
- Das lokale 3D-Modell wird erst per Klick geladen. Drehen und Zoomen funktionieren mit Maus, Touch und Tastatur. Ohne WebGL bleibt die gerenderte Orbit-Ansicht sichtbar.

## Reproduzierbare Assets

```bash
blender -b -t 8 -P scripts/kosmos/orbit.py -- /tmp/bd-kosmos
python scripts/kosmos/posters.py /tmp/bd-kosmos
(cd scripts/atelier && npm install && ./node_modules/.bin/esbuild model.mjs --bundle --format=esm --minify --outfile=../../assets/js/atelier-model.js)
```

Die Poster benötigen NumPy, Pillow und SciPy. Das GLB speichert die Obsidian- und Kupferzeichnung direkt als Scheitelpunktfarben. Dadurch sind keine zusätzlichen Texturen oder Änderungen der Content Security Policy notwendig. Dieselbe Geometrie liegt den Standbildern zugrunde. WebP-Bilder, Modell und Viewer-Bundle werden vom gleichen Host ausgeliefert.
