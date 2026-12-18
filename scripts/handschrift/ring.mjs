// Bühne der Leistungsseite: derselbe Ring, dieselbe Materialinstanz und dasselbe Licht
// von der Makroaufnahme (Dynamik) über den Austritt aus der Produktseite bis zur
// frei drehbaren Ansicht (3D-Erlebnis). Gerendert wird nur, wenn sich etwas ändert.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  PMREMGenerator, Color, Vector3, Vector2, Quaternion, Euler, Shape, Path, ShapeGeometry, PlaneGeometry, BoxGeometry,
  BackSide, FrontSide, NeutralToneMapping, SRGBColorSpace, LinearSRGBColorSpace,
} from "three";
import { DIM, bandGeometry, innerGeometry, bezelGeometry, galleryGeometry, stoneGeometry } from "./geometry.mjs";
import { studioEnvironment, Engraving, engravingCanvasSize, PAGE, pageTexture, backdropTexture, shadowTexture } from "./textures.mjs";

const RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

export const MATERIALS = {
  kupfer: { label: "Kupfer", color: [0.955, 0.600, 0.480], roughness: 0.24 },
  gelbgold: { label: "Gelbgold", color: [1.0, 0.766, 0.336], roughness: 0.17 },
  silber: { label: "Silber", color: [0.962, 0.949, 0.921], roughness: 0.12 },
};

// Vordefinierte Blickrichtungen (Neigung beta, Drehung theta um die Steinachse, Zoom)
export const VIEWS = {
  vorne: { beta: 74, theta: 0, zoom: 1, focus: 0 },
  seite: { beta: 8, theta: 90, zoom: 1, focus: 0 },
  innenseite: { beta: 52, theta: 0, zoom: 3.3, focus: 1 },
  start: { beta: 40, theta: 76, zoom: 1, focus: 0 },
};

// Schlüsselpositionen der gemeinsamen Zeitleiste T:
// 0–1 Dynamik (Annäherung, Glanz und Gravur, Rückzug zur Produktseite)
// 1–2 Austritt aus der Website  ·  2–3 Ruhe und Bedienung  ·  3–4 Seitenansicht zum Kupferbogen
// Jede Schlüsselposition übernimmt die Werte der vorherigen und ändert nur, was sie nennt.
// lift: Abstand des Rings über der Seitenfläche entlang ihrer Normalen (negativ = in der Öffnung),
// free: Überblendung von der Seitenverankerung zur freien Ruheposition (rx, ry, rz).
const KEYS = [];
const K = (T, o) => KEYS.push({ ...(KEYS[KEYS.length - 1] || {}), T, ...o });
K(0.00, { tgt: [-3.2, -7.2, -1.0], att: 1, yaw: -8, pitch: 6, fit: [7, 7], beta: 50, theta: -10, lift: -11, free: 0, rx: 0, ry: 0, rz: 0, page: 0, prz: 0, dim: 1, ink: 0, cut: 0, glow: -1, env: 0, shadow: 1, show: 0, tring: 0 });
K(0.30, { tgt: [-3.6, -7.5, -.4], yaw: -16, pitch: 12, fit: [3.9, 3.9], beta: 52, theta: -12, ink: 1, env: .05 });
K(0.42, { yaw: -12, pitch: 14, glow: 0 });
K(0.64, { tgt: [-3.4, -7.4, -.4], yaw: -4, pitch: 16, fit: [4.2, 4.2], ink: 0, cut: 1, glow: 1, env: .08 });
K(0.82, { tgt: [8, 0, -6], att: .3, yaw: 8, pitch: 5, fit: [34, 30], beta: 26, theta: 58, glow: -1, env: 0, show: 1 });
K(1.00, { tgt: [0, 0, 0], att: 0, yaw: 0, pitch: 0, fit: [72, 46] });
K(1.18, { env: .05 });
K(1.38, { tring: .55, tgt: [8, -4, -6], pitch: 8, fit: [56, 40], beta: 20, theta: 56, page: -40, lift: -9, env: .12 });
K(1.50, { tring: .9, pitch: 8, fit: [44, 36], beta: 18, theta: 55, page: -62, lift: -5.5, dim: .96, env: .2 });
K(1.60, { tring: 1, pitch: 7, fit: [40, 34], beta: 17, theta: 54, page: -72, lift: -1.8, dim: .92, shadow: .55, env: .3 });
K(1.70, { pitch: 7, fit: [38, 34], beta: 22, theta: 57, page: -78, lift: 5, dim: .75, shadow: .2, env: .5 });
K(1.84, { tring: 1, pitch: 4, fit: [36, 34], beta: 33, theta: 68, page: -82, prz: -14, lift: 15, free: .6, dim: .3, shadow: 0, env: .8 });
K(2.00, { tring: 0, tgt: [0, 0, 0], pitch: 0, fit: [36, 34], beta: 40, theta: 76, page: -84, prz: -40, free: 1, dim: 0, show: 0, env: 1 });
K(3.00, {});
K(4.00, { beta: 2, theta: 0, env: 1.2 });
const FIELDS = Object.keys(KEYS[0]).filter((k) => k !== "T");

