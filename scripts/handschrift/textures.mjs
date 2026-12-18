// Prozedurale Texturen: Studiolicht, Gravur aus der Handschrift, Produktseite des Ateliers.
// Alles entsteht lokal aus Canvas oder Datenpuffern (keine Bild-URLs, keine CSP-Ausnahme).
import { DataTexture, RGBAFormat, HalfFloatType, EquirectangularReflectionMapping, LinearFilter, CanvasTexture, SRGBColorSpace, NoColorSpace, ClampToEdgeWrapping, DataUtils } from "three";

/* ---------- Licht: dunkler Arbeitstisch am Fenster kurz vor Sonnenuntergang ---------- */
export function studioEnvironment() {
  // Lichtflächen in Kugelkoordinaten: Azimut a (0° = +X, 90° = zur Kamera), Höhe e.
  const lights = [
    // [a, e, halbe Breite a, halbe Höhe e, Weichheit, r, g, b]
    [118, 38, 32, 5, 2.5, 6.8, 6.2, 5.4],     // lange Softbox vorne links über dem Tisch
    [62, 64, 26, 3.5, 2, 2.6, 2.4, 2.2],      // schmale Deckenleiste
    [-14, 14, 3.2, 24, 1.2, 6.2, 3.6, 1.8],   // warmer Fensterstreifen rechts
    [-124, 18, 2.2, 20, .8, 1.7, 1.7, 2.6],   // feine kühle Kante von hinten
    [90, 8, 46, 22, 18, .42, .36, .31],       // sehr weiche Aufhellung von vorn
    [-90, 52, 40, 7, 4, 2.2, 2.0, 1.75],      // Streiflicht von hinten oben (Innenseite, Gravur)
    [150, -22, 13, 8, 3, 1.35, 1.25, 1.08],   // helles Papier links unten
  ];
  const w = 512, h = 256, data = new Uint16Array(w * h * 4);
  const wrap = (d) => ((d + 540) % 360) - 180;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + .5) / w, v = (y + .5) / h;
    const a = wrap((u - .5) * 360), e = (.5 - v) * 180;
    let r, g, b;
    if (e >= 0) { r = .012 + .01 * (e / 90); g = .009 + .007 * (e / 90); b = .011 + .006 * (e / 90); }
    else { const k = Math.min(1, -e / 30); r = .03 + .03 * (1 - k); g = .021 + .018 * (1 - k); b = .022 + .006 * k; }
    for (const [la, le, ha, he, soft, lr, lg, lb] of lights) {
      const da = Math.abs(wrap(a - la)) * Math.cos(e * Math.PI / 180), de = Math.abs(e - le);
      const ka = Math.min(1, Math.max(0, (ha - da) / soft + .5)), ke = Math.min(1, Math.max(0, (he - de) / soft + .5));
      const k = ka * ke;
      if (k > 0) { r += k * lr; g += k * lg; b += k * lb; }
    }
    const i = (y * w + x) * 4;
    data[i] = DataUtils.toHalfFloat(r); data[i + 1] = DataUtils.toHalfFloat(g); data[i + 2] = DataUtils.toHalfFloat(b); data[i + 3] = DataUtils.toHalfFloat(1);
  }
  const t = new DataTexture(data, w, h, RGBAFormat, HalfFloatType);
  t.mapping = EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/* ---------- Gravur ---------- */
