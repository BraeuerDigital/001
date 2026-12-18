// Parametrischer Ring der Konzeptstudie: Band mit gerundetem Querschnitt,
// ansteigenden Schultern, geschlossener Galerie, gefaster achteckiger Zarge und
// einem Stein im Treppenschliff (Tafel, Krone, Rundiste, Pavillon).
// Einheiten: Millimeter. Fingerachse = Z, Stein zeigt nach +Y.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

export const DIM = {
  R0: 8.6,          // Innenradius (Ringgröße ca. 54)
  bandW: 3.2,       // Bandbreite unten
  bandT: 1.6,       // Materialstärke unten
  ci: 0.42,         // innere Kantenrundung
  co: 0.62,         // äußere Kantenrundung
  dome: 0.22,       // Wölbung der Außenseite
  L: 7.4, W: 4.3, cut: 1.75, // Achteck der Zarge (halbe Länge in Z, halbe Breite in X, Fase)
  wall: 0.55,       // Wandstärke der Zarge
  yGal: 11.05,      // Unterkante der Galerie (im Band versenkt)
  yB: 12.95,        // Unterkante der Zarge
  yT: 15.05,         // Oberkante der Zarge
  chamfer: 0.24,
  engraveArc: 70 * Math.PI / 180, // Bogen der Gravurfläche gegenüber der Fassung
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- Band ---------- */
function bandShape(phi) {
  const s = smooth(0.2, 0.96, Math.cos(phi));
  return { t: DIM.bandT + 1.35 * s, w: DIM.bandW - 0.62 * s };
}

// Querschnitt ohne die flache Innenseite (die bekommt ein eigenes Netz für die Gravur).
function profile(phi, n = 7) {
  const { t, w } = bandShape(phi);
  const { ci, co, dome } = DIM;
  const pts = [];
  const arc = (cx, cz, r, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  arc(ci, w / 2 - ci, ci, Math.PI, Math.PI / 2);
  arc(t - co, w / 2 - co, co, Math.PI / 2, 0);
  const span = w / 2 - co;
  for (let i = 1; i < 12; i++) { const z = span - 2 * span * i / 12; pts.push([t + dome * (1 - (z / span) ** 2), z]); }
  arc(t - co, -w / 2 + co, co, 0, -Math.PI / 2);
  arc(ci, -w / 2 + ci, ci, -Math.PI / 2, -Math.PI);
  return pts;
}

export function bandGeometry(seg = 300) {
  const pos = [], idx = [];
  let cols = 0;
  for (let i = 0; i <= seg; i++) {
    const phi = i / seg * Math.PI * 2;
    const p = profile(phi);
    cols = p.length;
    for (const [rho, z] of p) {
      const r = DIM.R0 + rho;
      pos.push(Math.sin(phi) * r, Math.cos(phi) * r, z);
    }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < cols - 1; k++) {
    const a = i * cols + k, b = (i + 1) * cols + k;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  fixWinding(g, (p, n) => n.dot(radialOut(p)));
  return g;
}

function radialOut(p) {
  // Für die Außenfläche: weg von der Kreislinie des Querschnittszentrums.
  const len = Math.hypot(p.x, p.y) || 1;
  const c = new Vector3(p.x / len * (DIM.R0 + 0.8), p.y / len * (DIM.R0 + 0.8), 0);
  return new Vector3().subVectors(p, c);
}

// Glatte Innenfläche: u läuft entlang des Umfangs, v über die Breite.
// Die Gravur liegt gegenüber der Fassung (phi = PI) und ist in u = 0..1 abgebildet;
// außerhalb klemmt die Textur auf eine neutrale Kante, die Naht liegt unter der Fassung.
export function innerGeometry(seg = 360, rows = 10) {
  const pos = [], nor = [], uv = [], idx = [];
  const half = DIM.engraveArc / 2;
  const zi0 = DIM.bandW / 2 - DIM.ci;
  for (let i = 0; i <= seg; i++) {
    const phi = i / seg * Math.PI * 2;
    const { w } = bandShape(phi);
    const zi = w / 2 - DIM.ci;
    // u läuft von links nach rechts, v von unten nach oben, wenn man in der
    // Ansicht „Innenseite“ durch die Ringöffnung blickt (nicht gespiegelt, nicht kopfüber).
    const u = ((Math.PI + half) - phi) / (2 * half);
    for (let k = 0; k <= rows; k++) {
      const z = -zi + 2 * zi * k / rows;
      pos.push(Math.sin(phi) * DIM.R0, Math.cos(phi) * DIM.R0, z);
      nor.push(-Math.sin(phi), -Math.cos(phi), 0);
      uv.push(u, (zi0 - z) / (2 * zi0));
    }
  }
  const c = rows + 1;
  for (let i = 0; i < seg; i++) for (let k = 0; k < rows; k++) {
    const a = i * c + k, b = (i + 1) * c + k;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  fixWinding(g, (p, n) => n.dot(new Vector3(-p.x, -p.y, 0)));
  return g;
}

/* ---------- Achteck-Hilfen ---------- */
function octagon(W = DIM.W, L = DIM.L, c = DIM.cut) {
  return [[W - c, -L], [W, -L + c], [W, L - c], [W - c, L], [-W + c, L], [-W, L - c], [-W, -L + c], [-W + c, -L]];
}
function edgeNormals(poly) {
  return poly.map((v, i) => { const w = poly[(i + 1) % poly.length]; const dx = w[0] - v[0], dz = w[1] - v[1]; const l = Math.hypot(dx, dz); return [dz / l, -dx / l]; });
}
function offset(poly, o) {
  const n = edgeNormals(poly);
  return poly.map((v, i) => {
    const a = n[(i + poly.length - 1) % poly.length], b = n[i];
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    return [v[0] + o * (a[0] + b[0]) / k, v[1] + o * (a[1] + b[1]) / k];
  });
}

// Flache Facetten: jedes Dreieck bekommt seine eigene Normale.
function flat(tris) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return g;
}

function pushQuad(out, a, b, c, d, expect) {
  // a-b unten, d-c oben (gegen den Uhrzeigersinn von außen gesehen, wird bei Bedarf gedreht)
  const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(d, a));
  if (n.dot(expect) < 0) { [b, d] = [d, b]; }
  out.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  // zweites Dreieck: b-c-d bzw. gedreht
  const n2 = new Vector3().subVectors(c, b).cross(new Vector3().subVectors(d, b));
  if (n2.dot(expect) < 0) out.push(b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z);
  else out.push(b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
}
function pushTri(out, a, b, c, expect) {
  const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
  if (n.dot(expect) < 0) [b, c] = [c, b];
  out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

/* ---------- Zarge ---------- */
export function bezelGeometry() {
  const { yB, yT, chamfer: ch, wall } = DIM;
  const base = octagon();
  // Profil (Versatz o nach außen, Höhe y): außen hoch, Fase, Kranz, Fase, innen hinab.
  const prof = [[0, yB], [0, yT - ch], [-ch, yT], [-(wall - ch), yT], [-wall, yT - ch], [-wall, yB + 0.15]];
  const rows = prof.map(([o, y]) => offset(base, o).map(([x, z]) => new Vector3(x, y, z)));
  const nrm = edgeNormals(base);
  const tris = [];
  for (let r = 0; r < prof.length - 1; r++) {
    const [o1, y1] = prof[r], [o2, y2] = prof[r + 1];
    const No = (y2 - y1), Ny = -(o2 - o1);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const expect = new Vector3(nrm[i][0] * No, Ny, nrm[i][1] * No);
      pushQuad(tris, rows[r][i], rows[r][j], rows[r + 1][j], rows[r + 1][i], expect);
    }
  }
  return flat(tris);
}

// Galerie: schließt die Zarge nach unten und läuft geschwungen ins Band.
export function galleryGeometry() {
  const { yB, yGal } = DIM;
  const base = octagon();
  const steps = 7;
  const rows = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, e = 1 - Math.pow(1 - t, 1.8);
    const y = yB - (yB - yGal) * t;
    const sx = 1 - 0.46 * e, sz = 1 - 0.8 * e;
    rows.push(base.map(([x, z]) => new Vector3(x * sx, y, z * sz)));
  }
  const nrm = edgeNormals(base);
  const pos = [], idx = [];
  // Jede Seite separat: horizontal harte Kanten, entlang der Schwingung weich.
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8, start = pos.length / 3;
    for (const row of rows) pos.push(row[i].x, row[i].y, row[i].z, row[j].x, row[j].y, row[j].z);
    for (let s = 0; s < steps; s++) {
      const a = start + s * 2;
      const A = rows[s][i], B = rows[s][j], D = rows[s + 1][i];
      const n = new Vector3().subVectors(B, A).cross(new Vector3().subVectors(D, A));
      const out = new Vector3(nrm[i][0], -0.4, nrm[i][1]);
      if (n.dot(out) >= 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- Stein im Treppenschliff ---------- */
export function stoneGeometry() {
  const { wall } = DIM;
  const girdle = offset(octagon(), -wall - 0.02);
  const W = DIM.W - wall;
  const rowsSpec = [
    // [Versatz, y]
    [-1.55, 15.42],   // Tafel
    [-0.72, 14.98],   // Krone, obere Treppe
    [0, 14.38],       // Rundiste oben
    [0, 14.22],       // Rundiste unten
    [-0.95, 13.62],   // Pavillon, Treppe 1
    [-1.95, 13.02],   // Pavillon, Treppe 2
    [-(W - 0.35), 12.5], // Kiel
  ];
  const rows = rowsSpec.map(([o, y]) => offset(girdle, o).map(([x, z]) => new Vector3(x, y, z)));
  const center = new Vector3(0, 14.1, 0);
  const tris = [];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const A = rows[r][i], B = rows[r][j], C = rows[r + 1][j], D = rows[r + 1][i];
    const mid = new Vector3().add(A).add(B).add(C).add(D).multiplyScalar(0.25);
    pushQuad(tris, A, B, C, D, mid.sub(center));
  }
  const cap = (row, up) => {
    const c = row.reduce((s, v) => s.add(v), new Vector3()).multiplyScalar(1 / row.length);
    for (let i = 0; i < 8; i++) pushTri(tris, c, row[i], row[(i + 1) % 8], new Vector3(0, up, 0));
  };
  cap(rows[0], 1);
  cap(rows[rows.length - 1], -1);
  const g = flat(tris);
  // Innenreflexe des Treppenschliffs: helle und dunkle Stufen, zu den Enden hin wärmer und dunkler.
  const col = [];
  for (let t = 0; t < tris.length; t += 9) {
    const cx = (tris[t] + tris[t + 3] + tris[t + 6]) / 3, cy = (tris[t + 1] + tris[t + 4] + tris[t + 7]) / 3, cz = (tris[t + 2] + tris[t + 5] + tris[t + 8]) / 3;
    const band = cy > 15.3 ? .62 : cy > 14.4 ? .34 : cy > 14.2 ? .2 : cy > 13.62 ? 1 : cy > 13.02 ? .3 : .86;
    const side = .62 + .38 * Math.sin(Math.atan2(cz, cx) * 2 + .7);
    const ends = 1 - .45 * Math.min(1, Math.abs(cz) / DIM.L);
    const k = band * side * ends;
    for (let v = 0; v < 3; v++) col.push(1.0 * k, .56 * k, .27 * k);
  }
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

function fixWinding(g, expectFn) {
  // Prüft die Mehrheit der Dreiecke gegen die erwartete Außenrichtung und dreht sie bei Bedarf.
  const p = g.getAttribute("position"), idx = g.getIndex();
  const A = new Vector3(), B = new Vector3(), C = new Vector3();
  let good = 0, bad = 0;
  for (let t = 0; t < idx.count; t += 3 * 37) {
    A.fromBufferAttribute(p, idx.getX(t)); B.fromBufferAttribute(p, idx.getX(t + 1)); C.fromBufferAttribute(p, idx.getX(t + 2));
    const n = new Vector3().subVectors(B, A).cross(new Vector3().subVectors(C, A));
    const m = new Vector3().add(A).add(B).add(C).multiplyScalar(1 / 3);
    (expectFn(m, n) >= 0 ? good++ : bad++);
  }
  if (bad > good) {
    const arr = idx.array;
    for (let t = 0; t < arr.length; t += 3) { const x = arr[t + 1]; arr[t + 1] = arr[t + 2]; arr[t + 2] = x; }
    idx.needsUpdate = true;
    if (!g.getAttribute("normal") || g.userData.recompute !== false) g.computeVertexNormals();
  }
}