function sample(T) {
  let i = 0;
  while (i < KEYS.length - 2 && T > KEYS[i + 1].T) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = ease(clamp((T - a.T) / (b.T - a.T)));
  const out = {};
  for (const f of FIELDS) {
    const va = a[f], vb = b[f];
    out[f] = Array.isArray(va) ? va.map((v, k) => lerp(v, vb[k], t)) : lerp(va, vb, t);
  }
  return out;
}

// Gewicht der Handsteuerung: nur in der Ruhephase, mit kurzen Übergangszonen.
const manualWeight = (T) => clamp((T - 1.86) / .14) * (1 - clamp((T - 3.0) / .22));

export function supported() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch { return false; }
}

export async function createStage(host, opts = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "hs-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve });
  if (!gl) throw new Error("webgl2");
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTex = studioEnvironment();
  const env = pmrem.fromEquirectangular(envTex).texture;
  envTex.dispose(); pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 1;

  const camera = new PerspectiveCamera(24, 1, 0.5, 400);

  /* ---------- Ring ---------- */
  const pivot = new Group();      // Drehpunkt = optische Mitte
  const ring = new Group();
  ring.position.y = -2.6;
  pivot.add(ring);
  scene.add(pivot);

  const metal = new MeshPhysicalMaterial({ metalness: 1, roughness: .24, envMapIntensity: 1 });
  const [EW, EH] = engravingCanvasSize(DIM.engraveArc * DIM.R0, 2 * (DIM.bandW / 2 - DIM.ci));
  const engraving = new Engraving(EW, EH);
  const inner = new MeshPhysicalMaterial({
    metalness: 1, roughness: .2,
    normalMap: engraving.normalTex, normalScale: new Vector2(1, 1),
    aoMap: engraving.aoTex, aoMapIntensity: 1,
    map: engraving.inkTex,
    emissiveMap: engraving.glowTex, emissive: new Color(1, 1, 1), emissiveIntensity: 0,
  });
  // Rauchfarbener Stein: Innenreflexe über die Rückseiten der Facetten, darüber eine klare, spiegelnde Krone.
  const stoneBack = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  const stoneFront = new MeshPhysicalMaterial({ color: new Color("#ffffff"), metalness: 0, roughness: .02, transmission: 1, thickness: 2.4, ior: 1.54, attenuationColor: new Color("#a7643a"), attenuationDistance: 4.5, specularIntensity: 1, envMapIntensity: 1.6, side: FrontSide });

  const geos = [bandGeometry(), innerGeometry(), bezelGeometry(), galleryGeometry(), stoneGeometry()];
  const band = new Mesh(geos[0], metal);
  const innerMesh = new Mesh(geos[1], inner);
  const bezel = new Mesh(geos[2], metal);
  const gallery = new Mesh(geos[3], metal);
  const stoneB = new Mesh(geos[4], stoneBack); stoneB.renderOrder = 1;
  const stoneF = new Mesh(geos[4], stoneFront); stoneF.renderOrder = 2;
  ring.add(band, innerMesh, bezel, gallery, stoneB, stoneF);

  /* ---------- Produktseite mit Öffnung ---------- */
  const pageGroup = new Group();     // Drehpunkt: Unterkante der Seite
  const page = new Group();
  pageGroup.add(page);
  scene.add(pageGroup);
  pageGroup.position.set(0, -PAGE.h / 2, 0);
  page.position.set(-PAGE.w / 2, 0, 0);
  const [wx0, wy0, wx1, wy1] = PAGE.win;
  const shape = new Shape();
  shape.moveTo(0, 0); shape.lineTo(PAGE.w, 0); shape.lineTo(PAGE.w, PAGE.h); shape.lineTo(0, PAGE.h); shape.lineTo(0, 0);
  const hole = new Path();
  hole.moveTo(wx0, wy0); hole.lineTo(wx0, wy1); hole.lineTo(wx1, wy1); hole.lineTo(wx1, wy0); hole.lineTo(wx0, wy0);
  shape.holes.push(hole);
  const pageGeo = new ShapeGeometry(shape);
  const uv = pageGeo.getAttribute("uv"), pp = pageGeo.getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / PAGE.w, pp.getY(i) / PAGE.h);
  const fonts = await loadFonts();
  const pageTex = pageTexture(fonts);
  const pageMat = new MeshBasicMaterial({ map: pageTex, transparent: true, opacity: 1 });
  const pageMesh = new Mesh(pageGeo, pageMat);
  page.add(pageMesh);
  // Schmale räumliche Kanten der Öffnung; die obere ist die Vorderkante, die zwischen Stein und Band liegt.
  const lipMat = new MeshStandardMaterial({ color: new Color("#3b2d31"), roughness: .6, metalness: 0, transparent: true });
  const edgeMat = new MeshBasicMaterial({ color: new Color("#cdb79c"), transparent: true });
  const lipDepth = .7, lipT = .14;
  const lips = [
    [wx1 - wx0, lipT, (wx0 + wx1) / 2, wy1 - lipT / 2],
    [wx1 - wx0, lipT, (wx0 + wx1) / 2, wy0 + lipT / 2],
    [lipT, wy1 - wy0, wx0 + lipT / 2, (wy0 + wy1) / 2],
    [lipT, wy1 - wy0, wx1 - lipT / 2, (wy0 + wy1) / 2],
  ].map(([w, h, x, y], i) => { const m = new Mesh(new BoxGeometry(w, h, lipDepth), i < 2 ? edgeMat : lipMat); m.position.set(x, y, -lipDepth / 2); page.add(m); return m; });
  // Produktaufnahme hinter der Öffnung: ein geschlossener Kasten, damit man unter keinem Winkel unter die Seite sieht.
  const depth = 24, ww = wx1 - wx0, wh = wy1 - wy0;
  const backMat = new MeshBasicMaterial({ map: backdropTexture(), transparent: true });
  const wallMat = new MeshBasicMaterial({ color: new Color("#0e0a0d"), transparent: true, side: BackSide });
  const back = new Mesh(new PlaneGeometry(ww, wh), backMat);
  back.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, -depth);
  page.add(back);
  // Dunkle Tischfläche vor der Seite: deckt den Kasten ab, sobald sich die Seite nach hinten legt.
  const tableMat = new MeshBasicMaterial({ color: new Color("#0d0b0e"), transparent: true, opacity: 0 });
  const table = new Mesh(new PlaneGeometry(PAGE.w + 120, 70), tableMat);
  table.position.set(PAGE.w / 2, -35, -.02);
  page.add(table);
  const box = new Mesh(new BoxGeometry(ww, wh, depth), wallMat);
  box.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, -depth / 2);
  page.add(box);
  const shadowMat = new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: 0x000000 });
  shadowMat.alphaMap = shadowMat.map;
  const shadow = new Mesh(new PlaneGeometry(20, 9), shadowMat);
  shadow.renderOrder = 0;
  shadow.position.set((wx0 + wx1) / 2, wy0 + 6, -depth + .1);
  page.add(shadow);

  /* ---------- Zustand ---------- */
  const S = {
    T: opts.T ?? 2, focus: null, w: 1, h: 1,
    manual: { beta: 0, theta: 0, zoom: 1, focus: 0 },
    material: "kupfer", matFrom: null, matT: 1,
    tween: null, glowRun: null, active: true, disposed: false, frame: 0, frames: 0,
    custom: false, lastVisible: false, reduced: !!opts.reduced, paused: false,
  };

  const original = opts.paths || [];
  engraving.setSources(original);
  engraving.setPaths(original, opts.box || [60, 30, 960, 300], opts.stroke || 17);

  const applyMaterial = (t) => {
    const to = MATERIALS[S.material], from = MATERIALS[S.matFrom || S.material];
    const k = easeOut(t);
    const col = new Color().setRGB(lerp(from.color[0], to.color[0], k), lerp(from.color[1], to.color[1], k), lerp(from.color[2], to.color[2], k), LinearSRGBColorSpace);
    for (const m of [metal, inner]) { m.color.copy(col); }
    metal.roughness = lerp(from.roughness, to.roughness, k);
    inner.roughness = Math.max(.08, metal.roughness - .04);
  };
  applyMaterial(1);

  /* ---------- Größe und Kamera ---------- */
  const resize = () => {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    S.w = w; S.h = h;
    const budget = opts.pixelBudget || (matchMedia("(pointer: coarse)").matches ? 1.6e6 : 3.2e6);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    invalidate();
  };

  const tmpV = new Vector3(), q = new Quaternion(), qx = new Quaternion(), qy = new Quaternion();
  const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

  const pose = () => {
    const k = sample(S.T);
    const w = manualWeight(S.T);
    // Material-Überblendung
    if (S.matT < 1) { S.matT = Math.min(1, (performance.now() - S.matStart) / 220); applyMaterial(S.matT); }
    // Ring
    const beta = (k.beta + w * S.manual.beta) * RAD, theta = (k.theta + w * S.manual.theta) * RAD;
    qx.setFromAxisAngle(X, beta); qy.setFromAxisAngle(Y, theta);
    pivot.quaternion.copy(qx).multiply(qy);
    // Seite
    pageGroup.rotation.x = k.page * RAD;
    pageGroup.position.z = k.prz;
    pageGroup.updateMatrixWorld(true);
    // Ring: in der Öffnung verankert, steigt entlang der Seitennormalen und löst sich dann.
    const anchor = page.localToWorld(tmpV.set((PAGE.win[0] + PAGE.win[2]) / 2, (PAGE.win[1] + PAGE.win[3]) / 2 - .8, k.lift));
    pivot.position.set(lerp(anchor.x, k.rx, k.free), lerp(anchor.y, k.ry, k.free), lerp(anchor.z, k.rz, k.free));
    pageGroup.visible = k.dim > .01 && k.show > .01 || S.T < 1.99 && S.T > .7;
    pageMat.opacity = clamp(k.show * 1.4) * clamp(k.dim * 4);
    pageMat.color.setScalar(.12 + .88 * clamp(k.dim));
    lipMat.opacity = edgeMat.opacity = pageMat.opacity;
    backMat.opacity = wallMat.opacity = pageMat.opacity;
    tableMat.opacity = clamp(k.show * 1.4) * clamp(-k.page / 30) * clamp(k.dim * 3);
    // Schatten unter der Fassung auf dem Grund der Aufnahme
    shadow.visible = k.shadow > .01 && pageGroup.visible;
    // Schatten auf dem Grund der Aufnahme, genau unter dem Ring; wird mit dem Abstand weicher.
    const rise = clamp((k.lift + 11) / 12);
    shadowMat.opacity = k.shadow * pageMat.opacity * (1 - rise * .75);
    shadow.scale.set(1 + rise * .7, 1 + rise * .5, 1);
    // Gravur
    const cut = k.cut;
    inner.normalScale.set(cut, cut);
    inner.aoMapIntensity = cut;
    // Makro: die Innenseite liegt im Schatten der Schiene, etwas mehr Umgebungslicht
    inner.envMapIntensity = lerp(2.1, 1, clamp((S.T - .6) / .35));
    if (engraving.setInk(clamp(k.ink))) inner.map.needsUpdate = true;
    const glowLocal = S.glowRun ? S.glowRun.t : k.glow;
    if (glowLocal >= 0 && glowLocal <= 1.15) { engraving.setGlow(glowLocal, .1, 1); inner.emissiveIntensity = 1.15 * (S.glowRun ? S.glowRun.strength : 1); }
    else if (inner.emissiveIntensity) { engraving.clearGlow(); inner.emissiveIntensity = 0; }
    // Licht: Spiegelung des Papiers wandert einmal über das Metall
    scene.environmentRotation.set(0, (k.env * 64 - 18) * RAD, 0);
    // Kamera
    pivot.updateMatrixWorld(true);
    const target = new Vector3(...k.tgt);
    if (k.tring > 0) target.lerp(pivot.position, k.tring);
    if (k.att > 0) {
      const local = new Vector3(...KEYS[0].tgt);
      const onRing = ring.localToWorld(local.clone());
      target.lerp(onRing, k.att);
    }
    if (S.manual.focus > 0 && w > 0) {
      const onBand = ring.localToWorld(new Vector3(0, -DIM.R0 + .2, 0));
      target.lerp(onBand, S.manual.focus * w * .92);
    }
    const zoom = Math.pow(S.manual.zoom, w);
    const fov = camera.fov * RAD;
    const f = S.focus || { x: 0, y: 0, w: S.w, h: S.h };
    const fH = f.h / S.h, fW = f.w / S.w;
    const dist = Math.max(k.fit[1] / (2 * Math.tan(fov / 2) * fH), k.fit[0] / (2 * Math.tan(fov / 2) * fW * camera.aspect)) / zoom;
    const yaw = k.yaw * RAD, pitch = k.pitch * RAD;
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.near = Math.max(.2, dist * .05); camera.far = dist + 200;
    camera.lookAt(target);
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    camera.setViewOffset(S.w, S.h, -(cx - S.w / 2), -(cy - S.h / 2), S.w, S.h);
    camera.updateProjectionMatrix();
    // Sichtbarkeit der Gravur (für den Lichtsaum beim Entdecken)
    const th = ((k.theta + w * S.manual.theta) % 360 + 540) % 360 - 180;
    const bt = k.beta + w * S.manual.beta;
    S.engravingVisible = w > .9 && Math.abs(th) < 26 && bt > 24 && bt < 72;
    return k;
  };

  const render = () => {
    S.frame = 0;
    if (S.disposed || !S.active) return;
    const now = performance.now();
    let again = false;
    if (S.tween) {
      const t = clamp((now - S.tween.start) / S.tween.dur);
      const e = S.tween.ease(t);
      for (const key of ["beta", "theta", "zoom", "focus"]) S.manual[key] = lerp(S.tween.from[key], S.tween.to[key], e);
      if (t >= 1) S.tween = null; else again = true;
    }
    if (S.glowRun) {
      const t = clamp((now - S.glowRun.start) / S.glowRun.dur);
      S.glowRun.t = -.1 + t * 1.25; S.glowRun.strength = Math.sin(Math.PI * Math.min(1, t * 1.1)) * .9 + .1;
      if (t >= 1) { S.glowRun = null; } again = true;
    }
    if (S.matT < 1) again = true;
    pose();
    if (S.engravingVisible && !S.lastVisible && !S.reduced && !S.paused && !S.glowRun && S.userMoved) playGlow();
    S.lastVisible = S.engravingVisible;
    renderer.render(scene, camera);
    S.frames++;
    opts.onFrame?.(S);
    if (again) invalidate();
  };
  const invalidate = () => { if (!S.frame && !S.disposed && S.active) S.frame = requestAnimationFrame(render); };

  const playGlow = () => {
    if (S.reduced || S.paused) return;
    S.glowRun = { start: performance.now(), dur: 1100, t: -.1, strength: 0 };
    invalidate();
  };

  /* ---------- Bedienung ---------- */
  const tweenTo = (to, dur = 720) => {
    const from = { ...S.manual };
    // Kürzester Weg für die Drehung
    let d = ((to.theta - from.theta) % 360 + 540) % 360 - 180;
    const target = { beta: to.beta, theta: from.theta + d, zoom: to.zoom, focus: to.focus ?? 0 };
    if (S.reduced || S.paused || dur === 0) { Object.assign(S.manual, target); S.tween = null; invalidate(); return; }
    S.tween = { from, to: target, start: performance.now(), dur, ease: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) };
    invalidate();
  };
  const base = () => sample(Math.min(3, Math.max(2, S.T)));
  const view = (name, o = {}) => {
    const v = VIEWS[name] || VIEWS.start;
    const b = base();
    S.userMoved = true;
    tweenTo({ beta: v.beta - b.beta, theta: v.theta - b.theta, zoom: v.zoom, focus: v.focus }, o.instant ? 0 : (o.dur || 760));
  };
  const rotateBy = (dTheta, dBeta = 0) => {
    S.tween = null;
    S.manual.theta += dTheta;
    const b = base();
    S.manual.beta = clamp(b.beta + S.manual.beta + dBeta, 4, 80) - b.beta;
    S.userMoved = true;
    invalidate();
  };
  const zoomBy = (f) => { S.tween = null; S.manual.zoom = clamp(S.manual.zoom * f, .72, 3); invalidate(); };

  // Zeiger: horizontale Bewegung dreht, vertikales Wischen bleibt beim Scrollen der Seite.
  const ac = new AbortController();
  const target = opts.input || host;
  let drag = null;
  target.addEventListener("pointerdown", (e) => {
    if (!S.interactive || e.button > 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: null, type: e.pointerType };
  }, { signal: ac.signal });
  target.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.mode) {
      if (Math.hypot(dx, dy) < 7) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.1) drag.mode = "turn";
      else if (drag.type === "mouse" || drag.type === "pen") drag.mode = "tilt";
      else { drag = null; return; }
      target.setPointerCapture?.(e.pointerId);
      target.classList.add("is-dragging");
      opts.onInteract?.("drag");
    }
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.mode === "turn") rotateBy(dx * .42, drag.type === "touch" ? 0 : dy * .12);
    else rotateBy(dx * .2, dy * .3);
    e.preventDefault();
  }, { signal: ac.signal });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    target.classList.remove("is-dragging");
  };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) target.addEventListener(t, end, { signal: ac.signal });

  if (opts.keyboard) opts.keyboard.addEventListener("keydown", (e) => {
    if (!S.interactive) return;
    const map = { ArrowLeft: () => rotateBy(-15), ArrowRight: () => rotateBy(15), ArrowUp: () => rotateBy(0, -8), ArrowDown: () => rotateBy(0, 8), "+": () => zoomBy(1.15), "=": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15), Home: () => view("start"), "0": () => view("start") };
    const fn = map[e.key];
    if (!fn) return;
    e.preventDefault();
    fn();
  }, { signal: ac.signal });

  /* ---------- Lebenszyklus ---------- */
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => { S.active = entry.isIntersecting && !document.hidden; if (S.active) invalidate(); }, { rootMargin: "120px" });
  io.observe(host);
  const vis = () => { S.active = !document.hidden; if (S.active) invalidate(); };
  document.addEventListener("visibilitychange", vis, { signal: ac.signal });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); opts.onFail?.("context"); }, { signal: ac.signal });

  host.prepend(canvas);
  resize();
  // Erstes Bild synchron vorbereiten (Shader kompilieren), dann einblenden.
  pose();
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  const api = {
    canvas,
    setTimeline(T) { if (T === S.T) return; S.T = T; S.interactive = manualWeight(T) > .6; invalidate(); },
    setFocus(rect) { S.focus = rect; invalidate(); },
    setReduced(v) { S.reduced = v; },
    setPaused(v) { S.paused = v; if (v) { S.glowRun = null; if (S.tween) { Object.assign(S.manual, S.tween.to); S.tween = null; } } invalidate(); },
    material(name) {
      if (!MATERIALS[name] || name === S.material) return;
      S.matFrom = S.material; S.material = name; S.matStart = performance.now();
      S.matT = S.reduced ? 1 : 0; if (S.matT === 1) applyMaterial(1);
      invalidate();
    },
    view, rotateBy, zoomBy,
    reset() { S.userMoved = false; tweenTo({ beta: 0, theta: 0, zoom: 1, focus: 0 }, S.reduced ? 0 : 680); },
    engrave(paths, box, stroke) {
      engraving.setSources(paths);
      engraving.setPaths(paths, box, stroke);
      S.custom = true;
      invalidate();
    },
    restore() {
      engraving.setSources(original);
      engraving.setPaths(original, opts.box || [60, 30, 960, 300], opts.stroke || 17);
      S.custom = false;
      invalidate();
    },
    glow: playGlow,
    state: () => ({ T: S.T, beta: base().beta + S.manual.beta, theta: base().theta + S.manual.theta, zoom: S.manual.zoom, material: S.material, custom: S.custom, frames: S.frames, interactive: !!S.interactive, engravingVisible: !!S.engravingVisible }),
    render() { pose(); renderer.render(scene, camera); },
    snapshot(type = "image/webp", quality = .9) { pose(); renderer.render(scene, camera); return canvas.toDataURL(type, quality); },
    invalidate,
    dispose() {
      S.disposed = true; cancelAnimationFrame(S.frame); ac.abort(); ro.disconnect(); io.disconnect();
      engraving.dispose(); env.dispose(); pageTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of [metal, inner, stoneBack, stoneFront, pageMat, lipMat, edgeMat, backMat, wallMat, tableMat, shadowMat]) m.dispose();
      renderer.dispose(); canvas.remove();
    },
  };
  S.interactive = manualWeight(S.T) > .6;
  return api;
}

async function loadFonts() {
  const serif = '"Cormorant Atelier", Georgia, serif', sans = '"Inter", system-ui, sans-serif';
  try {
    await Promise.all([
      document.fonts.load(`300 40px ${serif}`), document.fonts.load(`italic 300 40px ${serif}`), document.fonts.load(`italic 400 40px ${serif}`),
      document.fonts.load(`400 20px ${sans}`), document.fonts.load(`500 20px ${sans}`),
    ]);
  } catch { /* Systemschrift genügt als Rückfall */ }
  return { serif, sans };
}
