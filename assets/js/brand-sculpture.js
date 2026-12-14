/* bräuer.digital – organic copper ribbon, local WebGL renderer. */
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
vec3 env(vec3 d,float r){
 vec3 c=mix(vec3(.012,.012,.014),vec3(.11,.075,.05),smoothstep(-.4,.8,d.y));
 vec3 a=normalize(vec3(.42,.75,.50)),b=normalize(vec3(-.84,.20,.50)),k=normalize(vec3(.3,.18,-1.));
 float soft=mix(85.,8.,r);
 float s1=pow(max(dot(d,a),0.),soft);
 float strip=exp(-pow(dot(d,normalize(vec3(.92,-.22,.31)))/mix(.055,.20,r),2.))*smoothstep(-.3,.45,d.y);
 float s2=pow(max(dot(d,b),0.),mix(45.,5.,r));
 float s3=pow(max(dot(d,k),0.),mix(65.,6.,r));
 return c+vec3(1.,.92,.80)*(s1*4.2+strip*1.65)+vec3(.72,.76,.83)*s2*.75+vec3(1.,.55,.24)*s3*2.7;
}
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
const FLOOR_FS = `precision highp float;varying vec2 vP;void main(){float r=length(vP);float sh=(1.-smoothstep(.1,.95,r))*.62;
float pool=exp(-r*r*2.4)*.22;gl_FragColor=vec4(vec3(1.,.68,.38)*pool,sh);}`;

/* Organic closed ribbon, with a rounded rectangular cross-section. */
function ribbon(){
 const pos=[],nor=[],idx=[],N=256,M=48;
 // A sculptural figure-eight knot: a continuous, thick machined ribbon.
 const center=t=>{const R=.64+.30*Math.cos(3*t);return [R*Math.cos(2*t),.91+R*Math.sin(2*t),.34*Math.sin(3*t)];};
 const vertex=(t,q)=>{
  const c=center(t),T=norm(sub(center(t+.001),center(t-.001)));
  const U=norm(cross(T,[0,0,1])),V=norm(cross(T,U));
  const angle=t+.46*Math.sin(3*t),A=U.map((v,i)=>v*Math.cos(angle)+V[i]*Math.sin(angle)),B=U.map((v,i)=>-v*Math.sin(angle)+V[i]*Math.cos(angle));
  const p=Math.cos(q),z=Math.sin(q),w=.19*Math.sign(p)*Math.pow(Math.abs(p),.52),d=.071*Math.sign(z)*Math.pow(Math.abs(z),.52);
  // Fine, continuous flutes follow the curve, like machined bronze.
  const groove=.007*Math.cos(q*16)*Math.pow(Math.abs(z),4);
  return c.map((v,i)=>v+A[i]*w+B[i]*(d+groove*z));
 };
 for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
  const t=i/N*TAU,q=j/M*TAU,p=vertex(t,q);
  const dt=sub(vertex(t+.001,q),vertex(t-.001,q)),dq=sub(vertex(t,q+.001),vertex(t,q-.001));
  let n=norm(cross(dq,dt));if(dot(n,sub(p,center(t)))<0)n=n.map(x=>-x);
  pos.push(...p);nor.push(...n);
 }
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,b,b+1,a+1);}
 return {pos,nor,idx};
}
function buildScene(){return [{geo:ribbon(),mat:{color:[.92,.54,.30],metal:1,rough:.19,brushed:1},m:m4.ident()}];}
export const HOTSPOTS=[];
const VIEW={az:.20,el:.10,dist:5.0,ty:.91};
const LIMITS={el:[-.25,.55],dist:[4.4,6]};
export function start(root, { reducedMotion = false, onChange = () => {} } = {}) {
  const canvas = document.createElement("canvas");
  // This decorative effect has a still image; avoid a costly software renderer for it.
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error("WebGL nicht verfügbar");
  // Chromium may still offer SwiftShader with the caveat flag requested above.
  // Use the renderer class only here as a local fallback decision, not for tracking.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  if (/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer || "")) {
    throw new Error("Software-Rendering: Standbild für die dekorative Szene verwenden");
  }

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
  canvas.className = "brand-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const cam = { ...VIEW }, goal = { ...VIEW };
  let vel = 0, raf = 0, w = 0, h = 0, vp = m4.ident(), eye = [0, 0, 0], lost = false, lastFrame = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
    gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uCam, eye); gl.uniform3fv(U.uBulb, [2, 4, 3]);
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
    pose(az,el){goal.az=az;goal.el=clamp(el,...LIMITS.el);vel=0;request();},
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

  resize(); draw(); return api;
}
