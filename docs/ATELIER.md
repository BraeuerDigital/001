# Bräuer.Digital Leistungsseite

## Orbit

Die Designstudie Orbit ersetzt das bisherige Möbelmotiv: Ein dunkler, kupfergeäderter Kern schwebt zwischen unterschiedlich geneigten Kupferbahnen. Der Himmel liegt in mehreren Tiefen, damit Sterne und Nebel beim Scrollen unterschiedlich schnell ziehen. Die Seite führt vom ersten Blick über die verschiedenen Leistungsstufen bis zum frei drehbaren Objekt. Die bestehende Bräuer.Digital-Typografie, die Kupfer-Buttons, alle Preise sowie die drei Monatskarten und ihr Vergleich bleiben erhalten.

## Kupferfinsternis

Die Finsternis ist eine eigene Szene aus getrennten Himmels-, Korona-, Sonnen- und Mondschichten statt eines statischen Hero-Fotos. Schon beim Öffnen atmet die Korona, der Mond driftet leicht und Kupferspuren kreuzen den Sternenhimmel. Beim Scrollen zieht der Mond aus der Silhouette, während Sonne, Sterne und Text verschiedene Wege zurücklegen. Der zusammenhängende Sternenhimmel, kupferne Lichtlinien und die gestaffelte Bewegung führen durch alle vier Angebotskapitel, Bereitstellung, Monatsangebote, Vergleich, FAQ und Abschluss. Inhalte und Preise ändern sich nicht.

Die Bewegung respektiert die Systemeinstellung für reduzierte Bewegung und lässt sich im Einstieg auch direkt pausieren und fortsetzen. Die Szene bleibt dabei sichtbar und alle Links und Demos bleiben bedienbar. Unterhalb des Einstiegs werden nicht sichtbare Daueranimationen der ersten Szene pausiert; ohne JavaScript bleibt die Seite statisch nutzbar.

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

## Flugbahn

Eine Kupferspur verbindet neun tatsächliche Positionen vom Angebotseinstieg bis zum Kontakt. Der Leuchtpunkt und die gezeichnete Spur folgen der nativen Scrollposition vorwärts und rückwärts. Bei Layoutänderungen, etwa geöffneten Monatsdetails oder FAQ, werden die Koordinaten neu gemessen. Auf kleinen Bildschirmen wird die Spur am Rand gezeichnet, getrennt von Text und Aktionen. Bei Bewegungsreduktion oder Pause bleibt nur die statische Spur. Die Vorschauen verwenden eigene Lichttöne; die Kontaktsektion schließt visuell mit einer neu gezeichneten Glut ab.
