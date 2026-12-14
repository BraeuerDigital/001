# Bräuer.Digital Leistungsseite

## Gestaltung

Der Einstieg ist eine neue fotografische Studioszene: dunkler Stein, ein real wirkender Arbeitsplatz und seitliches Fensterlicht. Typografie, Kupferakzente und die abgerundeten Glow-Buttons stammen aus dem bestehenden Startseiten-Design. Innerhalb der Scroll-Strecke wächst ein Beispiel für ein fiktives Möbelatelier von einem Onepager über einen Mehrseiten-Auftritt bis zur geführten Detailansicht und einem drehbaren Möbelmodell. Der Abschluss besteht aus Typografie und einer Anfrage, ohne Sockel oder Logo-Motiv.

Die Leistungsseite trennt einmalige Website-Erstellung von Hosting und Betreuung. Die Monatsangebote bilden auch auf dem Smartphone eine Dreierreihe. Eine Auswahl leuchtet in Kupfer auf und öffnet darunter genau einen Leistungsumfang in voller Breite; die Vergleichstabelle bleibt unabhängig davon lesbar. Die Preise und Leistungsumfänge sind unverändert. Das prägende Werkzeug ist ein Studio-Lichtzug, der Kamera, Szenenwechsel und die Entdeckung des Kupferdetails verbindet.

## Bewegung und Bedienbarkeit

- Das Hero-Bild reagiert schon bei den ersten Scrollbewegungen. Auf breiten Viewports bleibt während der vier Kapitel eine Bildfläche stehen; Fortschritt und Szenen sind vorwärts und rückwärts an die Scrollposition gebunden.
- Mobil erscheinen Text und Bilder direkt untereinander. Die dynamische Sequenz behält ihren Perspektivwechsel, ohne den Scroll einzufangen. Ohne JavaScript oder bei reduzierter Bewegung bleiben Inhalte und Bilder im Lesefluss.
- Die 3D-Demo bleibt freiwillig. Erst nach Klick werden das lokale Three.js-Bundle und das WebGL-Modell geladen. Drehen und Zoomen funktionieren mit Maus, Touch und Tastatur; ohne WebGL bleibt die gerenderte Stuhlansicht sichtbar.

## Technik

Die WebP-Bilder unter assets/img/signatur werden lokal ausgeliefert. Das Möbelmodell und die drei ergänzenden Ansichten verwenden dieselbe Geometrie, in der Astra-Überarbeitung mit sich verjüngenden Beinen, Sitznaht, Holzmaserung und aufgesetzter Kupferverbindung. Sie werden aus dem gleichen Blender-Modell erzeugt:

```bash
blender -b -t 5 -P scripts/signatur/studio-stuhl.py -- /tmp/bd-signatur
python scripts/signatur/publish-stuhl.py /tmp/bd-signatur/studio-stuhl.glb assets/img/signatur
(cd scripts/atelier && npm install && ./node_modules/.bin/esbuild model.mjs --bundle --format=esm --minify --outfile=../../assets/js/atelier-model.js)
```

Die drei Texturen (Dateien mit Präfix stuhl-2-) werden beim Beispielklick vom gleichen Host geladen; die bestehende Content Security Policy benötigt keine Blob-Ausnahme. Der Browser benötigt keine externen Bilder, Skripte oder Dienste. Die Tests verifizieren Inhalte, Preise, CTA-Gestaltung, Tastatur, 3D-Fallback und Scroll-Bewegung auf Desktop und Mobilgeräten.
