/* Immersive-3D-Demo von bräuer.digital: eine Tischleuchte aus echter Geometrie, gerendert mit WebGL.
   Keine Abhängigkeiten, keine externen Daten. Wird erst auf Klick geladen (assets/js/leistungen.js).
   start(root) wirft einen Fehler, wenn WebGL fehlt – dann bleibt das Standbild stehen. */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/* ---------- kleine Matrix-Helfer (spaltenweise, wie WebGL) ---------- */
const m4 = {
  ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
  },
  look(e, c, up) {
    const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  },
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  trans(x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const xform = (m, p, w = 1) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w, m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w];

/* ---------- Geometrie: Rotationskörper aus einem Profil (r, y), unten nach oben ---------- */
function lathe(profile, segs = 96, flip = false) {
  const pos = [], nor = [], idx = [];
  const n = profile.length;
  for (let i = 0; i < n; i++) {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)];
    let nr = b[1] - a[1], ny = -(b[0] - a[0]);
    const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    if (flip) { nr = -nr; ny = -ny; }
    for (let s = 0; s <= segs; s++) {
      const t = (s / segs) * TAU, c = Math.cos(t), si = Math.sin(t);
      pos.push(profile[i][0] * c, profile[i][1], profile[i][0] * si);
      nor.push(nr * c, ny, nr * si);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < segs; s++) {
    const a = i * (segs + 1) + s, b = a + segs + 1;
    if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos, nor, idx };
}
const arc = (cx, cy, r, a0, a1, steps) => Array.from({ length: steps + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / steps; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

/* ---------- Shader ---------- */
const VS = `attribute vec3 aPos;attribute vec3 aNor;uniform mat4 uVP,uM;uniform mat3 uN;varying vec3 vW,vN,vL;
void main(){vec4 w=uM*vec4(aPos,1.);vW=w.xyz;vN=uN*aNor;vL=aPos;gl_Position=uVP*w;}`;
const FS = `precision highp float;varying vec3 vW,vN,vL;
uniform vec3 uCam,uColor,uEmit,uBulb;uniform float uMetal,uRough,uBrushed,uKnurl;
float h(float n){return fract(sin(n)*43758.5453);}
vec3 env(vec3 d,float r){float y=d.y;vec3 c=mix(vec3(.018,.02,.026),vec3(.085,.075,.07),smoothstep(-.25,.7,y));
float s1=pow(max(dot(d,normalize(vec3(.35,.85,.45))),0.),mix(80.,5.,r));float s2=pow(max(dot(d,normalize(vec3(-.95,.25,.2))),0.),mix(48.,4.,r));
float s3=pow(max(dot(d,normalize(vec3(.2,.1,-1.))),0.),mix(30.,3.,r));
c+=vec3(1.,.95,.9)*s1*mix(2.1,.22,r)+vec3(.85,.86,1.)*s2*mix(1.2,.12,r)+vec3(.9,.8,.7)*s3*mix(.7,.08,r)+vec3(1.,.66,.36)*smoothstep(0.,-.7,y)*.1;return c;}
void main(){vec3 N=normalize(vN);float rough=uRough;
if(uKnurl>.5){float t=atan(vL.z,vL.x);vec3 tg=vec3(-sin(t),0.,cos(t));N=normalize(N+tg*sin(t*72.)*.35*step(.012,vL.y)*step(vL.y,.098));}
if(uBrushed>.5){rough=clamp(rough+(h(floor(vL.y*700.))-.5)*.1,.05,1.);}
vec3 V=normalize(uCam-vW),R=reflect(-V,N);float NdV=max(dot(N,V),.001);
vec3 F0=mix(vec3(.04),uColor,uMetal);vec3 F=F0+(1.-F0)*pow(1.-NdV,5.);
vec3 L=normalize(vec3(.5,.9,.6)),H=normalize(L+V);float a=max(rough*rough,.002);float NdH=max(dot(N,H),0.),NdL=max(dot(N,L),0.);
float D=a*a/(3.14159*pow(NdH*NdH*(a*a-1.)+1.,2.));float k=(rough+1.)*(rough+1.)/8.;float G=NdL/(NdL*(1.-k)+k)*NdV/(NdV*(1.-k)+k);
vec3 spec=D*G*F/(4.*NdL*NdV+.001)*NdL*vec3(1.,.95,.88)*1.3;
vec3 kd=(1.-F)*(1.-uMetal);
vec3 Lb=uBulb-vW;float db=length(Lb);Lb/=db;float bl=max(dot(N,Lb),0.)/(1.+db*db*3.2);vec3 bulb=vec3(1.,.68,.38)*bl*4.2;
vec3 col=kd*uColor*(NdL*vec3(1.,.95,.88)*1.25+env(N,1.)*.9+bulb)+env(R,rough)*F+spec+uMetal*uColor*bulb*.35+uEmit;
col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}`;
const FLOOR_VS = `attribute vec3 aPos;uniform mat4 uVP;varying vec2 vP;void main(){vP=aPos.xz;gl_Position=uVP*vec4(aPos,1.);}`;
const FLOOR_FS = `precision highp float;varying vec2 vP;void main(){float r=length(vP);float sh=smoothstep(.95,.1,r)*.62;
float pool=exp(-r*r*2.4)*.22;gl_FragColor=vec4(vec3(1.,.68,.38)*pool,sh);}`;

/* ---------- Szene ---------- */
const COPPER = [0.955, 0.638, 0.538];
function buildScene() {
  const parts = [];
  const add = (geo, mat, m = m4.ident()) => parts.push({ geo, mat, m });
  // Standfuß: flacher Stein mit gerundeter Kante
  add(lathe([[0, 0], [0.5, 0], ...arc(0.5, 0.045, 0.045, -Math.PI / 2, Math.PI / 2, 10), [0, 0.09]]), { color: [0.04, 0.038, 0.043], metal: 0, rough: 0.6 });
  // Stiel und Gelenkring
  add(lathe([[0.024, 0.09], [0.024, 1.27]], 40), { color: COPPER, metal: 1, rough: 0.22 });
  add(lathe(arc(0.036, 0.0, 0.016, -Math.PI / 2, Math.PI * 1.5, 16), 48), { color: COPPER, metal: 1, rough: 0.2 }, m4.trans(0, 0.42, 0));
  add(lathe(arc(0, 1.285, 0.032, -Math.PI / 2, Math.PI / 2, 14), 40), { color: COPPER, metal: 1, rough: 0.18 });
  // Schirm außen (gebürstetes Kupfer) und innen (warm leuchtend)
  const shade = [[0.43, 0.8], [0.44, 0.81], [0.4, 0.88], [0.33, 0.98], [0.24, 1.1], [0.15, 1.22], [0.12, 1.25], [0.06, 1.262], [0.024, 1.265]];
  add(lathe(shade, 128), { color: COPPER, metal: 1, rough: 0.34, brushed: 1 });
  add(lathe(shade.map(([r, y]) => [r - 0.008, y - 0.004]), 128, true), { color: [1, 0.9, 0.78], metal: 0, rough: 0.8, emit: [0.55, 0.32, 0.16] });
  // Leuchtmittel
  add(lathe(arc(0, 1.06, 0.075, -Math.PI / 2, Math.PI / 2, 14), 40), { color: [1, 1, 1], metal: 0, rough: 0.5, emit: [3.2, 2.3, 1.4] });
  // Dimmer auf der Rückseite (Drehregler, Achse zeigt nach hinten)
  const knob = m4.mul(m4.trans(0, 0.047, -0.5), m4.rotX(-Math.PI / 2));
  add(lathe([[0, 0], [0.034, 0], [0.034, 0.1], [0.03, 0.108], [0, 0.108]], 72), { color: COPPER, metal: 1, rough: 0.28, knurl: 1 }, knob);
  // Kabel nach hinten auf der Tischfläche
  add(lathe([[0.014, 0], [0.014, 0.9]], 24), { color: [0.08, 0.08, 0.09], metal: 0, rough: 0.9 }, m4.mul(m4.trans(0.12, 0.014, -0.45), m4.rotX(-Math.PI / 2)));
  return parts;
}

export const HOTSPOTS = [
  { id: "schirm", p: [0.24, 1.0, 0.2], n: norm([0.6, 0.45, 0.5]) },
  { id: "fuss", p: [-0.4, 0.07, 0.29], n: norm([-0.7, 0.35, 0.55]) },
  { id: "dimmer", p: [0, 0.047, -0.61], n: [0, 0.1, -1] },
];

const VIEW = { az: 0.42, el: 0.2, dist: 3.25, ty: 0.6 };
const LIMITS = { el: [0.02, 0.85], dist: [1.9, 4.6] };

export function start(root, { reducedMotion = false, onChange = () => {} } = {}) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true }) || canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error("WebGL nicht verfügbar");

  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("Shader: " + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Programm: " + gl.getProgramInfoLog(p));
    const loc = (n) => gl.getUniformLocation(p, n);
    return { p, loc, aPos: gl.getAttribLocation(p, "aPos"), aNor: gl.getAttribLocation(p, "aNor") };
  };
  const prog = compile(VS, FS), floor = compile(FLOOR_VS, FLOOR_FS);
  const U = Object.fromEntries(["uVP", "uM", "uN", "uCam", "uColor", "uEmit", "uBulb", "uMetal", "uRough", "uBrushed", "uKnurl"].map((n) => [n, prog.loc(n)]));
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const parts = buildScene().map(({ geo, mat, m }) => ({
    mat, m, n: [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]],
    pos: buf(new Float32Array(geo.pos)), nor: buf(new Float32Array(geo.nor)), idx: buf(new Uint16Array(geo.idx), gl.ELEMENT_ARRAY_BUFFER), count: geo.idx.length,
  }));
  const floorBuf = buf(new Float32Array([-2, 0, -2, 2, 0, -2, -2, 0, 2, 2, 0, 2]));

  root.prepend(canvas);
  canvas.className = "d3-canvas";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "slider");
  canvas.setAttribute("aria-label", "Demo-Leuchte in 3D drehen");
  canvas.setAttribute("aria-valuemin", "0");
  canvas.setAttribute("aria-valuemax", "359");
  canvas.setAttribute("aria-describedby", root.dataset.help || "");

  const cam = { ...VIEW }, goal = { ...VIEW };
  let vel = 0, raf = 0, w = 0, h = 0, vp = m4.ident(), eye = [0, 0, 0], lost = false, lastFrame = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, Math.round(root.clientWidth * dpr)); h = Math.max(1, Math.round(root.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    request();
  };
  const ro = new ResizeObserver(resize); ro.observe(root);

  function draw() {
    const { az, el, dist, ty } = cam;
    const target = [0, ty, 0];
    eye = [target[0] + dist * Math.sin(az) * Math.cos(el), target[1] + dist * Math.sin(el), target[2] + dist * Math.cos(az) * Math.cos(el)];
    vp = m4.mul(m4.persp(32 * DEG, w / h, 0.1, 30), m4.look(eye, target, [0, 1, 0]));
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    // Kontaktschatten und Lichtkegel auf der Tischfläche
    gl.useProgram(floor.p); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(floor.loc("uVP"), false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, floorBuf); gl.enableVertexAttribArray(floor.aPos); gl.vertexAttribPointer(floor.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(floor.aPos);
    gl.depthMask(true); gl.disable(gl.BLEND);
    // Leuchte
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uCam, eye); gl.uniform3fv(U.uBulb, [0, 1.06, 0]);
    gl.enableVertexAttribArray(prog.aPos); gl.enableVertexAttribArray(prog.aNor);
    for (const pt of parts) {
      const mt = pt.mat;
      gl.uniformMatrix4fv(U.uM, false, pt.m); gl.uniformMatrix3fv(U.uN, false, pt.n);
      gl.uniform3fv(U.uColor, mt.color); gl.uniform3fv(U.uEmit, mt.emit || [0, 0, 0]);
      gl.uniform1f(U.uMetal, mt.metal); gl.uniform1f(U.uRough, mt.rough); gl.uniform1f(U.uBrushed, mt.brushed || 0); gl.uniform1f(U.uKnurl, mt.knurl || 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, pt.pos); gl.vertexAttribPointer(prog.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, pt.nor); gl.vertexAttribPointer(prog.aNor, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pt.idx); gl.drawElements(gl.TRIANGLES, pt.count, gl.UNSIGNED_SHORT, 0);
    }
    // Detailpunkte auf den Bildschirm projizieren
    const spots = HOTSPOTS.map((s) => {
      const c = xform(vp, s.p), cw = vp[3] * s.p[0] + vp[7] * s.p[1] + vp[11] * s.p[2] + vp[15];
      const facing = dot(s.n, norm(sub(eye, s.p)));
      return { id: s.id, x: (c[0] / cw * 0.5 + 0.5) * 100, y: (0.5 - c[1] / cw * 0.5) * 100, visible: facing > 0.18 };
    });
    const turned = Math.round((((-cam.az + VIEW.az) / DEG) % 360 + 360) % 360);
    root.dataset.az = String(turned);
    canvas.setAttribute("aria-valuenow", String(turned));
    canvas.setAttribute("aria-valuetext", `${turned}° gedreht – Blick ${["von vorn", "von rechts", "von hinten", "von links"][Math.round(turned / 90) % 4]}`);
    root.dataset.zoom = cam.dist.toFixed(2);
    onChange({ spots, az: cam.az, dist: cam.dist });
  }

  // Zeitbasierte Bewegung: gleich schnell bei 30 oder 120 Bildern pro Sekunde
  function frame(now) {
    raf = 0;
    if (lost) return;
    const dt = Math.min(100, lastFrame ? now - lastFrame : 16.7); lastFrame = now;
    const f = dt / 16.7, ease = 1 - Math.exp(-dt / 105);
    let moving = false;
    if (Math.abs(vel) > 0.0004) { goal.az += vel * f; vel *= Math.pow(0.92, f); moving = true; } else vel = 0;
    for (const k of ["az", "el", "dist", "ty"]) {
      const d = goal[k] - cam[k];
      if (Math.abs(d) > 0.0005) { cam[k] += reducedMotion ? d : d * ease; moving = true; } else cam[k] = goal[k];
    }
    draw();
    if (moving) request(); else lastFrame = 0;
  }
  function request() { if (!raf) raf = requestAnimationFrame(frame); }

  const api = {
    turn(deg) { goal.az -= deg * DEG; vel = 0; request(); },
    tilt(deg) { goal.el = clamp(goal.el + deg * DEG, ...LIMITS.el); request(); },
    zoom(f) { goal.dist = clamp(goal.dist * f, ...LIMITS.dist); request(); },
    reset() { Object.assign(goal, VIEW); goal.az = cam.az + ((((VIEW.az - cam.az) % TAU) + TAU + Math.PI) % TAU) - Math.PI; vel = 0; request(); },
    focus(id) {
      const s = HOTSPOTS.find((x) => x.id === id); if (!s) return;
      const want = Math.atan2(s.n[0], s.n[2]);
      goal.az = cam.az + ((((want - cam.az) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
      const low = id === "fuss" || id === "dimmer";
      goal.el = clamp(low ? 0.22 : 0.18, ...LIMITS.el);
      goal.ty = low ? 0.32 : 0.82;
      goal.dist = low ? 2.3 : 2.5; vel = 0; request();
    },
    destroy() { ro.disconnect(); cancelAnimationFrame(raf); canvas.remove(); },
  };

  /* Maus und Touch: waagerecht ziehen dreht. Senkrecht wischen bleibt auf dem Handy normales Scrollen
     (touch-action: pan-y im CSS); zwei Finger zoomen. */
  const pts = new Map();
  let last = null, start = null, pinch = 0, lastT = 0, dragging = false;
  canvas.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
    last = start = [e.clientX, e.clientY]; lastT = performance.now(); vel = 0; dragging = e.pointerType === "mouse";
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) api.zoom(pinch / d); pinch = d; return;
    }
    // Touch: erst drehen, wenn eindeutig waagerecht gezogen wird (senkrecht scrollt die Seite)
    if (!dragging) { const ax = Math.abs(e.clientX - start[0]), ay = Math.abs(e.clientY - start[1]); if (ax < 8 || ax < ay) return; dragging = true; last = [e.clientX, e.clientY]; }
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    const now = performance.now();
    const step = (dx / Math.max(root.clientWidth, 1)) * Math.PI * 1.6;
    goal.az -= step; cam.az = goal.az;
    if (e.pointerType === "mouse") { goal.el = clamp(goal.el + dy * 0.006, ...LIMITS.el); cam.el = goal.el; }
    vel = reducedMotion ? 0 : -step / Math.max(1, (now - lastT) / 16);
    last = [e.clientX, e.clientY]; lastT = now;
    request();
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; if (performance.now() - lastT > 80) vel = 0; request(); };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", (e) => { pts.delete(e.pointerId); pinch = 0; vel = 0; });
  // Zoom per Mausrad nur mit Strg/⌘ (bzw. Trackpad-Geste) – normales Scrollen der Seite bleibt frei
  canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); api.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const map = { ArrowRight: () => api.turn(20), ArrowUp: () => api.turn(20), ArrowLeft: () => api.turn(-20), ArrowDown: () => api.turn(-20), PageUp: () => api.turn(90), PageDown: () => api.turn(-90), "+": () => api.zoom(1 / 1.15), "=": () => api.zoom(1 / 1.15), "-": () => api.zoom(1.15), 0: () => api.reset(), Home: () => api.reset() };
    const fn = map[e.key]; if (fn) { e.preventDefault(); fn(); }
  });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; root.dispatchEvent(new CustomEvent("d3:lost")); });

  resize();
  draw();
  return api;
}
