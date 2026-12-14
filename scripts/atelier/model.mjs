import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, DirectionalLight, HemisphereLight,
  DataTexture, FloatType, RGBAFormat, EquirectangularReflectionMapping, ACESFilmicToneMapping
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function mountScene(host, stage, fail) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias:true, alpha:false, powerPreference:"low-power" });
  if (!context) throw Error("WebGL 2 unavailable");
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Holzstuhl. Pfeiltasten zum Drehen, Plus und Minus zum Zoomen, Null setzt zurück.");
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new Scene();
  scene.background = new Color("#211814");
  const light = new HemisphereLight("#fff1da", "#594034", 1.6);
  scene.add(light);
  for (const [pos, color, intensity] of [
    [[-4,5,4],"#fff3df",2.4], [[4,3,-3],"#ffcea8",2.0], [[2,0,5],"#f6d5bd",.65],
  ]) {
    const a = new DirectionalLight(color, intensity);
    a.position.set(...pos);
    scene.add(a);
  }
  // Procedural reflection panels so there are no proprietary or network-loaded HDR images.
  const w = 128, h = 64, values = new Float32Array(w*h*4);
  for (let y=0;y<h;y++) for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    const panels=Math.exp(-((u-.24)**2/.002+(v-.41)**2/.018))*4.3
      +Math.exp(-((u-.73)**2/.005+(v-.35)**2/.006))*2.4
      +Math.exp(-((u-.51)**2/.016+(v-.21)**2/.009))*1.65;
    values.set([.17+panels,.12+panels*.86,.10+panels*.75,1],(y*w+x)*4);
  }
  const env = new DataTexture(values,w,h,RGBAFormat,FloatType);
  env.mapping = EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
  scene.environmentIntensity = .88;
  const camera = new PerspectiveCamera(38,1,.05,30);
  const turn = new Group();
  scene.add(turn);
  let frame=0, angle=0, pitch=.20, zoom=6.7, live=true, observer;
  const pointers = new Map(), controller = new AbortController();
  const on = (event, fn) => canvas.addEventListener(event, fn, {signal:controller.signal});
  const redraw = () => {
    if (frame || !live) return;
    frame=requestAnimationFrame(() => {
      frame=0;
      const width=host.clientWidth,height=host.clientHeight;
      if (!width || !height || !live) return;
      if (canvas.width !== Math.floor(width*renderer.getPixelRatio()) || canvas.height !== Math.floor(height*renderer.getPixelRatio())) {
        renderer.setSize(width,height,false);
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
      }
      turn.rotation.y=angle+.35;
      camera.position.set(0,Math.sin(pitch)*zoom,Math.cos(pitch)*zoom);
      camera.lookAt(0,0,0);
      renderer.render(scene,camera);
      stage.dataset.az=String(Math.round(angle*180/Math.PI));
      stage.dataset.zoom=zoom.toFixed(2);
    });
  };
  function dispose() {
    if (!live) return;
    live=false;
    cancelAnimationFrame(frame);
    controller.abort();
    observer?.disconnect();
    scene.traverse((object) => {
      object.geometry?.dispose();
      const materials=Array.isArray(object.material)?object.material:[object.material];
      materials.forEach((m)=>m?.dispose());
    });
    env.dispose();renderer.dispose();canvas.remove();
  }
  try {
    const model = await new GLTFLoader().loadAsync(new URL("../img/signatur/studio-stuhl.glb?v=stuhl-2",import.meta.url).href);
    turn.add(model.scene);
    host.append(canvas);
    observer = new ResizeObserver(redraw);
    observer.observe(host);
  } catch (e) { dispose(); throw e; }
  const changeZoom = (change) => { zoom=Math.max(3.9,Math.min(10,zoom+change)); };
  const act = (key) => {
    const step=Math.PI/8;
    if (key==="left") angle-=step;
    else if (key==="right") angle+=step;
    else if (key==="in") changeZoom(-.65);
    else if (key==="out") changeZoom(.65);
    else if (key==="reset") { angle=0; pitch=.2; zoom=6.7; }
    else if (key==="up") pitch=Math.min(.65,pitch+.10);
    else if (key==="down") pitch=Math.max(-.10,pitch-.10);
    else return;
    redraw();
  };
  const gap = () => {
    const [a,b]=pointers.values();
    return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
  };
  on("keydown",(e) => {
    const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down","+":"in","=":"in","-":"out","0":"reset",Home:"reset"};
    if (!Object.hasOwn(keys,e.key)) return;
    e.preventDefault();act(keys[e.key]);
  });
  on("pointerdown",(e)=>{
    if (e.pointerType==="mouse" && e.button!==0) return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
    canvas.setPointerCapture(e.pointerId);
  });
  on("pointermove",(e)=>{
    const p=pointers.get(e.pointerId);
    if(!p) return;
    const before=gap(), dx=e.clientX-p.x, dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2) changeZoom((before-gap())*.017);
    else if(e.pointerType==="mouse" || Math.abs(p.x-p.startX)>Math.abs(p.y-p.startY)) {
      angle+=dx*.008;
      if(e.pointerType==="mouse") pitch=Math.max(-.10,Math.min(.65,pitch+dy*.004));
    }
    redraw();
  });
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) on(event,(e)=>pointers.delete(e.pointerId));
  on("webglcontextlost",(e)=>{e.preventDefault();dispose();fail();});
  redraw();
  return { redraw, act, dispose };
}