// Seitenverhältnis der Gravurfläche: Bogenlänge / Breite der glatten Innenfläche.
export function engravingCanvasSize(arcLen, width) {
  const W = 2048;
  return [W, Math.round(W * width / arcLen)];
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

// Verteilt die Zeichnung proportional in einem begrenzten Bereich der Fläche.
export function fitTransform(box, W, H, fill = .74) {
  const [bx, by, bw, bh] = box;
  const s = Math.min(W * .78 / bw, H * fill / bh);
  return { s, tx: W / 2 - (bx + bw / 2) * s, ty: H / 2 - (by + bh / 2) * s };
}

export class Engraving {
  constructor(W, H) {
    this.W = W; this.H = H;
    this.height = makeCanvas(W, H);
    this.normal = makeCanvas(W, H);
    this.ao = makeCanvas(W, H);
    this.ink = makeCanvas(W, H);
    this.glow = makeCanvas(W, H);
    this.normalTex = tex(this.normal, NoColorSpace);
    this.aoTex = tex(this.ao, NoColorSpace);
    this.inkTex = tex(this.ink, SRGBColorSpace);
    this.glowTex = tex(this.glow, SRGBColorSpace);
    this.marks = toolMarks(H);
    this.inkLevel = -1;
  }
  // paths: Array von Path2D-fähigen SVG-Pfaden, box: [x, y, w, h], width: Strichstärke in Pfadeinheiten
  setPaths(paths, box, width = 9) {
    this.paths = paths.map((d) => (typeof d === "string" ? new Path2D(d) : d));
    this.box = box; this.stroke = width;
    this.fit = fitTransform(box, this.W, this.H);
    this.rebuild();
  }
  drawPath(ctx) {
    const { s, tx, ty } = this.fit;
    ctx.setTransform(s, 0, 0, s, tx, ty);
    for (const p of this.paths) ctx.stroke(p);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  rebuild() {
    const { W, H } = this;
    const hc = this.height.getContext("2d", { willReadFrequently: true });
    hc.globalCompositeOperation = "source-over";
    hc.fillStyle = "#000"; hc.fillRect(0, 0, W, H);
    hc.lineCap = "round"; hc.lineJoin = "round";
    // V-förmige Rille: gestapelte Striche mit abnehmender Breite ergeben ein Kegelprofil.
    hc.globalCompositeOperation = "lighter";
    const N = 8;
    for (let i = 0; i < N; i++) {
      hc.lineWidth = this.stroke * (1.25 - i / N * 1.05);
      hc.strokeStyle = `rgba(255,255,255,${1 / N})`;
      this.drawPath(hc);
    }
    hc.globalCompositeOperation = "source-over";
    const hd = hc.getImageData(0, 0, W, H).data;
    const nc = this.normal.getContext("2d"), ac = this.ao.getContext("2d");
    const nimg = nc.createImageData(W, H), aimg = ac.createImageData(W, H);
    const n = nimg.data, a = aimg.data, k = 2.6;
    const Hh = (x, y) => hd[((Math.min(H - 1, Math.max(0, y)) * W) + Math.min(W - 1, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < H; y++) {
      const mark = this.marks[y];
      for (let x = 0; x < W; x++) {
        // Vertiefung: Höhe = -H. Normale zeigt zur Rillenmitte hin.
        const dx = (Hh(x + 1, y) - Hh(x - 1, y)) * .5, dy = (Hh(x, y + 1) - Hh(x, y - 1)) * .5;
        let nx = dx * k * 9, ny = -dy * k * 9 + mark, nz = 1;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const i = (y * W + x) * 4;
        n[i] = (nx * .5 + .5) * 255; n[i + 1] = (ny * .5 + .5) * 255; n[i + 2] = (nz * .5 + .5) * 255; n[i + 3] = 255;
        const h = hd[i] / 255;
        const occ = 1 - .62 * Math.min(1, h * 1.4);
        a[i] = a[i + 1] = a[i + 2] = occ * 255; a[i + 3] = 255;
      }
    }
    // Ränder neutral halten (Textur klemmt außerhalb der Gravurfläche).
    nc.putImageData(nimg, 0, 0); ac.putImageData(aimg, 0, 0);
    this.normalTex.needsUpdate = true; this.aoTex.needsUpdate = true;
    this.inkLevel = -1; this.setInk(0);
    this.clearGlow();
  }
  // Vorlage: dünne Zeichnung auf dem Metall (nur der Bogen des F oder alles)
  setInk(level) {
    level = Math.round(level * 40) / 40;
    if (level === this.inkLevel) return false;
    this.inkLevel = level;
    const c = this.ink.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, this.W, this.H);
    if (level > 0) {
      c.globalAlpha = level; c.strokeStyle = "#2b1d22"; c.lineCap = "round"; c.lineJoin = "round";
      c.lineWidth = this.stroke * .26; this.drawPath(c);
      c.globalAlpha = 1;
    }
    this.inkTex.needsUpdate = true;
    return true;
  }
  // Wandernder Glanz entlang derselben Kurve. t: 0..1 Position, len: Länge des Lichtsaums
  setGlow(t, len = .12, strength = 1) {
    const c = this.glow.getContext("2d");
    c.fillStyle = "#000"; c.fillRect(0, 0, this.W, this.H);
    if (strength > 0 && t > -len && t < 1 + len) {
      const total = this.pathLength();
      c.lineCap = "round"; c.lineJoin = "round";
      for (const [w, a] of [[1.8, .25], [1.0, .5], [.45, 1]]) {
        c.strokeStyle = `rgba(255,214,176,${a * strength})`;
        c.lineWidth = this.stroke * w;
        c.setLineDash([total * len / this.fit.s, total * 4 / this.fit.s]);
        c.lineDashOffset = -(t - len) * total / this.fit.s;
        this.drawPath(c);
      }
      c.setLineDash([]);
    }
    this.glowTex.needsUpdate = true;
  }
  clearGlow() { this.setGlow(-9, .1, 0); }
  pathLength() {
    if (this._len && this._lenFor === this.paths) return this._len;
    // Länge über ein SVG-Element (gleiche Geometrie wie Path2D)
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "path");
    let L = 0;
    for (const d of this.sources || []) { svg.setAttribute("d", d); L += svg.getTotalLength(); }
    this._len = (L || 2400) * this.fit.s; this._lenFor = this.paths;
    return this._len;
  }
  setSources(ds) { this.sources = ds; this._len = 0; }
  dispose() { for (const t of [this.normalTex, this.aoTex, this.inkTex, this.glowTex]) t.dispose(); }
}

function tex(canvas, cs) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = cs;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = 4;
  t.channel = 0;
  return t;
}

// Feine, umlaufende Bearbeitungsspur (kleine Normalenstörung je Zeile)
function toolMarks(H) {
  const out = new Float32Array(H);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let v = 0;
  for (let y = 0; y < H; y++) { v = v * .55 + (rnd() - .5) * .45; out[y] = v * .05; }
  return out;
}

/* ---------- Produktseite des Ateliers (Konzeptstudie) ---------- */
export const PAGE = { w: 66, h: 42, win: [34, 4, 63, 34.4] }; // Fensterrechteck in Seitenkoordinaten (x0,y0,x1,y1), Ursprung unten links

export function pageTexture(fonts) {
  const s = 32, W = PAGE.w * s, H = PAGE.h * s;
  const c = makeCanvas(W, H), g = c.getContext("2d");
  const serif = fonts?.serif || "Georgia, serif", sans = fonts?.sans || "system-ui, sans-serif";
  // Grund
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1c1517"); bg.addColorStop(1, "#110d10");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // Navigation
  g.fillStyle = "#efe4d4";
  g.font = `italic 400 ${1.9 * s}px ${serif}`;
  g.textBaseline = "alphabetic";
  g.fillText("Schmuckatelier", 3.2 * s, 4.4 * s);
  g.font = `500 ${.78 * s}px ${sans}`;
  g.fillStyle = "#cdbfb0";
  const nav = ["Kollektion", "Werkstatt", "Anfertigung"];
  let x = W - 3.2 * s;
  for (const item of nav.reverse()) { const w = g.measureText(item).width; x -= w; g.fillText(item, x, 4.1 * s); x -= 2.2 * s; }
  g.fillStyle = "rgba(239,228,212,.14)"; g.fillRect(3.2 * s, 6.1 * s, W - 6.4 * s, 2);
  // Text links
  const left = 3.2 * s;
  g.fillStyle = "#c99577";
  g.font = `500 ${.64 * s}px ${sans}`;
  spaced(g, "RING · KUPFER · RAUCHQUARZ", left, 12.4 * s, .14 * s);
  g.fillStyle = "#f3e9dc";
  g.font = `300 ${3.5 * s}px ${serif}`;
  g.fillText("Ein Ring,", left, 17.4 * s);
  g.font = `italic 300 ${3.5 * s}px ${serif}`;
  g.fillText("der etwas weiß.", left, 21.2 * s);
  g.fillStyle = "#bdb0a3";
  g.font = `400 ${.92 * s}px ${sans}`;
  const lines = ["Länglich gefasster Stein in einer", "achteckigen Zarge. Innen trägt er", "ein Detail, das nur du kennst."];
  lines.forEach((l, i) => g.fillText(l, left, (25.2 + i * 1.5) * s));
  g.fillStyle = "#e9ad8f";
  g.font = `500 ${.9 * s}px ${sans}`;
  g.fillText("Anfertigung besprechen", left, 32.6 * s);
  g.fillRect(left, 33.0 * s, g.measureText("Anfertigung besprechen").width, 2);
  g.fillStyle = "rgba(239,228,212,.4)";
  g.font = `400 ${.62 * s}px ${sans}`;
  g.fillText("Konzeptstudie", left, 39.4 * s);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function spaced(g, text, x, y, track) {
  for (const ch of text) { g.fillText(ch, x, y); x += g.measureText(ch).width + track; }
}

// Hintergrund der Produktaufnahme hinter dem Fenster: dunkler Stein mit weichem Lichtkegel.
export function backdropTexture() {
  const W = 512, H = 512, c = makeCanvas(W, H), g = c.getContext("2d");
  g.fillStyle = "#0c0a0e"; g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(W * .58, H * .42, 10, W * .55, H * .5, W * .7);
  r.addColorStop(0, "rgba(92,58,48,.85)"); r.addColorStop(.45, "rgba(44,28,32,.6)"); r.addColorStop(1, "rgba(10,8,12,0)");
  g.fillStyle = r; g.fillRect(0, 0, W, H);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

export function shadowTexture() {
  const W = 256, c = makeCanvas(W, W), g = c.getContext("2d");
  const r = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
  r.addColorStop(0, "rgba(0,0,0,.72)"); r.addColorStop(.35, "rgba(0,0,0,.42)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, W, W);
  const t = new CanvasTexture(c); return t;
}
